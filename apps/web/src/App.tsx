import {
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type SetStateAction
} from "react";
import {
  useMutation,
  useQuery,
  useQueryClient
} from "@tanstack/react-query";
import { v4 as uuidv4 } from "uuid";
import {
  chatFlights,
  fetchHistory,
  loginAccount,
  logoutAccount,
  registerAccount,
  setAuthToken,
  type AuthResponse,
  type ChatFlightResponse,
  type FlightOption,
  type HistoryItem
} from "./lib/api";

const AUTH_STORAGE_KEY = "voyage:auth";

type AuthState = {
  token: string;
  user: AuthResponse["user"];
};

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  data?: ChatFlightResponse;
  loading?: boolean;
  error?: string;
};

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: uuidv4(),
    role: "assistant",
    text: "Hi! Tell me where and when you want to travel, plus any budget you have in mind."
  }
];

export function App() {
  const queryClient = useQueryClient();
  const [auth, setAuth] = useState<AuthState | null>(null);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authForm, setAuthForm] = useState({ email: "", password: "", name: "" });
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [pendingText, setPendingText] = useState("");

  useEffect(() => {
    const stored = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (stored) {
      try {
        const parsed: AuthState = JSON.parse(stored);
        setAuth(parsed);
        setAuthToken(parsed.token);
      } catch {
        window.localStorage.removeItem(AUTH_STORAGE_KEY);
      }
    }
  }, []);

  const historyQuery = useQuery({
    queryKey: ["history", auth?.user.id],
    queryFn: () => fetchHistory(),
    enabled: Boolean(auth?.token),
    staleTime: 1000 * 60
  });

  const handleAuthSuccess = (data: AuthResponse) => {
    const next: AuthState = { token: data.token, user: data.user };
    setAuth(next);
    setAuthToken(data.token);
    window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(next));
    setAuthForm({ email: "", password: "", name: "" });
    queryClient.invalidateQueries({ queryKey: ["history", data.user.id] });
  };

  const registerMutation = useMutation({
    mutationFn: registerAccount,
    onSuccess: handleAuthSuccess
  });

  const loginMutation = useMutation({
    mutationFn: loginAccount,
    onSuccess: handleAuthSuccess
  });

  const chatMutation = useMutation({
    mutationFn: chatFlights,
    onSuccess: (data) => {
      setMessages((prev) => {
        const updated = [...prev];
        const lastIndex = updated.findIndex((message) => message.loading);
        if (lastIndex !== -1) {
          updated[lastIndex] = {
            ...updated[lastIndex],
            loading: false,
            text: data.summary,
            data
          };
        } else {
          updated.push({
            id: uuidv4(),
            role: "assistant",
            text: data.summary,
            data
          });
        }
        return updated;
      });

      if (auth?.user.id) {
        queryClient.invalidateQueries({ queryKey: ["history", auth.user.id] });
      }
    },
    onError: (error: Error) => {
      setMessages((prev) => {
        const updated = [...prev];
        const lastIndex = updated.findIndex((message) => message.loading);
        if (lastIndex !== -1) {
          updated[lastIndex] = {
            ...updated[lastIndex],
            loading: false,
            text: error.message,
            error: error.message
          };
        } else {
          updated.push({
            id: uuidv4(),
            role: "assistant",
            text: error.message,
            error: error.message
          });
        }
        return updated;
      });
    }
  });

  const logout = async () => {
    try {
      await logoutAccount();
    } catch {
      // ignore
    }
    window.localStorage.removeItem(AUTH_STORAGE_KEY);
    setAuth(null);
    setAuthToken(undefined);
    queryClient.removeQueries({ queryKey: ["history"] });
  };

  const updateAuthForm = <K extends keyof typeof authForm>(key: K, value: string) => {
    setAuthForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleAuthSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const payload = {
      email: authForm.email.trim(),
      password: authForm.password.trim()
    };

    if (authMode === "register") {
      registerMutation.mutate({
        ...payload,
        name: authForm.name.trim() || undefined
      });
    } else {
      loginMutation.mutate(payload);
    }
  };

  const handleSend = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = pendingText.trim();
    if (!trimmed) return;

    const userMessage: ChatMessage = {
      id: uuidv4(),
      role: "user",
      text: trimmed
    };
    const placeholder: ChatMessage = {
      id: uuidv4(),
      role: "assistant",
      text: "Searching for the best options...",
      loading: true
    };

    setMessages((prev) => [...prev, userMessage, placeholder]);
    setPendingText("");
    chatMutation.mutate(trimmed);
  };

  const latestInsights = useMemo(() => {
    const lastAssistant = [...messages].reverse().find((message) => message.role === "assistant" && message.data);
    return lastAssistant?.data?.insights ?? [];
  }, [messages]);

  const authLoading = registerMutation.isPending || loginMutation.isPending;

  return (
    <main>
      <header className="top-bar">
        <div>
          <h1>Voyage</h1>
          <p>Your AI concierge for hunting down the sharpest flight deals.</p>
        </div>
        <AuthControls
          auth={auth}
          authMode={authMode}
          setAuthMode={setAuthMode}
          authForm={authForm}
          updateAuthForm={updateAuthForm}
          onSubmit={handleAuthSubmit}
          onLogout={logout}
          isSubmitting={authLoading}
          registerError={registerMutation.isError ? (registerMutation.error as Error).message : undefined}
          loginError={loginMutation.isError ? (loginMutation.error as Error).message : undefined}
        />
      </header>

      <section className="chat-panel">
        <ChatMessageList messages={messages} />
        <form className="chat-input" onSubmit={handleSend}>
          <input
            value={pendingText}
            onChange={(event) => setPendingText(event.target.value)}
            placeholder={'Ask for deals, e.g. "Find me a NY to Tokyo round trip in October under $900"'}
            disabled={chatMutation.isPending}
          />
          <button type="submit" disabled={chatMutation.isPending}>
            {chatMutation.isPending ? "Searching..." : "Send"}
          </button>
        </form>
      </section>

      <InsightsPanel insights={latestInsights} />
      <HistoryPanel
        history={historyQuery.data ?? []}
        isLoading={historyQuery.isLoading}
        visible={Boolean(auth)}
      />
    </main>
  );
}

