import {
  AdditiveBlending,
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  type PerspectiveCamera,
} from "three";

import { GlowSprites } from "@/components/games/motion/scene-kit";
import { getTexture, releaseTexture } from "@/components/games/motion/textures";
import { FLIGHT, ringAt, type FlightState, type Ring } from "@/lib/games/vuelo/flight";

import {
  CLOUD_FRAGMENT,
  CLOUD_VERTEX,
  HALO_FRAGMENT,
  HALO_VERTEX,
  SEA_FRAGMENT,
  SEA_VERTEX,
  SKY_FRAGMENT,
  SKY_VERTEX,
  TERRAIN_FRAGMENT,
  TERRAIN_VERTEX,
} from "./shaders";

/**
 * El mundo de Vuelo en three.js: cielo, mar, terreno, nubes, aros, el avión y sus estelas.
 * Es una clase sin React: la escena la crea una vez, la agrega con `<primitive>` y llama a
 * `update()` en cada cuadro. Nada se crea por cuadro (vectores y matrices reusados, aros y
 * destellos en lotes instanciados) y no hay sombras: la profundidad sale de la niebla, la
 * luz del sol en el shader y los destellos aditivos.
 */

export interface Palette {
  name: string;
  top: string;
  horizon: string;
  bottom: string;
  sun: string;
  sunDir: readonly [number, number, number];
  fog: string;
  fogDensity: number;
  sky: string;
  ground: string;
  deep: string;
  shallow: string;
  cloudLight: string;
  cloudShade: string;
}

/** La hora del día de cada partida: atardecer, mediodía y crepúsculo. */
export const PALETTES: readonly Palette[] = [
  {
    name: "atardecer",
    top: "#1c2f7a",
    horizon: "#ffa765",
    bottom: "#3a2a4a",
    sun: "#ffd29a",
    sunDir: [-0.32, 0.2, -1],
    fog: "#e9a27e",
    fogDensity: 0.0021,
    sky: "#8fa6e8",
    ground: "#4a3340",
    deep: "#0d2a52",
    shallow: "#2f9fa8",
    cloudLight: "#fff0dc",
    cloudShade: "#c6788c",
  },
  {
    name: "mediodía",
    top: "#1763c9",
    horizon: "#c4e6ff",
    bottom: "#6fa8d8",
    sun: "#fff7e6",
    sunDir: [0.42, 0.74, -0.55],
    fog: "#cfe7f8",
    fogDensity: 0.0018,
    sky: "#bcdcff",
    ground: "#4d5a48",
    deep: "#0b3f7a",
    shallow: "#35c4c0",
    cloudLight: "#ffffff",
    cloudShade: "#a9c0dc",
  },
  {
    name: "crepúsculo",
    top: "#0c1146",
    horizon: "#f07aa8",
    bottom: "#251a45",
    sun: "#ffc4dc",
    sunDir: [0.3, 0.14, -1],
    fog: "#b97aa9",
    fogDensity: 0.0023,
    sky: "#7f78d8",
    ground: "#35284a",
    deep: "#141b55",
    shallow: "#6a6fd0",
    cloudLight: "#ffd9ec",
    cloudShade: "#6d4f9c",
  },
];

const RING_COUNT = 12;
const CLOUD_COUNT = 44;
const TRAIL_POINTS = 30;
const TRAIL_STEP = 0.75;
const GRID = 8;
const BURSTS = 3;

/** Índices del lote de destellos. */
const GLOW = { sun: 0, navLeft: 1, navRight: 2, engine: 3, burst: 4 } as const;

const RING_COLOR = new Color(0.45, 1.3, 1.6);
const GOLD_COLOR = new Color(1.7, 1.15, 0.3);

function taperedWing(span: number, chord: number, thickness: number, sweep: number, lift: number) {
  const geometry = new BoxGeometry(span, thickness, chord, 8, 1, 1);
  const position = geometry.getAttribute("position");
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const out = Math.abs(x) / (span / 2);
    position.setZ(i, position.getZ(i) * (1 - 0.5 * out) + out * sweep);
    position.setY(i, position.getY(i) * (1 - 0.6 * out) + out * lift);
  }
  geometry.computeVertexNormals();
  return geometry;
}

