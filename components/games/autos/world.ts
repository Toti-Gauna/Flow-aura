import {
  AdditiveBlending,
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DynamicDrawUsage,
  ExtrudeGeometry,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Shape,
  SphereGeometry,
  Vector3,
  type Material,
  type PerspectiveCamera,
} from "three";

import { GlowSprites } from "@/components/games/motion/scene-kit";
import { getTexture, releaseTexture } from "@/components/games/motion/textures";
import { centerSlope, centerX, RACE, ROAD, type RaceState } from "@/lib/games/autos/race";

import {
  BUILDING_FRAGMENT,
  BUILDING_VERTEX,
  NIGHT_FRAGMENT,
  NIGHT_VERTEX,
  RAIN_FRAGMENT,
  RAIN_VERTEX,
} from "./shaders";

/**
 * El mundo de Autos en three.js: la autopista de noche, la ciudad de neón, el tránsito y el
 * auto. Una clase sin React: la escena la crea una vez y llama a `update()` en cada cuadro.
 * Nada se crea por cuadro; la calzada, las líneas y los guardarraíles son cintas que se
 * reescriben sobre el mismo buffer; postes, edificios y autos van instanciados. Sin sombras:
 * la profundidad sale de la niebla, los reflejos del asfalto mojado y los destellos aditivos.
 */

export const NIGHT = {
  top: "#04050d",
  horizon: "#3b1d63",
  glow: "#ff5c8a",
  fog: "#0b0a1d",
  fogDensity: 0.0052,
  neon: "#ff2e88",
} as const;

const ROWS = 116;
const ROW_LENGTH = 5;
const BEHIND = 25;
const POLES = 26;
const POLE_GAP = 42;
const BUILDINGS = 72;
const BUILDING_GAP = 8;
const GANTRIES = 2;
const GANTRY_GAP = 330;
const RAIN = 220;
const CAR_TINTS = ["#d9dde6", "#1d5cff", "#f2b705", "#12131a", "#b3122a", "#0fb5a6"].map(
  (hex) => new Color(hex),
);

/** Índices del lote de destellos. */
const G_LAMPS = 0;
const G_TRAFFIC = G_LAMPS + POLES;
const G_GANTRY = G_TRAFFIC + RACE.pool;
const G_PLAYER = G_GANTRY + GANTRIES * 2;
const G_FLASH = G_PLAYER + 4;
const G_TOTAL = G_FLASH + 1;

/** Reflejos alargados sobre el asfalto mojado (calcos aditivos, acostados). */
const D_LAMPS = 0;
const D_TRAFFIC = D_LAMPS + POLES;
const D_PLAYER = D_TRAFFIC + RACE.pool;
const D_TOTAL = D_PLAYER + 2;

