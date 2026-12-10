/**
 * Sirve el sitio exportado (`out/`, de `pnpm build:pages`) como GitHub Pages: bajo el base
 * path, carpetas con `index.html` y `404.html` para lo que no existe. Lo usan las pruebas
 * de la PWA (`pnpm e2e:pwa`) y las pruebas a mano del sitio estático.
 *
 * Uso: `node scripts/serve-out.mjs` (PORT, por defecto 6300; BASE_PATH, por defecto
 * /Flow-aura).
 */
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";

const root = join(process.cwd(), "out");
const base = (process.env.BASE_PATH ?? "/Flow-aura").replace(/\/$/, "");
const port = Number(process.env.PORT ?? 6300);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".wasm": "application/wasm",
  ".task": "application/octet-stream",
};

createServer((request, response) => {
  const path = decodeURIComponent((request.url ?? "/").split("?")[0] ?? "/");
  if (path === "/health") {
    response.writeHead(200).end("ok");
    return;
  }
  if (!path.startsWith(`${base}/`) && path !== base) {
    response.writeHead(404).end();
    return;
  }
  let file = normalize(join(root, path.slice(base.length)));
  if (!file.startsWith(root)) {
    response.writeHead(403).end();
    return;
  }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
  if (!existsSync(file)) {
    response.writeHead(404, { "content-type": TYPES[".html"] });
    createReadStream(join(root, "404.html")).pipe(response);
    return;
  }
  response.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
  createReadStream(file).pipe(response);
}).listen(port, () => console.log(`out/ en http://localhost:${port}${base}/`));
