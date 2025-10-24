import fastify from "fastify";
import sensible from "@fastify/sensible";
import cors from "@fastify/cors";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import { env } from "@voyage/lib";
import authPlugin from "./plugins/auth";
import { registerAuthRoutes } from "./routes/auth";
import { registerHistoryRoutes } from "./routes/history";
import { registerSearchRoutes } from "./routes/search";

async function bootstrap() {
  const app = fastify({
    logger: {
      transport: {
        target: "pino-pretty",
        options: {
          colorize: true
        }
      }
    }
  });

  await app.register(sensible);
  await app.register(cors, {
    origin: env.ALLOWED_ORIGINS,
    credentials: true
  });
  await app.register(swagger, {
    openapi: {
      info: {
        title: "Voyage API",
        version: "0.1.0"
      }
    }
  });
  await app.register(swaggerUi, {
    routePrefix: "/docs",
    uiConfig: {
      docExpansion: "list"
    }
  });

  app.get("/health", async () => ({ status: "ok" }));

  await app.register(authPlugin);
  await registerAuthRoutes(app);
  await registerHistoryRoutes(app);

  await registerSearchRoutes(app);

  const port = Number(env.PORT ?? 4000);
  const host = env.HOST ?? "0.0.0.0";

  try {
    await app.listen({ port, host });
    app.log.info(`API listening on http://${host}:${port}`);
  } catch (error) {
    app.log.error(error, "Failed to start API server");
    process.exit(1);
  }
}

bootstrap();
