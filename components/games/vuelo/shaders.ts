/**
 * Shaders de Vuelo. La altura del terreno es la MISMA cuenta que `terrainHeight()` de
 * `lib/games/vuelo/flight.ts` (con las mismas fases): si cambia una, cambia la otra, o el
 * avión chocaría contra un suelo distinto del que se ve.
 */

const TERRAIN_HEIGHT = /* glsl */ `
uniform float uPhases[8];
float pathX(float d) {
  return 46.0 * sin(d * 0.0041 + uPhases[4]) + 22.0 * sin(d * 0.0097 + uPhases[5]);
}
float terrainHeight(float x, float d) {
  float ridge = 0.5 + 0.5
    * sin(x * 0.021 + 1.7 * sin(d * 0.013 + uPhases[0]))
    * cos(d * 0.017 + 1.3 * sin(x * 0.011 + uPhases[1]));
  float detail = 0.5 + 0.5 * sin(x * 0.063 + uPhases[2]) * sin(d * 0.057 + uPhases[3]);
  float base = ridge * 0.75 + detail * 0.25;
  float valley = smoothstep(18.0, 110.0, abs(x - pathX(d)));
  return base * base * 95.0 * (0.3 + 0.7 * valley) - 9.0;
}`;

/** Niebla con el color tirando al sol cuando se mira hacia él. */
const FOG = /* glsl */ `
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
vec3 applyFog(vec3 color, vec3 world) {
  vec3 toPoint = world - cameraPosition;
  float dist = length(toPoint);
  float amount = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
  float sun = pow(max(dot(toPoint / dist, uSunDir), 0.0), 6.0);
  return mix(color, mix(uFogColor, uSunColor, sun * 0.55), amount);
}`;

export const SKY_VERTEX = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

