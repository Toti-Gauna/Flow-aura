import { loadConfig } from "./config";
import { createRealtimeServer } from "./server";

async function main() {
  const config = loadConfig();
  const server = createRealtimeServer({
    host: config.host,
    port: config.port,
    production: config.production,
    allowedOrigins: config.allowedOrigins,
    gateway: { roomIdleMs: config.roomIdleMs },
  });

  const port = await server.start();
  console.info(`[aura-flow] realtime escuchando en ws://${config.host}:${port}`);

  const shutdown = async (signal: string) => {
    console.info(`[aura-flow] ${signal}: cerrando salas…`);
    await server.stop();
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

main().catch((error: unknown) => {
  console.error("[aura-flow] no se pudo iniciar el servicio realtime:", error);
  process.exit(1);
});