function ChatMessageList({ messages }: { messages: ChatMessage[] }) {
  return (
    <div className="messages">
      {messages.map((message) => (
        <div key={message.id} className={`message ${message.role}`}>
          <p>{message.text}</p>
          {message.data ? <DealList options={message.data.options} sources={message.data.sources} /> : null}
          {message.error ? <span className="badge error">{message.error}</span> : null}
        </div>
      ))}
    </div>
  );
}

function DealList({ options, sources }: { options: FlightOption[]; sources: Record<string, number> }) {
  if (!options.length) {
    return <p>No deals matched the request. Try adjusting dates or airports.</p>;
  }

  return (
    <div className="deal-list">
      <div className="sources">
        {Object.entries(sources).map(([provider, count]) => (
          <span key={provider} className="badge subtle">
            {provider}: {count}
          </span>
        ))}
      </div>
      <div className="grid">
        {options.map((option) => (
          <article key={option.id} className="card">
            <header className="card-header">
              <div>
                <p className="price">
                  {new Intl.NumberFormat("en-US", {
                    style: "currency",
                    currency: option.price.currency
                  }).format(option.price.total)}
                </p>
                <p className="meta">Via {option.provider}</p>
              </div>
            </header>

            <div className="segments">
              {option.segments.map((segment, index) => (
                <div key={index} className="segment">
                  <strong>
                    {segment.departureAirport} → {segment.arrivalAirport}
                  </strong>
                  <span>
                    {new Date(segment.departureTime).toLocaleString()} → {new Date(segment.arrivalTime).toLocaleString()}
                  </span>
                  {segment.carrier ? <span className="meta">{segment.carrier}</span> : null}
                </div>
              ))}
            </div>

            <footer className="card-footer">
              {option.bookingInstructions ? <p className="meta">{option.bookingInstructions}</p> : null}
              <button
                type="button"
                onClick={() => {
                  if (option.bookingUrl) {
                    window.open(option.bookingUrl, "_blank", "noopener,noreferrer");
                  }
                }}
                disabled={!option.bookingUrl}
              >
                {option.bookingUrl ? "Open booking link" : "Booking info only"}
              </button>
            </footer>
          </article>
        ))}
      </div>
    </div>
  );
}

