import { Queue, Worker } from "bullmq";
import pino from "pino";
import { env } from "@voyage/lib";
import { processRedditIngestJob } from "./jobs/reddit";

const logger = pino({
  transport: {
    target: "pino-pretty",
    options: {
      colorize: true
    }
  }
});

const connection = env.REDIS_URL ?? "";

if (!connection) {
  logger.warn("REDIS_URL not set; worker will not start queues");
  process.exit(0);
}

async function bootstrap() {
  const queueConnection = { connection: { url: connection } };
  const redditQueue = new Queue("reddit-ingest", queueConnection);

  const worker = new Worker(
    redditQueue.name,
    async (job) => {
      logger.info({ jobId: job.id }, "Processing reddit ingestion job");
      await processRedditIngestJob();
    },
    queueConnection
  );

  worker.on("failed", (job, err) => {
    logger.error({ jobId: job?.id, err }, "Reddit job failed");
  });

  worker.on("completed", (job) => {
    logger.info({ jobId: job.id }, "Reddit job completed");
  });

  async function enqueueRedditJob(trigger: string) {
    await redditQueue.add(
      "refresh",
      { trigger },
      {
        jobId: `reddit-refresh-${Date.now()}`,
        removeOnComplete: 50,
        removeOnFail: 200
      }
    );
  }

  await enqueueRedditJob("startup");

  const interval = setInterval(() => {
    enqueueRedditJob("interval").catch((error) => {
      logger.error(error, "Failed to enqueue reddit job");
    });
  }, 1000 * 60 * 30);

  process.on("SIGTERM", async () => {
    clearInterval(interval);
    await worker.close();
    await redditQueue.close();
    logger.info("Worker shut down gracefully");
    process.exit(0);
  });

  logger.info("Worker bootstrap complete");
}

bootstrap().catch((error) => {
  logger.error(error, "Worker bootstrap failed");
  process.exit(1);
});
