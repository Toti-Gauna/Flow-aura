/**
 * Configuración del render (CLI de Remotion). Ver README: render y estudio.
 *
 * - Sin GPU: WebGL/2D por software (`swangle`).
 * - Si la descarga de chrome-headless-shell de Remotion está bloqueada, se usa el Chromium
 *   de Playwright: `REMOTION_CHROME=/ruta/al/chrome-headless-shell`.
 */
import { Config } from "@remotion/cli/config";

Config.setVideoImageFormat("jpeg");
Config.setJpegQuality(92);
Config.setCodec("h264");
Config.setCrf(18);
Config.setPixelFormat("yuv420p");
Config.setColorSpace("bt709");
Config.setChromiumOpenGlRenderer("swangle");
Config.setConcurrency(Number(process.env.REMOTION_CONCURRENCY ?? 3));
Config.setOverwriteOutput(true);
if (process.env.REMOTION_CHROME) Config.setBrowserExecutable(process.env.REMOTION_CHROME);
