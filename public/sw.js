/*
 * Service worker de Aura (docs/PWA.md). Sin dependencias y en JavaScript plano: corre tal
 * cual en los navegadores de las TV (Chromium 94).
 *
 * - Páginas (navegación y datos RSC): primero la red; sin conexión, la última copia guardada
 *   y, si no hay, la página "Sin conexión" del idioma.
 * - Archivos con hash de Next (`_next/static`), fuentes, arte local e íconos: primero la
 *   cache (no cambian nunca con el mismo nombre).
 * - API, otros orígenes (pósters de TMDB, videos) y todo lo que no es GET: directo a la red.
 *
 * La versión llega en la URL del registro (`sw.js?v=…`): cada deploy registra otra URL, el
 * navegador instala el worker nuevo y la app ofrece actualizar (no se activa solo). `s=1`
 * indica que las rutas terminan en "/" (el sitio estático).
 */

const PARAMS = new URL(self.location.href).searchParams;
const VERSION = PARAMS.get("v") || "dev";
const SLASH = PARAMS.get("s") === "1" ? "/" : "";
const SCOPE = new URL(self.registration.scope).pathname;
const SHELL = "aura-shell-" + VERSION;
const PAGES = "aura-pages";
const ASSETS = "aura-assets";
const LIMITS = { [PAGES]: 80, [ASSETS]: 400 };
const OFFLINE = { es: SCOPE + "offline" + SLASH, en: SCOPE + "en/offline" + SLASH };

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.addAll([OFFLINE.es, OFFLINE.en, SCOPE + "icons/icon-192.png"])),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.indexOf("aura-shell-") === 0 && key !== SHELL)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

/**
 * Clave de una página en la cache: sin el parámetro que Next agrega a los pedidos RSC (cambia
 * con cada estado del router). El HTML y los datos RSC de una misma dirección (con servidor,
 * la URL es la misma) se guardan por separado.
 */
function pageKey(url, rsc) {
  const key = new URL(url);
  key.searchParams.delete("_rsc");
  if (rsc) key.searchParams.set("_aura", "rsc");
  key.hash = "";
  return key.toString();
}

/** Borra las entradas más viejas cuando una cache pasa su tope. */
async function trim(name) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  const extra = keys.length - LIMITS[name];
  for (let i = 0; i < extra; i++) await cache.delete(keys[i]);
}

async function remember(name, key, response) {
  const cache = await caches.open(name);
  await cache.put(key, response);
  await trim(name);
}

function isAsset(path) {
  return (
    path.indexOf(SCOPE + "_next/static/") === 0 ||
    path.indexOf(SCOPE + "fonts/") === 0 ||
    path.indexOf(SCOPE + "content/") === 0 ||
    path.indexOf(SCOPE + "icons/") === 0 ||
    path === SCOPE + "icon.svg" ||
    path === SCOPE + "apple-icon.png"
  );
}

async function cacheFirst(request) {
  const hit = await caches.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) await remember(ASSETS, request, response.clone());
  return response;
}

async function networkFirst(request, navigate) {
  const key = pageKey(request.url, !navigate);
  try {
    const response = await fetch(request);
    if (response.ok) await remember(PAGES, key, response.clone());
    return response;
  } catch (error) {
    const saved = await caches.match(key);
    if (saved) return saved;
    if (!navigate) throw error;
    const path = new URL(request.url).pathname;
    const english = path.indexOf(SCOPE + "en/") === 0 || path === SCOPE + "en";
    const offline = await caches.match(english ? OFFLINE.en : OFFLINE.es);
    if (offline) return offline;
    throw error;
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.indexOf(SCOPE) !== 0) return;
  if (url.pathname.indexOf(SCOPE + "api/") === 0) return;
  // Videos y pedidos por rangos: el navegador los maneja mejor sin intermediarios.
  if (request.headers.has("range")) return;
  if (isAsset(url.pathname)) {
    event.respondWith(cacheFirst(request));
    return;
  }
  const navigate = request.mode === "navigate";
  const rsc = url.searchParams.has("_rsc") || request.headers.get("RSC") === "1";
  if (navigate || rsc) event.respondWith(networkFirst(request, navigate));
});
