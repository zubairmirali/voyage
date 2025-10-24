# Voyage

Voyage is an AI-driven travel concierge that curates the sharpest flight and hotel deals, blends insider Reddit strategies, and guides travelers to the best booking handoff.

## Monorepo layout

```
apps/
  api/      Fastify service exposing Voyage REST endpoints
  web/      React dashboard for travelers
  worker/   Background jobs for Reddit harvesting and cache warming
packages/
  lib/      Shared utilities (environment, types, helpers)
```

## Getting started

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Bootstrap shared package**
   ```bash
   npm run -w @voyage/lib build
   ```

3. **Run the API locally**
   ```bash
   npm run -w @voyage/api dev
   ```

4. **Run the worker**
   ```bash
   npm run -w @voyage/worker dev
   ```

5. **Run the web client**
   ```bash
   npm run -w @voyage/web dev
   ```

   Or start everything together:
   ```bash
   npm run dev
   ```

   Prefer tmux? Use the helper script:
   ```bash
   ./scripts/tmux-dev.sh
   ```
   (Requires tmux + Docker running locally.)

Create a `.env` file in the repo root (or service-specific files) with keys such as `OPENAI_API_KEY`, `KIWI_API_KEY`, `SERPAPI_API_KEY`, `DATABASE_URL`, and `REDIS_URL`.

6. **Apply schema to your database**
   ```bash
   npm run -w @voyage/database db:push
   ```
   (For production workflows, swap `db:push` for `npm run -w @voyage/database migrate`.)

### Authentication & history

- Sign up or log in from the Voyage dashboard header (email + password, minimum 8 chars).
- Session tokens persist in `localStorage`; all API calls include the bearer automatically.
- Each signed-in flight/hotel search saves a snapshot under **Saved searches** with quick query summaries.

### Deal hunting intelligence

- Flight searches now query Tequila (Kiwi.com) and SerpApi (Google Flights) in tandem, combining the cheapest options.
- The worker polls subreddits defined in `REDDIT_SUBREDDITS`, summarizes with OpenAI, and stores results via Prisma.
- Chat responses embed the latest community intel so travelers can act on proven deal tactics instantly.

## Next steps

- Flesh out the agent orchestration pipeline (OpenAI toolkit, Amadeus integration, Reddit summarization).
- Implement authentication and persistence for multi-user support.
- Polish the dashboard UI and connect it to live API responses.

---

Built with TypeScript, Fastify, React, and a heavy dose of wanderlust.

### Frontend environment

Create an `apps/web/.env` file (or export vars) if you need to point the dashboard at a remote API:

```
VITE_API_URL=https://api.voyage.dev
```

By default the UI targets `http://localhost:4100`.