export const SKY_FRAGMENT = /* glsl */ `
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uBottom;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
varying vec3 vDir;
void main() {
  vec3 dir = normalize(vDir);
  vec3 color = dir.y > 0.0
    ? mix(uHorizon, uTop, pow(dir.y, 0.48))
    : mix(uHorizon, uBottom, pow(-dir.y, 0.4));
  float sun = max(dot(dir, uSunDir), 0.0);
  // Halo ancho, resplandor y disco.
  color += uSunColor * (pow(sun, 6.0) * 0.16 + pow(sun, 60.0) * 0.35 + smoothstep(0.9992, 0.9996, sun) * 5.0);
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export const TERRAIN_VERTEX = /* glsl */ `
${TERRAIN_HEIGHT}
uniform vec2 uOffset;
varying vec3 vWorld;
void main() {
  vec3 p = position;
  p.x += uOffset.x;
  p.z += uOffset.y;
  p.y = terrainHeight(p.x, -p.z);
  vWorld = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;

export const TERRAIN_FRAGMENT = /* glsl */ `
${FOG}
uniform sampler2D uGrass;
uniform sampler2D uRock;
uniform sampler2D uSand;
uniform vec3 uSkyColor;
uniform vec3 uGroundColor;
varying vec3 vWorld;
void main() {
  // Normal de cada cara (sin suavizar): el terreno se lee facetado, de pocos polígonos.
  vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  if (n.y < 0.0) n = -n;
  float h = vWorld.y;
  float slope = 1.0 - n.y;
  vec2 uv = vWorld.xz * 0.022;
  vec3 grass = texture2D(uGrass, uv).rgb;
  vec3 rock = texture2D(uRock, uv * 0.55).rgb;
  vec3 sand = texture2D(uSand, uv * 1.7).rgb;
  float rocky = clamp(smoothstep(0.2, 0.42, slope) + smoothstep(36.0, 54.0, h), 0.0, 1.0);
  vec3 albedo = mix(grass, rock, rocky);
  albedo = mix(sand, albedo, smoothstep(0.5, 3.2, h));
  float snow = smoothstep(56.0, 68.0, h) * smoothstep(0.6, 0.25, slope);
  albedo = mix(albedo, vec3(0.93, 0.96, 1.0), snow);
  float sun = max(dot(n, uSunDir), 0.0);
  vec3 ambient = mix(uGroundColor, uSkyColor, n.y * 0.5 + 0.5);
  vec3 color = albedo * (ambient * 0.8 + uSunColor * sun * 1.7);
  gl_FragColor = vec4(applyFog(color, vWorld), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export const SEA_VERTEX = /* glsl */ `
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

export const SEA_FRAGMENT = /* glsl */ `
${TERRAIN_HEIGHT}
${FOG}
uniform sampler2D uWater;
uniform float uTime;
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uHorizon;
uniform vec3 uSkyColor;
varying vec3 vWorld;
void main() {
  vec3 view = normalize(cameraPosition - vWorld);
  float dist = length(cameraPosition - vWorld);
  vec2 uv = vWorld.xz * 0.045;
  float a = texture2D(uWater, uv + vec2(uTime * 0.014, uTime * 0.023)).r - 0.5;
  float b = texture2D(uWater, uv * 3.1 - vec2(uTime * 0.027, uTime * 0.016)).r - 0.5;
  // De lejos las ondas se aplanan: el mar queda limpio en el horizonte.
  float calm = 0.3 / (1.0 + dist * 0.012);
  vec3 n = normalize(vec3((a + b * 0.6) * calm, 1.0, (b - a * 0.6) * calm));
  float h = terrainHeight(vWorld.x, -vWorld.z);
  vec3 water = mix(uDeep, uShallow, smoothstep(-8.0, -0.4, h));
  float fresnel = pow(1.0 - max(dot(view, vec3(0.0, 1.0, 0.0)), 0.0), 3.0);
  vec3 reflected = reflect(-view, n);
  vec3 sky = mix(uHorizon, uSkyColor, clamp(reflected.y * 1.6, 0.0, 1.0));
  vec3 color = mix(water, sky, 0.12 + fresnel * 0.6);
  float glitter = max(dot(reflected, uSunDir), 0.0);
  color += uSunColor * (pow(glitter, 420.0) * 2.4 + pow(glitter, 40.0) * 0.3);
  // Espuma donde el mar toca la costa.
  float foam = smoothstep(-1.3, -0.05, h) * (0.5 + 0.9 * (a + 0.5));
  color = mix(color, vec3(0.96, 0.98, 1.0), clamp(foam, 0.0, 1.0) * 0.8);
  gl_FragColor = vec4(applyFog(color, vWorld), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export const CLOUD_VERTEX = /* glsl */ `
attribute vec3 aBase;
attribute vec2 aSize;
uniform vec3 uCam;
uniform vec2 uRange;
varying vec2 vUv;
varying float vFade;
void main() {
  vUv = uv;
  // Las nubes se repiten cada uRange alrededor de la cámara: quietas en el mundo, sin fin.
  vec3 p = aBase;
  float ahead = mod(uCam.z + 60.0 - aBase.z, uRange.y);
  p.z = uCam.z + 60.0 - ahead;
  p.x = uCam.x + uRange.x * 0.5 - mod(uCam.x + uRange.x * 0.5 - aBase.x, uRange.x);
  vec4 view = viewMatrix * vec4(p, 1.0);
  view.xy += position.xy * vec2(aSize.x, aSize.x * aSize.y);
  gl_Position = projectionMatrix * view;
  vFade = smoothstep(uRange.y, uRange.y * 0.62, ahead) * smoothstep(40.0, 190.0, -view.z);
}`;

export const CLOUD_FRAGMENT = /* glsl */ `
uniform sampler2D uMap;
uniform vec3 uLight;
uniform vec3 uShade;
uniform vec3 uFogColor;
varying vec2 vUv;
varying float vFade;
void main() {
  float density = texture2D(uMap, vUv).r;
  float alpha = smoothstep(0.03, 0.6, density) * vFade * 0.92;
  if (alpha < 0.004) discard;
  // Iluminadas de arriba, con la panza en sombra: se leen con volumen.
  float lit = clamp(vUv.y * 1.25 - 0.2 + density * 0.35, 0.0, 1.0);
  vec3 color = mix(uShade, uLight, lit);
  color = mix(color, uFogColor, 0.25);
  gl_FragColor = vec4(color, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export const HALO_VERTEX = /* glsl */ `
varying vec2 vUv;
varying vec3 vColor;
void main() {
  vUv = uv;
  vColor = instanceColor;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
}`;

export const HALO_FRAGMENT = /* glsl */ `
uniform float uFogDensity;
varying vec2 vUv;
varying vec3 vColor;
void main() {
  // El plano mide 3,4 radios: el aro queda en r = 1 / 1,7.
  float r = length(vUv - 0.5) * 2.0;
  float d = r - 0.588;
  float glow = exp(-d * d * 1400.0) * 0.45 + exp(-d * d * 110.0) * 0.16 + exp(-d * d * 14.0) * 0.035;
  glow *= smoothstep(1.0, 0.8, r);
  float depth = gl_FragCoord.z / gl_FragCoord.w;
  glow *= exp(-uFogDensity * uFogDensity * depth * depth * 0.5);
  gl_FragColor = vec4(vColor * glow, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
