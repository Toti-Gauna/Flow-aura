/** Shaders de Autos: el cielo nocturno con la ciudad lejana, los edificios y la llovizna. */

export const NIGHT_VERTEX = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

export const NIGHT_FRAGMENT = /* glsl */ `
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uGlow;
uniform sampler2D uStars;
uniform sampler2D uSkyline;
uniform float uTurn;
varying vec3 vDir;
void main() {
  vec3 dir = normalize(vDir);
  float up = max(dir.y, 0.0);
  vec3 color = mix(uHorizon, uTop, pow(up, 0.42));
  // El resplandor de la ciudad pegado al horizonte.
  color += uGlow * exp(-up * 9.0) * 0.5;
  float around = atan(dir.x, -dir.z) / 6.2831853 + uTurn;
  // Estrellas arriba; cerca del horizonte las tapa el resplandor.
  vec3 stars = texture2D(uStars, vec2(around * 4.0, dir.y * 2.0)).rgb;
  color += stars * smoothstep(0.12, 0.5, up) * 0.9;
  // La ciudad lejana: una franja baja que da la vuelta.
  float band = dir.y / 0.2;
  if (band > 0.0 && band < 1.0) {
    vec3 city = texture2D(uSkyline, vec2(around * 3.0, band)).rgb;
    color += city * 1.5;
  }
  if (dir.y < 0.0) color = mix(color, vec3(0.02, 0.02, 0.05), clamp(-dir.y * 8.0, 0.0, 1.0));
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export const BUILDING_VERTEX = /* glsl */ `
varying vec2 vUv;
varying vec3 vTint;
varying float vHeight;
varying float vSide;
void main() {
  vTint = instanceColor;
  vec3 size = vec3(
    length(instanceMatrix[0].xyz),
    length(instanceMatrix[1].xyz),
    length(instanceMatrix[2].xyz)
  );
  // Ventanas del mismo tamaño en todos los edificios: el uv sale del tamaño real de la cara.
  float wide = abs(normal.x) > 0.5 ? size.z : size.x;
  vUv = vec2(uv.x * wide / 14.0 + instanceColor.b * 7.0, uv.y * size.y / 28.0);
  vHeight = uv.y;
  vSide = abs(normal.y) > 0.5 ? 0.0 : 1.0;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
}`;

export const BUILDING_FRAGMENT = /* glsl */ `
uniform sampler2D uWindows;
uniform vec3 uFogColor;
uniform float uFogDensity;
varying vec2 vUv;
varying vec3 vTint;
varying float vHeight;
varying float vSide;
vec3 neon(float t) {
  return 0.55 + 0.45 * cos(6.2831853 * (t + vec3(0.0, 0.33, 0.67)));
}
void main() {
  vec3 windows = texture2D(uWindows, vUv).rgb;
  vec3 color = vec3(0.012, 0.014, 0.03) + windows * vTint.g * 0.85 * vSide;
  // Filo de neón en la terraza y un baño del mismo color en los pisos altos.
  vec3 tone = neon(vTint.r);
  color += tone * smoothstep(0.972, 0.99, vHeight) * 2.4 * vSide;
  color += tone * pow(vHeight, 5.0) * 0.1;
  // La calle ilumina la base.
  color += vec3(0.5, 0.36, 0.2) * exp(-vHeight * 14.0) * 0.12;
  float depth = gl_FragCoord.z / gl_FragCoord.w;
  float fog = 1.0 - exp(-uFogDensity * uFogDensity * depth * depth);
  gl_FragColor = vec4(mix(color, uFogColor, fog), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export const RAIN_VERTEX = /* glsl */ `
attribute vec3 aBase;
uniform vec3 uCam;
uniform float uTime;
uniform float uSpeed;
varying float vAlpha;
void main() {
  // Las gotas se repiten en una caja alrededor de la cámara.
  vec3 p;
  p.x = uCam.x + 22.0 - mod(uCam.x + 22.0 - aBase.x, 44.0);
  p.y = mod(aBase.y - uTime * 15.0, 16.0);
  p.z = uCam.z - 4.0 - mod(uCam.z - aBase.z, 70.0);
  vec4 view = viewMatrix * vec4(p, 1.0);
  // Más rápido, rayas más largas y más acostadas hacia la cámara.
  float stretch = 0.5 + uSpeed * 0.03;
  view.xy += vec2(position.x * 0.02, position.y * stretch);
  view.z += position.y * uSpeed * 0.05;
  gl_Position = projectionMatrix * view;
  vAlpha = smoothstep(70.0, 30.0, -view.z) * (1.0 - abs(position.y) * 1.6);
}`;

export const RAIN_FRAGMENT = /* glsl */ `
varying float vAlpha;
void main() {
  gl_FragColor = vec4(vec3(0.55, 0.65, 0.9) * max(vAlpha, 0.0) * 0.32, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
