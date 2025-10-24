import axios from "axios";
import OpenAI from "openai";
import { prisma } from "@voyage/database";
import { env } from "@voyage/lib";

interface RedditListingResponse {
  data: {
    children: Array<{
      data: {
        id: string;
        title: string;
        url: string;
        score: number;
        created_utc: number;
        selftext?: string;
        permalink: string;
        author: string;
      };
    }>;
  };
}

const openai = new OpenAI({ apiKey: env.OPENAI_API_KEY });

async function fetchSubredditPosts(subreddit: string) {
  const { data } = await axios.get<RedditListingResponse>(
    `https://www.reddit.com/r/${subreddit}/top.json`,
    {
      params: {
        limit: 8,
        t: "week"
      },
      headers: {
        "User-Agent": "voyage-travel-agent/1.0"
      }
    }
  );

  return data.data.children.map((child) => child.data);
}

async function summarizePost(subreddit: string, title: string, body: string) {
  const prompt = `You are curating travel deal tactics from Reddit. Summarize this post into 1-2 sentences highlighting the actionable tip. Include the subreddit and any key numbers.\\nSubreddit: r/${subreddit}\\nTitle: ${title}\\nBody: ${body.slice(0, 2000)}`;

  try {
    const response = await openai.responses.create({
      model: "gpt-4o-mini",
      input: [prompt],
      max_output_tokens: 120,
      temperature: 0.5
    });

    const text = response.output_text?.trim();
    return text && text.length > 0 ? text : title;
  } catch (error) {
    console.error("OpenAI summarization failed", error);
    return `${title} — community tip from r/${subreddit}`;
  }
}

export async function processRedditIngestJob() {
  const subreddits = env.REDDIT_SUBREDDITS;

  for (const subreddit of subreddits) {
    try {
      const posts = await fetchSubredditPosts(subreddit);

      for (const post of posts) {
        const summary = await summarizePost(
          subreddit,
          post.title,
          [post.selftext ?? "", `Author: u/${post.author}`].join("\n")
        );

        await prisma.redditInsight.upsert({
          where: { url: post.url },
          create: {
            subreddit,
            title: post.title,
            url: post.url,
            summary,
            score: post.score,
            postedAt: new Date(post.created_utc * 1000)
          },
          update: {
            title: post.title,
            summary,
            score: post.score,
            postedAt: new Date(post.created_utc * 1000)
          }
        });
      }

      await prisma.redditSnapshot.create({
        data: {
          subreddit,
          payload: posts.map((post) => ({
            id: post.id,
            title: post.title,
            url: post.url,
            score: post.score,
            createdAt: post.created_utc
          }))
        }
      });
    } catch (error) {
      console.error(`Failed to harvest r/${subreddit}`, error);
    }
  }
}