function hash(index: number, salt: number): number {
  let h = Math.imul(index ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(salt + 1, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

/** Una cinta que sigue la ruta: dos puntos por fila, a un desvío y una altura fijos del eje. */
class Ribbon {
  readonly mesh: Mesh;
  private readonly geometry = new BufferGeometry();
  private readonly positions: BufferAttribute;
  private readonly uvs: BufferAttribute;

  constructor(
    material: Material,
    private readonly ax: number,
    private readonly ay: number,
    private readonly bx: number,
    private readonly by: number,
    private readonly vScale: number,
  ) {
    this.positions = new BufferAttribute(new Float32Array(ROWS * 6), 3);
    this.positions.setUsage(DynamicDrawUsage);
    this.uvs = new BufferAttribute(new Float32Array(ROWS * 4), 2);
    this.uvs.setUsage(DynamicDrawUsage);
    const normals = new Float32Array(ROWS * 6);
    const vertical = ax === bx;
    for (let i = 0; i < ROWS * 2; i++) {
      normals[i * 3] = vertical ? -Math.sign(ax) : 0;
      normals[i * 3 + 1] = vertical ? 0 : 1;
    }
    const index: number[] = [];
    for (let i = 0; i < ROWS - 1; i++) {
      const a = i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    this.geometry.setAttribute("position", this.positions);
    this.geometry.setAttribute("uv", this.uvs);
    this.geometry.setAttribute("normal", new BufferAttribute(normals, 3));
    this.geometry.setIndex(index);
    this.mesh = new Mesh(this.geometry, material);
    this.mesh.frustumCulled = false;
  }

  /** `centres[i]` es el eje de la ruta en la fila `i`, que empieza en `s0`. */
  update(centres: Float32Array, s0: number): void {
    const p = this.positions.array as Float32Array;
    const uv = this.uvs.array as Float32Array;
    for (let i = 0; i < ROWS; i++) {
      const s = s0 + i * ROW_LENGTH;
      const c = centres[i]!;
      const at = i * 6;
      p[at] = c + this.ax;
      p[at + 1] = this.ay;
      p[at + 2] = -s;
      p[at + 3] = c + this.bx;
      p[at + 4] = this.by;
      p[at + 5] = -s;
      const v = s * this.vScale;
      uv[i * 4] = 0;
      uv[i * 4 + 1] = v;
      uv[i * 4 + 2] = 1;
      uv[i * 4 + 3] = v;
    }
    this.positions.needsUpdate = true;
    this.uvs.needsUpdate = true;
  }

  dispose(): void {
    this.geometry.dispose();
  }
}

/** Perfil lateral extruido a lo ancho del auto (el frente mira a −z). */
function extruded(points: readonly (readonly [number, number])[], width: number, bevel: number) {
  const shape = new Shape();
  points.forEach(([x, y], i) => (i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)));
  shape.closePath();
  const geometry = new ExtrudeGeometry(shape, {
    depth: width - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 1,
  });
  geometry.translate(0, 0, -(width - bevel * 2) / 2);
  geometry.rotateY(Math.PI / 2);
  return geometry;
}

// Perfiles (x = largo con el frente en positivo, y = alto), en metros.
const BODY_PROFILE = [
  [-2.1, 0.3],
  [-2.14, 0.7],
  [-1.95, 0.86],
  [-1.2, 0.9],
  [1.0, 0.86],
  [1.95, 0.7],
  [2.14, 0.5],
  [2.08, 0.3],
] as const;
const CABIN_PROFILE = [
  [-1.55, 0.86],
  [-0.95, 1.27],
  [0.25, 1.3],
  [1.05, 0.86],
] as const;

export class RaceWorld {
  readonly root = new Group();
  readonly car = new Group();
  private readonly disposables: { dispose: () => void }[] = [];
  private readonly textures = {
    asphalt: getTexture("asphalt", { repeat: [4, 1] }),
    rough: getTexture("asphalt-rough", { repeat: [1.5, 1] }),
    markings: getTexture("road-markings"),
    stripes: getTexture("stripes", { repeat: [1, 1] }),
    windows: getTexture("windows"),
    skyline: getTexture("skyline"),
    stars: getTexture("stars"),
    glow: getTexture("glow"),
    metal: getTexture("metal"),
    noise: getTexture("noise", { repeat: [30, 30] }),
  };
  private readonly centres = new Float32Array(ROWS);
  private readonly ribbons: Ribbon[] = [];
  private readonly skyMesh: Mesh;
  private readonly sky: ShaderMaterial;
  private readonly ground: Mesh;
  private readonly poles: InstancedMesh;
  private readonly lamps: InstancedMesh;
  private readonly buildings: InstancedMesh;
  private readonly gantries: InstancedMesh;
  private readonly trafficBody: InstancedMesh;
  private readonly trafficCabin: InstancedMesh;
  private readonly trafficRoof: InstancedMesh;
  private readonly trafficBase: InstancedMesh;
  private readonly trafficLights: InstancedMesh;
  private readonly decals: InstancedMesh;
  private readonly glows: GlowSprites;
  private readonly rain: ShaderMaterial;
  private readonly wheels: Mesh[] = [];
  private flash = 9;
  private flashX = 0;
  private flashS = 0;
  private fov = 60;
  private shake = 0;
  private camX = 0;
  private camReady = false;
  // Reusados en cada cuadro.
  private readonly matrix = new Matrix4();
  private readonly position = new Vector3();
  private readonly scale = new Vector3(1, 1, 1);
  private readonly quaternion = new Quaternion();
  private readonly up = new Vector3(0, 1, 0);
  private readonly look = new Vector3();
  private readonly color = new Color();

  constructor() {
    const { textures } = this;

    // Cielo nocturno: degradé, estrellas y la ciudad lejana, en una cúpula que sigue a la cámara.
    this.sky = new ShaderMaterial({
      vertexShader: NIGHT_VERTEX,
      fragmentShader: NIGHT_FRAGMENT,
      side: BackSide,
      depthWrite: false,
      uniforms: {
        uTop: { value: new Color(NIGHT.top) },
        uHorizon: { value: new Color(NIGHT.horizon) },
        uGlow: { value: new Color(NIGHT.glow) },
        uStars: { value: textures.stars },
        uSkyline: { value: textures.skyline },
        uTurn: { value: 0 },
      },
    });
    const dome = new SphereGeometry(900, 40, 24);
    this.skyMesh = new Mesh(dome, this.sky);
    this.skyMesh.frustumCulled = false;
    this.skyMesh.renderOrder = -10;
    this.root.add(this.skyMesh);

    // El suelo fuera de la ruta: oscuro, apenas mojado.
    const groundGeometry = new PlaneGeometry(1800, 1800);
    groundGeometry.rotateX(-Math.PI / 2);
    const groundMaterial = new MeshStandardMaterial({
      color: "#05060b",
      roughness: 0.8,
      metalness: 0,
      roughnessMap: textures.noise,
    });
    this.ground = new Mesh(groundGeometry, groundMaterial);
    this.ground.position.y = -0.06;
    this.ground.frustumCulled = false;
    this.root.add(this.ground);

    // Calzada mojada: la rugosidad baja en los charcos y ahí se refleja la ciudad.
    const asphalt = new MeshStandardMaterial({
      map: textures.asphalt,
      roughnessMap: textures.rough,
      roughness: 0.9,
      metalness: 0.25,
      envMapIntensity: 1.5,
      color: "#9aa0b4",
    });
    const markings = new MeshBasicMaterial({
      color: "#dfe6ff",
      alphaMap: textures.markings,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const rail = new MeshStandardMaterial({
      map: textures.stripes,
      emissiveMap: textures.stripes,
      emissive: "#ffffff",
      emissiveIntensity: 0.22,
      roughness: 0.4,
      metalness: 0.6,
    });
    const neonLeft = new MeshBasicMaterial({ color: new Color(0.1, 1.6, 1.9) });
    const neonRight = new MeshBasicMaterial({ color: new Color(2.0, 0.25, 0.9) });
    const edge = ROAD.half + 0.7;
    this.ribbons.push(
      new Ribbon(asphalt, -edge, 0, edge, 0, 1 / 9),
      new Ribbon(markings, -ROAD.half, 0.015, ROAD.half, 0.015, 1 / 14),
      new Ribbon(rail, -edge, 0.2, -edge, 0.9, 1 / 4),
      new Ribbon(rail, edge, 0.9, edge, 0.2, 1 / 4),
      new Ribbon(neonLeft, -edge - 0.12, 0.98, -edge + 0.12, 0.98, 1),
      new Ribbon(neonRight, edge - 0.12, 0.98, edge + 0.12, 0.98, 1),
    );
    for (const ribbon of this.ribbons) this.root.add(ribbon.mesh);

    // Postes de luz y pórticos.
    const dark = new MeshStandardMaterial({ color: "#1a1c28", roughness: 0.5, metalness: 0.7 });
    const poleGeometry = new BoxGeometry(1, 1, 1);
    this.poles = new InstancedMesh(poleGeometry, dark, POLES * 2 + GANTRIES * 3);
    const lampMaterial = new MeshBasicMaterial({ color: new Color(2.4, 2.0, 1.4) });
    this.lamps = new InstancedMesh(poleGeometry, lampMaterial, POLES);
    const gantryMaterial = new MeshBasicMaterial({ color: new Color(0.2, 1.9, 2.2) });
    this.gantries = new InstancedMesh(poleGeometry, gantryMaterial, GANTRIES);

    // Edificios: cajas con ventanas encendidas y un filo de neón en la terraza.
    const buildingMaterial = new ShaderMaterial({
      vertexShader: BUILDING_VERTEX,
      fragmentShader: BUILDING_FRAGMENT,
      uniforms: {
        uWindows: { value: textures.windows },
        uFogColor: { value: new Color(NIGHT.fog) },
        uFogDensity: { value: NIGHT.fogDensity },
      },
    });
    const buildingGeometry = new BoxGeometry(1, 1, 1);
    buildingGeometry.translate(0, 0.5, 0);
    this.buildings = new InstancedMesh(buildingGeometry, buildingMaterial, BUILDINGS);

    // Tránsito: carrocería, cabina de vidrio, techo, bajos y luces traseras.
    const paint = new MeshStandardMaterial({
      map: textures.metal,
      metalness: 0.75,
      roughness: 0.28,
      envMapIntensity: 1.6,
    });
    const glass = new MeshStandardMaterial({
      color: "#05070d",
      metalness: 1,
      roughness: 0.06,
      envMapIntensity: 2,
    });
    const tail = new MeshBasicMaterial({ color: new Color(3.2, 0.25, 0.3) });
    const bodyGeometry = extruded(BODY_PROFILE, 1.9, 0.07);
    const cabinGeometry = extruded(CABIN_PROFILE, 1.62, 0.05);
    const roofGeometry = new BoxGeometry(1.5, 0.05, 1.1);
    roofGeometry.translate(0, 1.31, 0.35);
    const baseGeometry = new BoxGeometry(1.96, 0.3, 4.0);
    baseGeometry.translate(0, 0.27, 0);
    const tailGeometry = new BoxGeometry(1.7, 0.1, 0.06);
    tailGeometry.translate(0, 0.72, 2.16);
    this.trafficBody = new InstancedMesh(bodyGeometry, paint, RACE.pool);
    this.trafficCabin = new InstancedMesh(cabinGeometry, glass, RACE.pool);
    this.trafficRoof = new InstancedMesh(roofGeometry, paint, RACE.pool);
    this.trafficBase = new InstancedMesh(baseGeometry, dark, RACE.pool);
    this.trafficLights = new InstancedMesh(tailGeometry, tail, RACE.pool);

    // Reflejos sobre el asfalto.
    const decalGeometry = new PlaneGeometry(1, 1);
    decalGeometry.rotateX(-Math.PI / 2);
    const decalMaterial = new MeshBasicMaterial({
      map: textures.glow,
      blending: AdditiveBlending,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    this.decals = new InstancedMesh(decalGeometry, decalMaterial, D_TOTAL);
    this.decals.renderOrder = 4;

    const instanced = [
      this.poles,
      this.lamps,
      this.gantries,
      this.buildings,
      this.trafficBody,
      this.trafficCabin,
      this.trafficRoof,
      this.trafficBase,
      this.trafficLights,
      this.decals,
    ];
    for (const mesh of instanced) {
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      this.root.add(mesh);
    }
    for (let i = 0; i < RACE.pool; i++) {
      this.trafficBody.setColorAt(i, CAR_TINTS[0]!);
      this.trafficRoof.setColorAt(i, CAR_TINTS[0]!);
    }
    for (let i = 0; i < D_TOTAL; i++) this.decals.setColorAt(i, this.color.setRGB(0, 0, 0));

    this.glows = new GlowSprites(G_TOTAL, textures.glow, NIGHT.fogDensity);
    this.root.add(this.glows.mesh);

    // Llovizna: rayas finas que se repiten alrededor de la cámara.
    const rainGeometry = new InstancedBufferGeometry();
    const quad = new PlaneGeometry(1, 1);
    rainGeometry.index = quad.index;
    rainGeometry.setAttribute("position", quad.getAttribute("position"));
    const base = new Float32Array(RAIN * 3);
    for (let i = 0; i < RAIN; i++) {
      base[i * 3] = hash(i, 1) * 44;
      base[i * 3 + 1] = hash(i, 2) * 16;
      base[i * 3 + 2] = hash(i, 3) * 70;
    }
    rainGeometry.setAttribute("aBase", new InstancedBufferAttribute(base, 3));
    rainGeometry.instanceCount = RAIN;
    this.rain = new ShaderMaterial({
      vertexShader: RAIN_VERTEX,
      fragmentShader: RAIN_FRAGMENT,
      blending: AdditiveBlending,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uCam: { value: new Vector3() },
        uTime: { value: 0 },
        uSpeed: { value: 0 },
      },
    });
    const rainMesh = new Mesh(rainGeometry, this.rain);
    rainMesh.frustumCulled = false;
    rainMesh.renderOrder = 8;
    this.root.add(rainMesh);

    this.buildCar(bodyGeometry, cabinGeometry, roofGeometry, baseGeometry, glass, dark);
    this.root.add(this.car);

    this.disposables.push(
      this.sky,
      dome,
      groundGeometry,
      groundMaterial,
      asphalt,
      markings,
      rail,
      neonLeft,
      neonRight,
      ...this.ribbons,
      dark,
      poleGeometry,
      lampMaterial,
      gantryMaterial,
      buildingMaterial,
      buildingGeometry,
      paint,
      glass,
      tail,
      bodyGeometry,
      cabinGeometry,
      roofGeometry,
      baseGeometry,
      tailGeometry,
      decalGeometry,
      decalMaterial,
      this.glows,
      rainGeometry,
      quad,
      this.rain,
    );
  }

  /** El auto de quien juega: las mismas piezas que el tránsito, con ruedas, alerón y luces. */
  private buildCar(
    bodyGeometry: BufferGeometry,
    cabinGeometry: BufferGeometry,
    roofGeometry: BufferGeometry,
    baseGeometry: BufferGeometry,
    glass: Material,
    dark: Material,
  ): void {
    const paint = new MeshStandardMaterial({
      color: "#ff3b2f",
      map: this.textures.metal,
      metalness: 0.8,
      roughness: 0.22,
      envMapIntensity: 1.9,
      emissive: "#5a0a05",
      emissiveIntensity: 0.35,
    });
    const tail = new MeshBasicMaterial({ color: new Color(3.6, 0.3, 0.35) });
    const head = new MeshBasicMaterial({ color: new Color(2.6, 2.5, 2.2) });
    const rim = new MeshStandardMaterial({ color: "#c9ced9", metalness: 1, roughness: 0.25 });
    const body = new Mesh(bodyGeometry, paint);
    const cabin = new Mesh(cabinGeometry, glass);
    const roof = new Mesh(roofGeometry, paint);
    const base = new Mesh(baseGeometry, dark);
    const tailGeometry = new BoxGeometry(1.74, 0.07, 0.06);
    const tailBar = new Mesh(tailGeometry, tail);
    tailBar.position.set(0, 0.74, 2.16);
    const headGeometry = new BoxGeometry(0.42, 0.08, 0.06);
    const headLeft = new Mesh(headGeometry, head);
    headLeft.position.set(-0.62, 0.62, -2.13);
    const headRight = new Mesh(headGeometry, head);
    headRight.position.set(0.62, 0.62, -2.13);
    const wingGeometry = new BoxGeometry(1.8, 0.05, 0.36);
    const wing = new Mesh(wingGeometry, dark);
    wing.position.set(0, 1.1, 1.95);
    const strutGeometry = new BoxGeometry(0.06, 0.24, 0.2);
    const strutLeft = new Mesh(strutGeometry, dark);
    strutLeft.position.set(-0.6, 0.98, 1.95);
    const strutRight = new Mesh(strutGeometry, dark);
    strutRight.position.set(0.6, 0.98, 1.95);
    const wheelGeometry = new CylinderGeometry(0.36, 0.36, 0.3, 18);
    wheelGeometry.rotateZ(Math.PI / 2);
    const rimGeometry = new CylinderGeometry(0.2, 0.2, 0.31, 10);
    rimGeometry.rotateZ(Math.PI / 2);
    for (const [x, z] of [
      [-0.9, -1.35],
      [0.9, -1.35],
      [-0.9, 1.35],
      [0.9, 1.35],
    ] as const) {
      const wheel = new Mesh(wheelGeometry, dark);
      wheel.position.set(x, 0.36, z);
      wheel.add(new Mesh(rimGeometry, rim));
      this.wheels.push(wheel);
      this.car.add(wheel);
    }
    this.car.add(
      body,
      cabin,
      roof,
      base,
      tailBar,
      headLeft,
      headRight,
      wing,
      strutLeft,
      strutRight,
    );
    this.disposables.push(
      paint,
      tail,
      head,
      rim,
      tailGeometry,
      headGeometry,
      wingGeometry,
      strutGeometry,
      wheelGeometry,
      rimGeometry,
    );
  }

  reset(): void {
    this.camReady = false;
    this.flash = 9;
    this.shake = 0;
  }

  /** Chispazo donde fue el choque. */
  crash(state: RaceState): void {
    this.flash = 0;
    this.flashX = state.crashX;
    this.flashS = state.crashS;
    this.shake = 1;
  }

  private place(
    mesh: InstancedMesh,
    index: number,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    yaw = 0,
  ): void {
    this.position.set(x, y, z);
    this.scale.set(sx, sy, sz);
    this.quaternion.setFromAxisAngle(this.up, yaw);
    this.matrix.compose(this.position, this.quaternion, this.scale);
    mesh.setMatrixAt(index, this.matrix);
  }

  update(
    state: RaceState,
    dt: number,
    time: number,
    camera: PerspectiveCamera,
    reducedMotion: boolean,
  ): void {
    const { phases } = state;
    const s = state.s;
    const z = -s;
    const centre = centerX(s, phases);
    const slope = centerSlope(s, phases);

    // La ruta: las cintas se reescriben desde un poco atrás del auto.
    const s0 = Math.floor(s / ROW_LENGTH) * ROW_LENGTH - BEHIND;
    for (let i = 0; i < ROWS; i++) this.centres[i] = centerX(s0 + i * ROW_LENGTH, phases);
    for (const ribbon of this.ribbons) ribbon.update(this.centres, s0);

    // El auto: gira con el volante y con la curva, y se hamaca un poco.
    const car = this.car;
    const blink = state.shield > 0 && Math.floor(time * 10) % 2 === 0;
    car.visible = !blink;
    car.position.set(centre + state.x, 0, z);
    const drift = Math.max(-0.3, Math.min(0.3, state.vx / Math.max(24, state.speed)));
    car.rotation.set(0, -(slope + drift * 0.8), -drift * 0.35, "YXZ");
    const spin = (state.speed * dt) / 0.36;
    for (const wheel of this.wheels) wheel.rotation.x -= spin;

    // Cámara de persecución: atrás y arriba, mira hacia donde va la ruta.
    const speedRatio = Math.min(1.4, state.speed / (RACE.baseSpeed + RACE.extraSpeed));
    const back = 7.4 - speedRatio * 0.9;
    const targetX = centerX(s - back, phases) + state.x * 0.78;
    if (!this.camReady) {
      this.camX = targetX;
      this.camReady = true;
    } else {
      this.camX += (targetX - this.camX) * (1 - Math.exp(-dt * 7));
    }
    this.shake = Math.max(0, this.shake - dt * 2.2);
    const jolt = reducedMotion ? 0 : this.shake * this.shake;
    const rumble = reducedMotion ? 0 : (state.nitroOn ? 0.035 : 0.012) * speedRatio;
    camera.position.set(
      this.camX + Math.sin(time * 61) * (jolt * 0.4 + rumble),
      2.55 + Math.sin(time * 47) * (jolt * 0.3 + rumble),
      z + back,
    );
    this.look.set(centerX(s + 22, phases) + state.x * 0.55, 1.0, z - 22);
    camera.lookAt(this.look);
    if (!reducedMotion) camera.rotateZ(-drift * 0.12);
    const fov = reducedMotion ? 62 : 58 + speedRatio * 14 + (state.nitroOn ? 8 : 0);
    this.fov += (fov - this.fov) * Math.min(1, dt * 4);
    if (Math.abs(camera.fov - this.fov) > 0.01) {
      camera.fov = this.fov;
      camera.updateProjectionMatrix();
    }

    const cam = camera.position;
    this.skyMesh.position.copy(cam);
    this.sky.uniforms.uTurn!.value = slope * 0.06 + s * 0.00002;
    this.ground.position.set(cam.x, -0.06, cam.z - 500);
    (this.rain.uniforms.uCam!.value as Vector3).copy(cam);
    this.rain.uniforms.uTime!.value = time;
    this.rain.uniforms.uSpeed!.value = state.speed;

    const color = this.color;

    // Postes, uno de cada lado por vez, con su farol, su destello y su reflejo en el asfalto.
    const firstPole = Math.floor((s - 20) / POLE_GAP);
    for (let i = 0; i < POLES; i++) {
      const k = firstPole + i;
      const ps = k * POLE_GAP;
      const side = k % 2 === 0 ? -1 : 1;
      const px = centerX(ps, phases) + side * (ROAD.half + 1.5);
      const lampX = px - side * 2.3;
      this.place(this.poles, i * 2, px, 4.4, -ps, 0.16, 8.8, 0.16);
      this.place(this.poles, i * 2 + 1, px - side * 1.2, 8.75, -ps, 2.5, 0.1, 0.14);
      this.place(this.lamps, i, lampX, 8.66, -ps, 0.9, 0.06, 0.26);
      this.glows.set(G_LAMPS + i, lampX, 8.6, -ps, 5.2, 5.2, 0.75, 0.6, 0.38);
      this.place(this.decals, D_LAMPS + i, lampX - side * 1.2, 0.02, -ps, 5.5, 1, 26);
      this.decals.setColorAt(D_LAMPS + i, color.setRGB(0.3, 0.24, 0.16));
    }

    // Pórticos con una barra de luz, cada tanto.
    const firstGantry = Math.floor((s - 20) / GANTRY_GAP);
    for (let i = 0; i < GANTRIES; i++) {
      const gs = (firstGantry + i) * GANTRY_GAP + 160;
      const gx = centerX(gs, phases);
      const at = POLES * 2 + i * 3;
      this.place(this.poles, at, gx - ROAD.half - 1.4, 3.6, -gs, 0.3, 7.2, 0.3);
      this.place(this.poles, at + 1, gx + ROAD.half + 1.4, 3.6, -gs, 0.3, 7.2, 0.3);
      this.place(this.poles, at + 2, gx, 7.3, -gs, ROAD.half * 2 + 3.1, 0.5, 0.3);
      this.place(this.gantries, i, gx, 6.95, -gs + 0.05, ROAD.half * 2 + 1, 0.09, 0.06);
      this.glows.set(G_GANTRY + i * 2, gx - 4, 6.95, -gs, 13, 3.4, 0.05, 0.42, 0.5);
      this.glows.set(G_GANTRY + i * 2 + 1, gx + 4, 6.95, -gs, 13, 3.4, 0.05, 0.42, 0.5);
    }

    // Edificios a los dos lados, cada uno con su tamaño y su tono (según su número).
    const firstBuilding = Math.floor((s - 40) / BUILDING_GAP);
    for (let i = 0; i < BUILDINGS; i++) {
      const k = firstBuilding + i;
      const bs = k * BUILDING_GAP;
      const side = k % 2 === 0 ? -1 : 1;
      const far = hash(k, 5);
      const width = 12 + hash(k, 6) * 16;
      const depth = 12 + hash(k, 7) * 14;
      const height = 14 + hash(k, 8) * 34 + far * far * 90;
      const bx = centerX(bs, phases) + side * (ROAD.half + 15 + far * 70 + width / 2);
      this.place(this.buildings, i, bx, -0.1, -bs, width, height, depth, hash(k, 9) * 0.5 - 0.25);
      // El color lleva el tono del neón (r), cuánto brilla (g) y un corrimiento de ventanas (b).
      this.buildings.setColorAt(
        i,
        color.setRGB(hash(k, 10), 0.55 + hash(k, 11) * 0.45, hash(k, 12)),
      );
    }

    // Tránsito.
    const cars = state.cars;
    for (let i = 0; i < cars.length; i++) {
      const other = cars[i]!;
      if (!other.active) {
        this.scale.setScalar(0);
        this.matrix.compose(this.position.set(0, -50, z), this.quaternion.identity(), this.scale);
        this.trafficBody.setMatrixAt(i, this.matrix);
        this.trafficCabin.setMatrixAt(i, this.matrix);
        this.trafficRoof.setMatrixAt(i, this.matrix);
        this.trafficBase.setMatrixAt(i, this.matrix);
        this.trafficLights.setMatrixAt(i, this.matrix);
        this.decals.setMatrixAt(D_TRAFFIC + i, this.matrix);
        this.glows.hide(G_TRAFFIC + i);
        continue;
      }
      const ox = centerX(other.s, phases) + other.x;
      const yaw = -centerSlope(other.s, phases);
      this.place(this.trafficBody, i, ox, 0, -other.s, 1, 1, 1, yaw);
      this.trafficCabin.setMatrixAt(i, this.matrix);
      this.trafficRoof.setMatrixAt(i, this.matrix);
      this.trafficBase.setMatrixAt(i, this.matrix);
      this.trafficLights.setMatrixAt(i, this.matrix);
      const tint = CAR_TINTS[other.tint % CAR_TINTS.length]!;
      this.trafficBody.setColorAt(i, tint);
      this.trafficRoof.setColorAt(i, tint);
      this.glows.set(G_TRAFFIC + i, ox, 0.74, -other.s + 2.25, 4.6, 1.5, 1.1, 0.07, 0.09);
      this.place(this.decals, D_TRAFFIC + i, ox, 0.02, -other.s + 6.5, 2.6, 1, 10);
      this.decals.setColorAt(D_TRAFFIC + i, color.setRGB(0.55, 0.03, 0.05));
    }

    // Luces del auto: faros sobre el asfalto, luz trasera y el nitro.
    const cx = car.position.x;
    this.place(this.decals, D_PLAYER, cx - slope * 9, 0.02, z - 11, 7.5, 1, 22);
    this.decals.setColorAt(D_PLAYER, color.setRGB(0.5, 0.48, 0.4));
    this.place(this.decals, D_PLAYER + 1, cx, 0.02, z + 4.2, 2.4, 1, 5);
    this.decals.setColorAt(D_PLAYER + 1, color.setRGB(0.28, 0.02, 0.03));
    const lit = blink ? 0 : 1;
    this.glows.set(G_PLAYER, cx, 0.76, z + 2.2, 3.6 * lit, 1.1 * lit, 0.7, 0.05, 0.06);
    const nitro = state.nitroOn ? 1 + Math.sin(time * 40) * 0.2 : 0;
    this.glows.set(G_PLAYER + 1, cx - 0.5, 0.42, z + 2.5, 2.4 * nitro, 2.4 * nitro, 0.3, 0.9, 2.2);
    this.glows.set(G_PLAYER + 2, cx + 0.5, 0.42, z + 2.5, 2.4 * nitro, 2.4 * nitro, 0.3, 0.9, 2.2);
    this.glows.set(G_PLAYER + 3, cx, 0.3, z + 4.2, 7 * nitro, 2.2 * nitro, 0.1, 0.35, 0.9);

    // Chispazo del choque.
    this.flash += dt;
    const life = this.flash / 0.5;
    if (life < 1) {
      const fade = (1 - life) * (1 - life);
      const size = 6 + life * 22;
      this.glows.set(
        G_FLASH,
        centerX(this.flashS, phases) + this.flashX,
        1,
        -this.flashS,
        size,
        size,
        2.4 * fade,
        1.5 * fade,
        0.6 * fade,
      );
    } else {
      this.glows.hide(G_FLASH);
    }
    this.glows.commit();

    for (const mesh of [
      this.poles,
      this.lamps,
      this.gantries,
      this.buildings,
      this.trafficBody,
      this.trafficCabin,
      this.trafficRoof,
      this.trafficBase,
      this.trafficLights,
      this.decals,
    ]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  dispose(): void {
    for (const item of this.disposables) item.dispose();
    for (const texture of Object.values(this.textures)) releaseTexture(texture);
    for (const mesh of [
      this.poles,
      this.lamps,
      this.gantries,
      this.buildings,
      this.trafficBody,
      this.trafficCabin,
      this.trafficRoof,
      this.trafficBase,
      this.trafficLights,
      this.decals,
    ]) {
      mesh.dispose();
    }
  }
}