class Trail {
  readonly mesh: Mesh;
  private readonly history = new Float32Array(TRAIL_POINTS * 6);
  private readonly positions: BufferAttribute;
  private readonly geometry = new BufferGeometry();
  private head = 0;
  private filled = 0;
  private lastX = 0;
  private lastY = 0;
  private lastZ = 0;

  constructor(private readonly material: MeshBasicMaterial) {
    const positions = new Float32Array(TRAIL_POINTS * 6);
    const colors = new Float32Array(TRAIL_POINTS * 6);
    const index: number[] = [];
    for (let i = 0; i < TRAIL_POINTS; i++) {
      const fade = Math.pow(1 - i / (TRAIL_POINTS - 1), 1.6);
      for (let k = 0; k < 6; k++) colors[i * 6 + k] = fade;
      if (i < TRAIL_POINTS - 1) {
        const a = i * 2;
        index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    this.positions = new BufferAttribute(positions, 3);
    this.positions.setUsage(DynamicDrawUsage);
    this.geometry.setAttribute("position", this.positions);
    this.geometry.setAttribute("color", new BufferAttribute(colors, 3));
    this.geometry.setIndex(index);
    this.mesh = new Mesh(this.geometry, material);
    this.mesh.frustumCulled = false;
  }

  reset(): void {
    this.filled = 0;
    this.head = 0;
  }

  /** `tip` es la punta del ala y `side` el vector hacia afuera (ya en el mundo). */
  update(tip: Vector3, side: Vector3, width: number): void {
    const moved = Math.hypot(tip.x - this.lastX, tip.y - this.lastY, tip.z - this.lastZ);
    if (this.filled === 0 || moved >= TRAIL_STEP) {
      this.head = (this.head + 1) % TRAIL_POINTS;
      this.filled = Math.min(TRAIL_POINTS, this.filled + 1);
      this.lastX = tip.x;
      this.lastY = tip.y;
      this.lastZ = tip.z;
    }
    // El punto más nuevo siempre está pegado al ala.
    const h = this.history;
    const at = this.head * 6;
    h[at] = tip.x - side.x * width;
    h[at + 1] = tip.y - side.y * width;
    h[at + 2] = tip.z - side.z * width;
    h[at + 3] = tip.x + side.x * width;
    h[at + 4] = tip.y + side.y * width;
    h[at + 5] = tip.z + side.z * width;
    const out = this.positions.array as Float32Array;
    for (let i = 0; i < TRAIL_POINTS; i++) {
      const from = ((this.head - Math.min(i, this.filled - 1) + TRAIL_POINTS) % TRAIL_POINTS) * 6;
      const to = i * 6;
      for (let k = 0; k < 6; k++) out[to + k] = h[from + k]!;
    }
    this.positions.needsUpdate = true;
  }

  dispose(): void {
    this.geometry.dispose();
  }
}

export class FlightWorld {
  readonly root = new Group();
  readonly plane = new Group();
  private readonly disposables: { dispose: () => void }[] = [];
  private readonly textures = {
    grass: getTexture("grass"),
    rock: getTexture("rock"),
    sand: getTexture("sand"),
    water: getTexture("water"),
    cloud: getTexture("cloud"),
    glow: getTexture("glow"),
    metal: getTexture("metal", { repeat: [2, 2] }),
    stripes: getTexture("stripes", { repeat: [3, 1] }),
  };
  private readonly sky: ShaderMaterial;
  private readonly terrain: ShaderMaterial;
  private readonly sea: ShaderMaterial;
  private readonly clouds: ShaderMaterial;
  private readonly skyMesh: Mesh;
  private readonly seaMesh: Mesh;
  private readonly rings: InstancedMesh;
  private readonly halos: InstancedMesh;
  private readonly glows: GlowSprites;
  private readonly propeller: Mesh;
  private readonly trailMaterial: MeshBasicMaterial;
  private readonly trails: [Trail, Trail];
  private readonly bursts = Array.from({ length: BURSTS }, () => ({
    age: 9,
    x: 0,
    y: 0,
    z: 0,
    gold: false,
  }));
  private nextBurst = 0;
  private palette: Palette = PALETTES[0]!;
  private readonly sunDir = new Vector3();
  private readonly sunColor = new Color();
  // Reusados en cada cuadro.
  private readonly ring: Ring = { x: 0, y: 0, d: 0, radius: 0, gold: false };
  private readonly matrix = new Matrix4();
  private readonly position = new Vector3();
  private readonly scale = new Vector3();
  private readonly quaternion = new Quaternion();
  private readonly tip = new Vector3();
  private readonly side = new Vector3();
  private readonly camTarget = new Vector3();
  private readonly look = new Vector3();
  private camReady = false;
  private fov = 60;

  constructor() {
    const { textures } = this;
    const shared = {
      uSunDir: { value: this.sunDir },
      uSunColor: { value: this.sunColor },
      uFogColor: { value: new Color() },
      uFogDensity: { value: 0.0025 },
      uSkyColor: { value: new Color() },
      uGroundColor: { value: new Color() },
      uPhases: { value: new Float32Array(8) },
    };

    // Cielo: una cúpula con degradé y el sol, que sigue a la cámara.
    this.sky = new ShaderMaterial({
      vertexShader: SKY_VERTEX,
      fragmentShader: SKY_FRAGMENT,
      side: BackSide,
      depthWrite: false,
      uniforms: {
        uTop: { value: new Color() },
        uHorizon: { value: new Color() },
        uBottom: { value: new Color() },
        uSunDir: shared.uSunDir,
        uSunColor: shared.uSunColor,
      },
    });
    this.skyMesh = new Mesh(new SphereGeometry(900, 32, 20), this.sky);
    this.skyMesh.frustumCulled = false;
    this.skyMesh.renderOrder = -10;
    this.root.add(this.skyMesh);

    // Terreno: una grilla que acompaña al avión; la altura se calcula en el shader.
    const grid = new PlaneGeometry(1360, 1360, 170, 170);
    grid.rotateX(-Math.PI / 2);
    this.terrain = new ShaderMaterial({
      vertexShader: TERRAIN_VERTEX,
      fragmentShader: TERRAIN_FRAGMENT,
      uniforms: {
        ...shared,
        uOffset: { value: new Vector2() },
        uGrass: { value: textures.grass },
        uRock: { value: textures.rock },
        uSand: { value: textures.sand },
      },
    });
    const terrainMesh = new Mesh(grid, this.terrain);
    terrainMesh.frustumCulled = false;
    this.root.add(terrainMesh);

    this.sea = new ShaderMaterial({
      vertexShader: SEA_VERTEX,
      fragmentShader: SEA_FRAGMENT,
      uniforms: {
        ...shared,
        uTime: { value: 0 },
        uWater: { value: textures.water },
        uDeep: { value: new Color() },
        uShallow: { value: new Color() },
        uHorizon: this.sky.uniforms.uHorizon!,
      },
    });
    const seaGeometry = new PlaneGeometry(2600, 2600);
    seaGeometry.rotateX(-Math.PI / 2);
    this.seaMesh = new Mesh(seaGeometry, this.sea);
    this.seaMesh.frustumCulled = false;
    this.root.add(this.seaMesh);

    // Nubes: carteles instanciados que se repiten alrededor de la cámara.
    const cloudGeometry = new InstancedBufferGeometry();
    const quad = new PlaneGeometry(1, 1);
    cloudGeometry.index = quad.index;
    cloudGeometry.setAttribute("position", quad.getAttribute("position"));
    cloudGeometry.setAttribute("uv", quad.getAttribute("uv"));
    const base = new Float32Array(CLOUD_COUNT * 3);
    const size = new Float32Array(CLOUD_COUNT * 2);
    for (let i = 0; i < CLOUD_COUNT; i++) {
      // Reparto determinista (sin azar): razón áurea.
      const a = (i * 0.61803398875) % 1;
      const b = (i * 0.75487766625) % 1;
      const c = (i * 0.56984029099) % 1;
      base[i * 3] = a * 1300;
      base[i * 3 + 1] = 62 + b * b * 120;
      base[i * 3 + 2] = c * 1500;
      size[i * 2] = 70 + b * 110;
      size[i * 2 + 1] = 0.36 + a * 0.2;
    }
    cloudGeometry.setAttribute("aBase", new InstancedBufferAttribute(base, 3));
    cloudGeometry.setAttribute("aSize", new InstancedBufferAttribute(size, 2));
    cloudGeometry.instanceCount = CLOUD_COUNT;
    this.clouds = new ShaderMaterial({
      vertexShader: CLOUD_VERTEX,
      fragmentShader: CLOUD_FRAGMENT,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uMap: { value: textures.cloud },
        uCam: { value: new Vector3() },
        uRange: { value: new Vector2(1300, 1500) },
        uLight: { value: new Color() },
        uShade: { value: new Color() },
        uFogColor: shared.uFogColor,
      },
    });
    const cloudMesh = new Mesh(cloudGeometry, this.clouds);
    cloudMesh.frustumCulled = false;
    cloudMesh.renderOrder = 2;
    this.root.add(cloudMesh);

    // Aros: un toro instanciado y su halo aditivo.
    const torus = new TorusGeometry(1, 0.075, 12, 64);
    const ringMaterial = new MeshBasicMaterial({ color: "#ffffff", fog: false });
    this.rings = new InstancedMesh(torus, ringMaterial, RING_COUNT);
    this.rings.frustumCulled = false;
    this.rings.instanceMatrix.setUsage(DynamicDrawUsage);
    const haloMaterial = new ShaderMaterial({
      vertexShader: HALO_VERTEX,
      fragmentShader: HALO_FRAGMENT,
      blending: AdditiveBlending,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      uniforms: { uFogDensity: shared.uFogDensity },
    });
    this.halos = new InstancedMesh(new PlaneGeometry(3.4, 3.4), haloMaterial, RING_COUNT);
    this.halos.frustumCulled = false;
    this.halos.instanceMatrix.setUsage(DynamicDrawUsage);
    this.halos.renderOrder = 5;
    for (let i = 0; i < RING_COUNT; i++) {
      this.rings.setColorAt(i, RING_COLOR);
      this.halos.setColorAt(i, RING_COLOR);
    }
    this.root.add(this.rings, this.halos);

    this.glows = new GlowSprites(GLOW.burst + BURSTS, textures.glow);
    this.root.add(this.glows.mesh);

    // Estelas de las puntas de las alas.
    this.trailMaterial = new MeshBasicMaterial({
      color: "#ffffff",
      vertexColors: true,
      blending: AdditiveBlending,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      fog: false,
    });
    this.trails = [new Trail(this.trailMaterial), new Trail(this.trailMaterial)];
    this.root.add(this.trails[0].mesh, this.trails[1].mesh);

    this.propeller = this.buildPlane();
    this.root.add(this.plane);

    this.disposables.push(
      this.sky,
      this.terrain,
      this.sea,
      this.clouds,
      this.skyMesh.geometry,
      grid,
      seaGeometry,
      cloudGeometry,
      quad,
      torus,
      ringMaterial,
      haloMaterial,
      this.halos.geometry,
      this.glows,
      this.trailMaterial,
      ...this.trails,
    );
    this.setPalette(0);
  }

  /** El avión, armado con formas simples: fuselaje torneado, alas afinadas, cola y hélice. */
  private buildPlane(): Mesh {
    const { textures } = this;
    const body = new MeshStandardMaterial({
      color: "#f4f6fb",
      map: textures.metal,
      metalness: 0.55,
      roughness: 0.32,
      envMapIntensity: 1.15,
    });
    const accent = new MeshStandardMaterial({
      color: "#ff5a3c",
      metalness: 0.4,
      roughness: 0.35,
      emissive: "#ff3b1f",
      emissiveIntensity: 0.25,
    });
    const livery = new MeshStandardMaterial({
      map: textures.stripes,
      metalness: 0.35,
      roughness: 0.4,
    });
    const glass = new MeshStandardMaterial({
      color: "#0a1626",
      metalness: 1,
      roughness: 0.08,
      envMapIntensity: 1.6,
    });
    const dark = new MeshStandardMaterial({ color: "#1b2030", metalness: 0.7, roughness: 0.4 });

    const profile = [
      [0.001, -2.15],
      [0.1, -2.05],
      [0.2, -1.6],
      [0.32, -0.8],
      [0.43, 0],
      [0.46, 0.7],
      [0.4, 1.4],
      [0.27, 1.9],
      [0.13, 2.1],
    ].map(([r, y]) => new Vector2(r, y));
    const fuselageGeometry = new LatheGeometry(profile, 20);
    fuselageGeometry.rotateX(-Math.PI / 2);
    const fuselage = new Mesh(fuselageGeometry, body);

    const wingGeometry = taperedWing(6.6, 1.15, 0.11, 0.22, 0.2);
    const wings = new Mesh(wingGeometry, body);
    wings.position.set(0, -0.06, -0.25);

    const tipGeometry = new BoxGeometry(0.5, 0.07, 0.6);
    const tipLeft = new Mesh(tipGeometry, accent);
    tipLeft.position.set(-3.1, 0.13, 0);
    const tipRight = new Mesh(tipGeometry, accent);
    tipRight.position.set(3.1, 0.13, 0);

    const tailGeometry = taperedWing(2.4, 0.62, 0.07, 0.12, 0.04);
    const tail = new Mesh(tailGeometry, body);
    tail.position.set(0, 0.05, 1.75);

    const finGeometry = new BoxGeometry(0.07, 0.95, 0.8, 1, 4, 1);
    const fin = finGeometry.getAttribute("position");
    for (let i = 0; i < fin.count; i++) {
      const up = fin.getY(i) / 0.95 + 0.5;
      fin.setZ(i, fin.getZ(i) * (1 - 0.45 * up) + up * 0.3);
    }
    finGeometry.computeVertexNormals();
    const finMesh = new Mesh(finGeometry, livery);
    finMesh.position.set(0, 0.6, 1.6);

    const canopyGeometry = new SphereGeometry(1, 20, 14);
    const canopy = new Mesh(canopyGeometry, glass);
    canopy.scale.set(0.31, 0.27, 0.72);
    canopy.position.set(0, 0.3, -0.55);

    const bandGeometry = new LatheGeometry([new Vector2(0.455, 0.95), new Vector2(0.415, 1.3)], 20);
    bandGeometry.rotateX(-Math.PI / 2);
    const band = new Mesh(bandGeometry, accent);

    const spinnerGeometry = new ConeGeometry(0.15, 0.4, 16);
    spinnerGeometry.rotateX(-Math.PI / 2);
    const spinner = new Mesh(spinnerGeometry, dark);
    spinner.position.set(0, 0, -2.28);

    const discGeometry = new CircleGeometry(0.95, 28);
    const discMaterial = new MeshBasicMaterial({
      color: "#e8f4ff",
      transparent: true,
      opacity: 0.16,
      side: DoubleSide,
      depthWrite: false,
      fog: false,
    });
    const disc = new Mesh(discGeometry, discMaterial);
    disc.position.set(0, 0, -2.2);

    this.plane.add(fuselage, wings, tipLeft, tipRight, tail, finMesh, canopy, band, spinner, disc);
    this.plane.rotation.order = "YXZ";
    this.disposables.push(
      body,
      accent,
      livery,
      glass,
      dark,
      fuselageGeometry,
      wingGeometry,
      tipGeometry,
      tailGeometry,
      finGeometry,
      canopyGeometry,
      bandGeometry,
      spinnerGeometry,
      discGeometry,
      discMaterial,
    );
    return disc;
  }

  get currentPalette(): Palette {
    return this.palette;
  }

  setPalette(index: number): Palette {
    const palette = PALETTES[index % PALETTES.length]!;
    this.palette = palette;
    this.sunDir.set(...palette.sunDir).normalize();
    this.sunColor.set(palette.sun);
    const sky = this.sky.uniforms;
    (sky.uTop!.value as Color).set(palette.top);
    (sky.uHorizon!.value as Color).set(palette.horizon);
    (sky.uBottom!.value as Color).set(palette.bottom);
    const terrain = this.terrain.uniforms;
    (terrain.uFogColor!.value as Color).set(palette.fog);
    terrain.uFogDensity!.value = palette.fogDensity;
    (terrain.uSkyColor!.value as Color).set(palette.sky);
    (terrain.uGroundColor!.value as Color).set(palette.ground);
    (this.sea.uniforms.uDeep!.value as Color).set(palette.deep);
    (this.sea.uniforms.uShallow!.value as Color).set(palette.shallow);
    (this.clouds.uniforms.uLight!.value as Color).set(palette.cloudLight);
    (this.clouds.uniforms.uShade!.value as Color).set(palette.cloudShade);
    return palette;
  }

  /** Partida nueva: el terreno de esa semilla y todo en su lugar. */
  reset(state: FlightState): void {
    (this.terrain.uniforms.uPhases!.value as Float32Array).set(state.phases);
    this.trails[0].reset();
    this.trails[1].reset();
    for (const burst of this.bursts) burst.age = 9;
    this.camReady = false;
  }

  /** Destello donde estaba el aro que se acaba de pasar. */
  burst(state: FlightState, gold: boolean): void {
    ringAt(state.next - 1, state.phases, this.ring);
    const burst = this.bursts[this.nextBurst]!;
    this.nextBurst = (this.nextBurst + 1) % BURSTS;
    burst.age = 0;
    burst.x = this.ring.x;
    burst.y = this.ring.y;
    burst.z = -this.ring.d;
    burst.gold = gold;
  }

  update(
    state: FlightState,
    dt: number,
    time: number,
    camera: PerspectiveCamera,
    reducedMotion: boolean,
  ): void {
    const z = -state.d;
    const boosting = state.boost > 0 ? 1 : 0;

    // El avión.
    const plane = this.plane;
    const blink = state.shield > 0 && Math.floor(time * 10) % 2 === 0;
    plane.visible = !blink;
    plane.position.set(state.x, state.y, z);
    plane.rotation.set(
      state.pitch * 0.9,
      -Math.atan2(state.vx, state.speed) * 0.7,
      -state.bank,
      "YXZ",
    );
    plane.updateMatrixWorld();
    this.propeller.rotation.z += dt * 38;

    // Estelas.
    this.side.set(1, 0, 0).transformDirection(plane.matrixWorld);
    const width = 0.03 + boosting * 0.03;
    this.tip.set(-3.3, 0.13, 0.2).applyMatrix4(plane.matrixWorld);
    this.trails[0].update(this.tip, this.side, width);
    this.tip.set(3.3, 0.13, 0.2).applyMatrix4(plane.matrixWorld);
    this.trails[1].update(this.tip, this.side, width);
    const glow = 0.22 + boosting * 0.4 + Math.min(1, Math.abs(state.bank)) * 0.3;
    this.trailMaterial.color.setRGB(glow * 0.75, glow * 0.95, glow * 1.1);

    // Cámara de persecución: sigue con retraso y se inclina con el avión.
    const distance = 9.2 + (state.speed - FLIGHT.baseSpeed) * 0.045;
    this.camTarget.set(state.x - state.vx * 0.1, state.y + 3 - state.vy * 0.07, z + distance);
    if (!this.camReady) {
      camera.position.copy(this.camTarget);
      this.camReady = true;
    } else {
      const follow = 1 - Math.exp(-dt * 6);
      camera.position.x += (this.camTarget.x - camera.position.x) * follow;
      camera.position.y += (this.camTarget.y - camera.position.y) * follow;
      camera.position.z = this.camTarget.z;
    }
    this.look.set(state.x + state.vx * 0.22, state.y + 1.1 + state.vy * 0.2, z - 16);
    camera.lookAt(this.look);
    if (!reducedMotion) camera.rotateZ(-state.bank * 0.32);
    const fov = reducedMotion ? 60 : 60 + (state.speed - FLIGHT.baseSpeed) * 0.12 + boosting * 7;
    this.fov += (fov - this.fov) * Math.min(1, dt * 3);
    if (Math.abs(camera.fov - this.fov) > 0.01) {
      camera.fov = this.fov;
      camera.updateProjectionMatrix();
    }

    // Lo que acompaña a la cámara.
    const cam = camera.position;
    this.skyMesh.position.copy(cam);
    this.seaMesh.position.set(cam.x, 0, cam.z);
    (this.terrain.uniforms.uOffset!.value as Vector2).set(
      Math.round(cam.x / GRID) * GRID,
      Math.round((cam.z - 420) / GRID) * GRID,
    );
    this.sea.uniforms.uTime!.value = time;
    (this.clouds.uniforms.uCam!.value as Vector3).copy(cam);

    // Aros: el que se acaba de pasar no se dibuja; el próximo late.
    const { ring, matrix, position, scale, quaternion } = this;
    for (let i = 0; i < RING_COUNT; i++) {
      const index = state.next + i;
      ringAt(index, state.phases, ring);
      const pulse = i === 0 ? 1 + Math.sin(time * 7) * 0.035 : 1;
      position.set(ring.x, ring.y, -ring.d);
      scale.setScalar(ring.radius * pulse);
      matrix.compose(position, quaternion, scale);
      this.rings.setMatrixAt(i, matrix);
      this.halos.setMatrixAt(i, matrix);
      const color = ring.gold ? GOLD_COLOR : RING_COLOR;
      this.rings.setColorAt(i, color);
      this.halos.setColorAt(i, color);
    }
    this.rings.instanceMatrix.needsUpdate = true;
    this.halos.instanceMatrix.needsUpdate = true;
    if (this.rings.instanceColor) this.rings.instanceColor.needsUpdate = true;
    if (this.halos.instanceColor) this.halos.instanceColor.needsUpdate = true;

    // Destellos: el sol, las luces de las alas, el motor y los aros recién pasados.
    const sun = this.sunDir;
    const c = this.sunColor;
    this.glows.set(
      GLOW.sun,
      cam.x + sun.x * 820,
      cam.y + sun.y * 820,
      cam.z + sun.z * 820,
      520,
      520,
      c.r * 0.16,
      c.g * 0.14,
      c.b * 0.12,
    );
    const lamp = 0.55 + Math.sin(time * 5) * 0.15;
    this.tip.set(-3.36, 0.14, 0.05).applyMatrix4(plane.matrixWorld);
    this.glows.set(GLOW.navLeft, this.tip.x, this.tip.y, this.tip.z, lamp, lamp, 1.4, 0.2, 0.15);
    this.tip.set(3.36, 0.14, 0.05).applyMatrix4(plane.matrixWorld);
    this.glows.set(GLOW.navRight, this.tip.x, this.tip.y, this.tip.z, lamp, lamp, 0.15, 1.3, 0.5);
    this.tip.set(0, 0, 2.3).applyMatrix4(plane.matrixWorld);
    const flame = blink ? 0 : 0.7 + boosting * 2.6;
    this.glows.set(
      GLOW.engine,
      this.tip.x,
      this.tip.y,
      this.tip.z,
      flame,
      flame,
      1.2,
      0.75 + boosting * 0.3,
      0.35,
    );
    for (let i = 0; i < BURSTS; i++) {
      const burst = this.bursts[i]!;
      burst.age += dt;
      const life = burst.age / 0.6;
      if (life >= 1) {
        this.glows.hide(GLOW.burst + i);
        continue;
      }
      const fade = (1 - life) * (1 - life) * 0.6;
      const s = 10 + life * 34;
      const color = burst.gold ? GOLD_COLOR : RING_COLOR;
      this.glows.set(
        GLOW.burst + i,
        burst.x,
        burst.y,
        burst.z,
        s,
        s,
        color.r * fade,
        color.g * fade,
        color.b * fade,
      );
    }
    this.glows.commit();
  }

  dispose(): void {
    for (const item of this.disposables) item.dispose();
    for (const texture of Object.values(this.textures)) releaseTexture(texture);
    this.rings.dispose();
    this.halos.dispose();
  }
}