function InsightsPanel({ insights }: { insights: readonly any[] }) {
  if (!insights.length) {
    return null;
  }

  return (
    <aside className="insights">
      <h3>Community intel</h3>
      <ul>
        {insights.map((insight: any) => (
          <li key={insight.id}>
            <a href={insight.url} target="_blank" rel="noreferrer">
              {insight.title}
            </a>
            <p>{insight.summary}</p>
            <span className="meta">
              r/{insight.subreddit} • score {insight.score} • {new Date(insight.postedAt).toLocaleDateString()}
            </span>
          </li>
        ))}
      </ul>
    </aside>
  );
}

function AuthControls({
  auth,
  authMode,
  setAuthMode,
  authForm,
  updateAuthForm,
  onSubmit,
  onLogout,
  isSubmitting,
  registerError,
  loginError
}: {
  auth: AuthState | null;
  authMode: "login" | "register";
  setAuthMode: Dispatch<SetStateAction<"login" | "register">>;
  authForm: { email: string; password: string; name: string };
  updateAuthForm: <K extends "email" | "password" | "name">(key: K, value: string) => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  onLogout: () => void;
  isSubmitting: boolean;
  registerError?: string;
  loginError?: string;
}) {
  if (auth) {
    return (
      <div className="auth-panel">
        <p>
          Signed in as <strong>{auth.user.email}</strong>
        </p>
        <div className="auth-actions">
          <button type="button" onClick={onLogout}>
            Sign out
          </button>
        </div>
      </div>
    );
  }

  const errorMessage = authMode === "register" ? registerError : loginError;

  return (
    <div className="auth-panel">
      <form onSubmit={onSubmit}>
        <div className="auth-tabs">
          <button
            type="button"
            className={authMode === "login" ? "active" : ""}
            onClick={() => setAuthMode("login")}
          >
            Log in
          </button>
          <button
            type="button"
            className={authMode === "register" ? "active" : ""}
            onClick={() => setAuthMode("register")}
          >
            Register
          </button>
        </div>
        <input
          type="email"
          placeholder="you@example.com"
          value={authForm.email}
          onChange={(event) => updateAuthForm("email", event.target.value)}
          required
        />
        {authMode === "register" && (
          <input
            type="text"
            placeholder="Your name (optional)"
            value={authForm.name}
            onChange={(event) => updateAuthForm("name", event.target.value)}
          />
        )}
        <input
          type="password"
          placeholder="Password"
          value={authForm.password}
          onChange={(event) => updateAuthForm("password", event.target.value)}
          required
        />
        {errorMessage ? <p className="auth-error">{errorMessage}</p> : null}
        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Please wait..." : authMode === "register" ? "Create account" : "Log in"}
        </button>
      </form>
    </div>
  );
}

function HistoryPanel({
  history,
  isLoading,
  visible
}: {
  history: HistoryItem[];
  isLoading: boolean;
  visible: boolean;
}) {
  if (!visible) {
    return null;
  }

  return (
    <aside className="history-panel">
      <h3>Saved searches</h3>
      {isLoading ? (
        <p>Loading history...</p>
      ) : history.length === 0 ? (
        <p>Run a search while signed in to build your personal library.</p>
      ) : (
        <ul>
          {history.map((item) => (
            <li key={item.id}>
              <div className="history-meta">
                <span className="badge subtle">{item.type.toLowerCase()}</span>
                <span>{new Date(item.createdAt).toLocaleString()}</span>
              </div>
              <p>{summarizeHistory(item)}</p>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}

function summarizeHistory(item: HistoryItem) {
  if (item.type === "FLIGHT" && typeof item.query === "object" && item.query) {
    const query = item.query as Record<string, unknown>;
    const origin = typeof query.origin === "string" ? query.origin : "???";
    const destination = typeof query.destination === "string" ? query.destination : "???";
    const departureDate = typeof query.departureDateFrom === "string" ? query.departureDateFrom : "";
    return `${origin} → ${destination}${departureDate ? ` on ${departureDate}` : ""}`;
  }

  return "Saved search";
}
