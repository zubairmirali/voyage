import { config } from "dotenv";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const moduleDir =
  typeof __dirname !== "undefined"
    ? __dirname
    : (() => {
        try {
          return dirname(fileURLToPath(import.meta.url));
        } catch {
          return process.cwd();
        }
      })();

const possibleEnvPaths = [
  process.env.VOYAGE_ENV_PATH,
  resolve(process.cwd(), ".env"),
  resolve(moduleDir, "../../../.env")
].filter((path): path is string => Boolean(path));

for (const envPath of possibleEnvPaths) {
  if (existsSync(envPath)) {
    config({ path: envPath });
    break;
  }
}

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.string().optional(),
  HOST: z.string().optional(),
  ALLOWED_ORIGINS: z
    .string()
    .default("http://localhost:5173")
    .transform((value) => value.split(",").map((origin) => origin.trim())),
  OPENAI_API_KEY: z.string(),
  KIWI_API_KEY: z.string(),
  SERPAPI_API_KEY: z.string(),
  REDIS_URL: z.string().optional(),
  DATABASE_URL: z.string(),
  REDDIT_SUBREDDITS: z
    .string()
    .default("travel,awardtravel,onebag")
    .transform((value) => value.split(",").map((item) => item.trim()).filter(Boolean))
});

const envResult = envSchema.safeParse(process.env);

if (!envResult.success) {
  console.error("Environment validation failed", envResult.error.flatten().fieldErrors);
  throw new Error("Invalid environment configuration");
}

export const env = {
  ...envResult.data,
  isProduction: envResult.data.NODE_ENV === "production"
};
