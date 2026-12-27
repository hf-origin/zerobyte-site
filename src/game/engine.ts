import * as THREE from 'three';
import { GameAudio } from './audio';
import { StickFigure } from './stickman';
import type { AttackKind } from './stickman';
import {
  AI_NAMES,
  ARENA_THEMES,
  FIGHTER_COLORS,
} from './types';
import type {
  Difficulty,
  EngineEvents,
  EngineState,
  FighterSnapshot,
  GameController,
  GamePreferences,
  HudSnapshot,
  MatchConfig,
  MatchResult,
} from './types';

const ARENA_RADIUS = 13;
const FIGHTER_LIMIT = 12.3;
const GRAVITY = 26;
const JUMP_V = 9.4;
const PLAYER_SPEED = 6.4;
const POINTS_TIME_LIMIT = 240;
const ELIM_TIME_LIMIT = 300;
const MAX_PARTICLES = 900;

const DIFF: Record<Difficulty, { dmg: number; think: number; turn: number; blockChance: number; aggression: number; ultChance: number }> = {
  easy: { dmg: 0.7, think: 0.3, turn: 3.2, blockChance: 0.1, aggression: 0.55, ultChance: 0.35 },
  normal: { dmg: 1, think: 0.2, turn: 5.5, blockChance: 0.22, aggression: 0.8, ultChance: 0.6 },
  hard: { dmg: 1.2, think: 0.12, turn: 8.5, blockChance: 0.4, aggression: 1.05, ultChance: 0.85 },
};

function wrapAngle(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}
function angleDamp(cur: number, target: number, lambda: number, dt: number): number {
  return cur + wrapAngle(target - cur) * (1 - Math.exp(-lambda * dt));
}
function yawTo(from: THREE.Vector3, to: THREE.Vector3): number {
  return Math.atan2(to.x - from.x, to.z - from.z);
}
function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

interface Fighter {
  id: number;
  name: string;
  colorHex: number;
  colorCss: string;
  isPlayer: boolean;
  figure: StickFigure;
  hpBar: THREE.Group;
  hpFg: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  kb: THREE.Vector3;
  vy: number;
  grounded: boolean;
  facing: number;
  spinYaw: number;
  moveDir: THREE.Vector3;
  hp: number;
  energy: number;
  kills: number;
  deaths: number;
  damageDealt: number;
  alive: boolean;
  attackKind: AttackKind;
  attackClock: number;
  attackDur: number;
  attackCd: number;
  didHit: boolean;
  comboStep: number;
  attackSide: number;
  hurtT: number;
  blockHold: boolean;
  dashT: number;
  dashCd: number;
  dashVel: THREE.Vector3;
  invulnT: number;
  respawnT: number;
  deadT: number;
  walkSm: number;
  blinkOn: boolean;
  thinkT: number;
  aiTargetId: number;
  aiStrafe: number;
  aiBlockT: number;
  menuAtkT: number;
  lastKillAt: number;
  killChain: number;
}

interface Particle {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  life: number; maxLife: number;
  r: number; g: number; b: number;
  grav: number;
}

interface SlashFx {
  pivot: THREE.Group;
  mesh: THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>;
  t: number; dur: number; active: boolean;
  baseScale: number; sweep: number;
}

interface ShockFx {
  mesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  t: number; dur: number; active: boolean; maxR: number;
}

interface DmgItem {
  el: HTMLDivElement;
  world: THREE.Vector3;
  t: number; dur: number; active: boolean;
}

const DEFAULT_CONFIG: MatchConfig = {
  mode: 'points',
  fighterCount: 6,
  difficulty: 'normal',
  killsToWin: 10,
  playerName: '玩家',
  playerColor: 0,
  arenaTheme: 'cyan',
};

export class StickEngine implements GameController {
  private readonly container: HTMLElement;
  private readonly events: EngineEvents;
  private readonly audio = new GameAudio();
  private prefs: GamePreferences;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly abort = new AbortController();
  private resizeObs: ResizeObserver | null = null;

  private state: EngineState = 'menu';
  private prePause: EngineState = 'fighting';
  private fighters: Fighter[] = [];
  private config: MatchConfig = { ...DEFAULT_CONFIG };
  private winnerId: number | null = null;

  private readonly keys = new Set<string>();
  private touchMove = { x: 0, y: 0 };
  private touchBlock = false;

  private raf = 0;
  private lastTs = 0;
  private disposed = false;
  private time = 0;
  private elapsed = 0;
  private countdownT = 0;
  private countdownShown = '';

  private timeScale = 1;
  private hitstopT = 0;
  private slowT = 0;
  private slowVal = 1;
  private trauma = 0;
  private camDistMul = 1;
  private menuAngle = 0;
  private finishAngle = 0;
  private confettiT = 0;
  private readonly camSmooth = new THREE.Vector3(0, 9, 15);
  private readonly camTargetSmooth = new THREE.Vector3(0, 1, 0);

  private combo = { hits: 0, timer: 0, max: 0 };

  private readonly accentMats: Array<{ mat: THREE.MeshBasicMaterial; role: 'primary' | 'secondary' }> = [];
  private readonly emissiveMats: Array<{ mat: THREE.MeshStandardMaterial; role: 'primary' | 'secondary' }> = [];
  private lightA: THREE.PointLight | null = null;
  private lightB: THREE.PointLight | null = null;
  private readonly floaters: Array<{ mesh: THREE.Mesh; angle: number; radius: number; height: number; speed: number }> = [];

  private particles: Particle[] = [];
  private particleGeo: THREE.BufferGeometry;
  private particlePos: Float32Array;
  private particleCol: Float32Array;
  private slashes: SlashFx[] = [];
  private shocks: ShockFx[] = [];

  private readonly dmgLayer: HTMLDivElement;
  private dmgPool: DmgItem[] = [];
  private viewW = 800;
  private viewH = 600;

  constructor(container: HTMLElement, events: EngineEvents, prefs: GamePreferences) {
    this.container = container;
    this.events = events;
    this.prefs = prefs;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setClearColor(0x04060d);
    this.container.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';

    this.camera = new THREE.PerspectiveCamera(52, 1, 0.1, 220);
    this.scene.background = new THREE.Color(0x04060d);
    this.scene.fog = new THREE.FogExp2(0x05070f, 0.016);

    this.particleGeo = new THREE.BufferGeometry();
    this.particlePos = new Float32Array(MAX_PARTICLES * 3);
    this.particleCol = new Float32Array(MAX_PARTICLES * 3);
    this.particleGeo.setAttribute('position', new THREE.BufferAttribute(this.particlePos, 3));
    this.particleGeo.setAttribute('color', new THREE.BufferAttribute(this.particleCol, 3));
    this.particleGeo.setDrawRange(0, 0);

    this.dmgLayer = document.createElement('div');
    this.dmgLayer.className = 'sg-dmg-layer';
    this.container.appendChild(this.dmgLayer);
    for (let i = 0; i < 22; i += 1) {
      const el = document.createElement('div');
      el.className = 'sg-dmg';
      el.style.display = 'none';
      this.dmgLayer.appendChild(el);
      this.dmgPool.push({ el, world: new THREE.Vector3(), t: 0, dur: 0.85, active: false });
    }

    this.buildArena();
    this.buildFxPools();
    this.buildRoster(this.config);
    this.applyTheme(this.config.arenaTheme);
    this.applyPreferences(this.prefs);
    this.bindInput();
    this.observeResize();

    this.lastTs = performance.now();
    const loop = (ts: number): void => {
      if (this.disposed) return;
      this.raf = requestAnimationFrame(loop);
      const dtReal = Math.min(0.05, Math.max(0, (ts - this.lastTs) / 1000));
      this.lastTs = ts;
      if (this.state !== 'paused') this.update(dtReal);
      this.renderer.render(this.scene, this.camera);
    };
    this.raf = requestAnimationFrame(loop);
  }

  // ---------- 场景搭建 ----------

  private accentMat(role: 'primary' | 'secondary', opacity = 1): THREE.MeshBasicMaterial {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: opacity < 1,
      opacity,
      blending: opacity < 1 ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: opacity < 1 ? false : true,
    });
    this.accentMats.push({ mat, role });
    return mat;
  }

  private buildArena(): void {
    const hemi = new THREE.HemisphereLight(0x8fb8ff, 0x0a0c18, 0.85);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffffff, 2.4);
    sun.position.set(9, 17, 7);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -17;
    sun.shadow.camera.right = 17;
    sun.shadow.camera.top = 17;
    sun.shadow.camera.bottom = -17;
    sun.shadow.camera.far = 50;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    this.scene.add(sun);
    this.lightA = new THREE.PointLight(0x22d3ee, 1.1, 0, 0);
    this.lightA.position.set(-10, 5, -9);
    this.scene.add(this.lightA);
    this.lightB = new THREE.PointLight(0xe879f9, 0.9, 0, 0);
    this.lightB.position.set(10, 4, 9);
    this.scene.add(this.lightB);

    // 星空穹顶
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(95, 24, 16),
      new THREE.MeshBasicMaterial({ color: 0x05070f, side: THREE.BackSide, fog: false }),
    );
    dome.material.fog = false;
    this.scene.add(dome);

    const starCount = 650;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i += 1) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(rand(0.05, 1));
      const r = rand(58, 82);
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi) + 2;
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starCanvas = document.createElement('canvas');
    starCanvas.width = 32;
    starCanvas.height = 32;
    const starCtx = starCanvas.getContext('2d');
    if (starCtx) {
      const grad = starCtx.createRadialGradient(16, 16, 1, 16, 16, 16);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.4, 'rgba(255,255,255,0.5)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      starCtx.fillStyle = grad;
      starCtx.fillRect(0, 0, 32, 32);
    }
    const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
      color: 0x9fd8ff, size: 0.9, map: new THREE.CanvasTexture(starCanvas), transparent: true, opacity: 0.8,
      depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    }));
    stars.frustumCulled = false;
    this.scene.add(stars);

    // 地面
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(ARENA_RADIUS, 72),
      new THREE.MeshStandardMaterial({ color: 0x0a0d18, roughness: 0.82, metalness: 0.3 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    const grid = new THREE.PolarGridHelper(12.5, 16, 7, 72, 0x24507a, 0x16293f);
    grid.position.y = 0.012;
    const gridMat = grid.material as THREE.Material;
    gridMat.transparent = true;
    (gridMat as THREE.MeshBasicMaterial).opacity = 0.32;
    gridMat.depthWrite = false;
    this.scene.add(grid);

    const flat = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number): THREE.Mesh => {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = y;
      this.scene.add(mesh);
      return mesh;
    };
    flat(new THREE.RingGeometry(ARENA_RADIUS - 0.55, ARENA_RADIUS - 0.05, 96), this.accentMat('primary', 0.35), 0.02);
    flat(new THREE.RingGeometry(8 - 0.06, 8 + 0.06, 96), this.accentMat('secondary', 0.55), 0.015);
    flat(new THREE.RingGeometry(4 - 0.06, 4 + 0.06, 96), this.accentMat('secondary', 0.4), 0.015);
    flat(new THREE.RingGeometry(1.35, 1.7, 64), this.accentMat('primary', 0.8), 0.02);
    flat(new THREE.CircleGeometry(1.35, 48), this.accentMat('primary', 0.1), 0.018);

    // 外圈辉光壁
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(ARENA_RADIUS + 0.15, ARENA_RADIUS + 0.15, 0.55, 96, 1, true),
      this.accentMat('primary', 0.12),
    );
    rim.position.y = 0.27;
    (rim.material as THREE.MeshBasicMaterial).side = THREE.DoubleSide;
    this.scene.add(rim);

    const rimTorus = new THREE.Mesh(new THREE.TorusGeometry(ARENA_RADIUS + 0.05, 0.06, 10, 128), this.accentMat('primary'));
    rimTorus.rotation.x = Math.PI / 2;
    rimTorus.position.y = 0.07;
    this.scene.add(rimTorus);

    // 霓虹柱
    const pillarHeights = [3.4, 5.2, 4.1, 6.0, 3.8, 5.6, 4.4, 3.2, 5.8, 4.8];
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x12172a, roughness: 0.6, metalness: 0.4 });
    for (let i = 0; i < pillarHeights.length; i += 1) {
      const angle = (i / pillarHeights.length) * Math.PI * 2;
      const h = pillarHeights[i] ?? 4;
      const pillar = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.65, h, 0.65), pillarMat);
      shaft.position.y = h / 2;
      shaft.castShadow = true;
      pillar.add(shaft);
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, h * 0.82, 0.67),
        this.accentMat(i % 3 === 0 ? 'secondary' : 'primary'),
      );
      strip.position.set(0, h * 0.48, 0.3);
      pillar.add(strip);
      const capMat = new THREE.MeshStandardMaterial({ color: 0x0b0e18, emissive: 0xe879f9, emissiveIntensity: 1.4 });
      this.emissiveMats.push({ mat: capMat, role: 'secondary' });
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.12, 0.8), capMat);
      cap.position.y = h + 0.06;
      pillar.add(cap);
      pillar.position.set(Math.sin(angle) * 15.4, 0, Math.cos(angle) * 15.4);
      pillar.lookAt(0, 0, 0);
      this.scene.add(pillar);
    }

    // 漂浮全息方块
    for (let i = 0; i < 7; i += 1) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x0b0e18, emissive: 0x22d3ee, emissiveIntensity: 0.85, roughness: 0.3,
        transparent: true, opacity: 0.85,
      });
      this.emissiveMats.push({ mat, role: i % 2 === 0 ? 'primary' : 'secondary' });
      const cube = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.26), mat);
      this.scene.add(cube);
      this.floaters.push({
        mesh: cube,
        angle: (i / 7) * Math.PI * 2,
        radius: rand(8.5, 12),
        height: rand(5, 8.5),
        speed: rand(0.04, 0.1) * (i % 2 === 0 ? 1 : -1),
      });
    }
  }

  private buildFxPools(): void {
    const points = new THREE.Points(this.particleGeo, new THREE.PointsMaterial({
      size: 0.15, vertexColors: true, transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
    }));
    points.frustumCulled = false;
    this.scene.add(points);

    const slashGeo = new THREE.TorusGeometry(1.05, 0.045, 8, 28, 2.1);
    for (let i = 0; i < 14; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(slashGeo, mat);
      mesh.rotation.x = Math.PI / 2;
      mesh.visible = false;
      mesh.frustumCulled = false;
      const pivot = new THREE.Group();
      pivot.add(mesh);
      pivot.visible = false;
      this.scene.add(pivot);
      this.slashes.push({ pivot, mesh, t: 0, dur: 0.16, active: false, baseScale: 1, sweep: 1 });
    }

    const shockGeo = new THREE.RingGeometry(0.8, 1, 56);
    for (let i = 0; i < 6; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(shockGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.06;
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      this.shocks.push({ mesh, t: 0, dur: 0.45, active: false, maxR: 4 });
    }
  }

  private applyTheme(theme: keyof typeof ARENA_THEMES): void {
    const def = ARENA_THEMES[theme] ?? ARENA_THEMES.cyan;
    for (const entry of this.accentMats) entry.mat.color.setHex(entry.role === 'primary' ? def.primary : def.secondary);
    for (const entry of this.emissiveMats) entry.mat.emissive.setHex(entry.role === 'primary' ? def.primary : def.secondary);
    this.lightA?.color.setHex(def.primary);
    this.lightB?.color.setHex(def.secondary);
  }

  // ---------- 选手 ----------

  private makeHpBar(colorHex: number): { group: THREE.Group; fg: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> } {
    const group = new THREE.Group();
    const bg = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, 0.13),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.6, depthTest: false }),
    );
    bg.renderOrder = 20;
    group.add(bg);
    const fgGeo = new THREE.PlaneGeometry(0.86, 0.08);
    fgGeo.translate(0.43, 0, 0);
    const fg = new THREE.Mesh(fgGeo, new THREE.MeshBasicMaterial({ color: colorHex, depthTest: false }));
    fg.position.set(-0.43, 0, 0.01);
    fg.renderOrder = 21;
    group.add(fg);
    group.position.y = 2.2;
    return { group, fg };
  }

  private buildRoster(config: MatchConfig): void {
    for (const f of this.fighters) {
      this.scene.remove(f.figure.group);
      f.figure.dispose();
    }
    this.fighters = [];

    const count = THREE.MathUtils.clamp(Math.round(config.fighterCount), 2, 9);
    const playerColorIdx = THREE.MathUtils.clamp(Math.round(config.playerColor), 0, FIGHTER_COLORS.length - 1);
    const aiColorOrder: number[] = [];
    for (let i = 1; i <= FIGHTER_COLORS.length; i += 1) {
      const idx = (playerColorIdx + i) % FIGHTER_COLORS.length;
      if (idx !== playerColorIdx) aiColorOrder.push(idx);
    }
    const namePool = [...AI_NAMES];
    // 简单洗牌，保证每局对手不同
    for (let i = namePool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [namePool[i], namePool[j]] = [namePool[j]!, namePool[i]!];
    }

    for (let i = 0; i < count; i += 1) {
      const isPlayer = i === 0;
      const colorIdx = isPlayer ? playerColorIdx : (aiColorOrder[(i - 1) % aiColorOrder.length] ?? 1);
      const color = FIGHTER_COLORS[colorIdx]!;
      const figure = new StickFigure(color.hex);
      figure.marker.visible = isPlayer;
      const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
      const pos = new THREE.Vector3(Math.cos(angle) * 5.4, 0, Math.sin(angle) * 5.4);
      figure.group.position.copy(pos);
      figure.group.rotation.y = yawTo(pos, new THREE.Vector3(0, 0, 0));
      this.scene.add(figure.group);
      const bar = this.makeHpBar(color.hex);
      figure.group.add(bar.group);

      const fighter: Fighter = {
        id: i,
        name: isPlayer ? (config.playerName.trim().slice(0, 8) || '玩家') : (namePool[(i - 1) % namePool.length] ?? '对手'),
        colorHex: color.hex,
        colorCss: color.css,
        isPlayer,
        figure,
        hpBar: bar.group,
        hpFg: bar.fg,
        pos,
        vel: new THREE.Vector3(),
        kb: new THREE.Vector3(),
        vy: 0,
        grounded: true,
        facing: yawTo(pos, new THREE.Vector3(0, 0, 0)),
        spinYaw: 0,
        moveDir: new THREE.Vector3(0, 0, 1),
        hp: 100,
        energy: 0,
        kills: 0,
        deaths: 0,
        damageDealt: 0,
        alive: true,
        attackKind: 'none',
        attackClock: 0,
        attackDur: 0,
        attackCd: 0,
        didHit: false,
        comboStep: 0,
        attackSide: 1,
        hurtT: 0,
        blockHold: false,
        dashT: 0,
        dashCd: 0,
        dashVel: new THREE.Vector3(),
        invulnT: 0,
        respawnT: 0,
        deadT: 0,
        walkSm: 0,
        blinkOn: true,
        thinkT: Math.random() * 0.2,
        aiTargetId: -1,
        aiStrafe: 1,
        aiBlockT: 0,
        menuAtkT: rand(1, 4),
        lastKillAt: -99,
        killChain: 0,
      };
      this.fighters.push(fighter);
    }
    barVisible(this.fighters);
  }

  private player(): Fighter {
    return this.fighters[0]!;
  }

  private spawnPointFor(fighter: Fighter): THREE.Vector3 {
    let best = new THREE.Vector3(9, 0, 0);
    let bestScore = -1;
    for (let i = 0; i < 12; i += 1) {
      const angle = (i / 12) * Math.PI * 2;
      const candidate = new THREE.Vector3(Math.cos(angle) * 9.3, 0, Math.sin(angle) * 9.3);
      let minDist = Infinity;
      for (const other of this.fighters) {
        if (other === fighter || !other.alive) continue;
        minDist = Math.min(minDist, candidate.distanceTo(other.pos));
      }
      const score = minDist + rand(0, 1.5);
      if (score > bestScore) {
        bestScore = score;
        best = candidate;
      }
    }
    return best;
  }

  // ---------- 输入 ----------

  private bindInput(): void {
    const signal = this.abort.signal;
    window.addEventListener('keydown', (e) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('input, textarea, select')) return;
      if (this.state === 'fighting' || this.state === 'countdown' || this.state === 'paused') {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      }
      this.keys.add(e.code);
      this.audio.ensure();
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (this.state === 'fighting' || this.state === 'countdown') this.pause();
        else if (this.state === 'paused') this.resume();
        return;
      }
      if (this.state !== 'fighting' || e.repeat) return;
      const p = this.player();
      if (!p) return;
      switch (e.code) {
        case 'KeyJ': this.tryPunch(p); break;
        case 'KeyK': this.tryKick(p); break;
        case 'Space': this.tryJump(p); break;
        case 'ShiftLeft':
        case 'ShiftRight': this.tryDash(p); break;
        case 'KeyE':
        case 'KeyU': this.tryUlt(p); break;
        default: break;
      }
    }, { signal });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    }, { signal });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.touchMove = { x: 0, y: 0 };
      this.touchBlock = false;
      if (this.state === 'fighting') this.pause();
    }, { signal });

    this.container.addEventListener('pointerdown', (e) => {
      this.audio.ensure();
      if (this.state !== 'fighting') return;
      if (e.target !== this.renderer.domElement) return;
      const p = this.player();
      if (!p) return;
      if (e.button === 0) this.tryPunch(p);
      else if (e.button === 2) this.tryKick(p);
    }, { signal });
    this.container.addEventListener('contextmenu', (e) => e.preventDefault(), { signal });
    this.container.addEventListener('wheel', (e) => {
      this.camDistMul = THREE.MathUtils.clamp(this.camDistMul + e.deltaY * 0.001, 0.75, 1.35);
    }, { signal, passive: true });
  }

  private observeResize(): void {
    const apply = (): void => {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.viewW = w;
      this.viewH = h;
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / Math.max(1, h);
      this.camera.updateProjectionMatrix();
    };
    apply();
    this.resizeObs = new ResizeObserver(apply);
    this.resizeObs.observe(this.container);
  }

  // ---------- 对外控制 ----------

  getState(): EngineState {
    return this.state;
  }

  startMatch(config: MatchConfig): void {
    this.audio.ensure();
    this.config = { ...config };
    this.applyTheme(config.arenaTheme);
    this.buildRoster(config);
    this.clearFx();
    this.combo = { hits: 0, timer: 0, max: 0 };
    this.events.onCombo(0);
    this.elapsed = 0;
    this.winnerId = null;
    this.trauma = 0;
    this.hitstopT = 0;
    this.slowT = 0;
    this.timeScale = 1;
    this.countdownT = 3.2;
    this.countdownShown = '';
    this.setState('countdown');
    this.snapCameraToPlayer();
    const modeLabel = config.mode === 'points' ? `积分赛 · 先得 ${config.killsToWin} 破` : '淘汰赛 · 活到最后';
    this.events.onFeed(`对局开始：${modeLabel}`, 'info');
  }

  restartMatch(): void {
    this.startMatch(this.config);
  }

  pause(): void {
    if (this.state !== 'fighting' && this.state !== 'countdown') return;
    this.prePause = this.state;
    this.setState('paused');
  }

  resume(): void {
    if (this.state !== 'paused') return;
    this.setState(this.prePause === 'countdown' ? 'countdown' : 'fighting');
    this.lastTs = performance.now();
  }

  togglePause(): void {
    if (this.state === 'paused') this.resume();
    else this.pause();
  }

  backToMenu(): void {
    this.clearFx();
    this.combo = { hits: 0, timer: 0, max: 0 };
    this.events.onCombo(0);
    this.buildRoster(this.config);
    this.winnerId = null;
    this.setState('menu');
  }

  applyPreferences(prefs: GamePreferences): void {
    this.prefs = prefs;
    this.audio.setVolume(prefs.volume);
    this.audio.setMuted(prefs.muted);
    this.renderer.setPixelRatio(prefs.quality === 'high' ? Math.min(window.devicePixelRatio || 1, 2) : 1);
    if (!prefs.particles) this.particles = [];
    this.dmgLayer.style.display = prefs.damageNumbers ? '' : 'none';
  }

  setArenaTheme(theme: MatchConfig['arenaTheme']): void {
    this.config.arenaTheme = theme;
    this.applyTheme(theme);
  }

  setPlayerColor(index: number): void {
    const clamped = THREE.MathUtils.clamp(Math.round(index), 0, FIGHTER_COLORS.length - 1);
    this.config.playerColor = clamped;
    const color = FIGHTER_COLORS[clamped]!;
    const p = this.player();
    if (!p) return;
    p.colorHex = color.hex;
    p.colorCss = color.css;
    p.figure.setColor(color.hex);
    p.hpFg.material.color.setHex(color.hex);
  }

  setTouchMove(x: number, y: number): void {
    this.touchMove = { x, y };
    this.audio.ensure();
  }

  pressTouch(action: 'punch' | 'kick' | 'jump' | 'dash' | 'block' | 'ult', down: boolean): void {
    if (action === 'block') {
      this.touchBlock = down;
      return;
    }
    if (!down || this.state !== 'fighting') return;
    const p = this.player();
    if (!p) return;
    this.audio.ensure();
    switch (action) {
      case 'punch': this.tryPunch(p); break;
      case 'kick': this.tryKick(p); break;
      case 'jump': this.tryJump(p); break;
      case 'dash': this.tryDash(p); break;
      case 'ult': this.tryUlt(p); break;
      default: break;
    }
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.abort.abort();
    this.resizeObs?.disconnect();
    this.audio.dispose();
    for (const f of this.fighters) f.figure.dispose();
    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh || (obj as THREE.Points).isPoints) {
        const anyMesh = obj as THREE.Mesh & THREE.Points;
        anyMesh.geometry?.dispose();
        const mat = anyMesh.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else mat?.dispose();
      }
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.dmgLayer.remove();
  }

  private setState(next: EngineState): void {
    this.state = next;
    this.events.onStateChange(next);
  }

  // ---------- 动作 ----------

  private facingDir(f: Fighter): THREE.Vector3 {
    return new THREE.Vector3(Math.sin(f.facing), 0, Math.cos(f.facing));
  }

  private playSwing(kind: AttackKind, f: Fighter): void {
    if (f.isPlayer || f.pos.distanceTo(this.player().pos) < 9) {
      if (kind === 'punch') this.audio.punchSwing();
      else if (kind === 'kick') this.audio.punchSwing();
    }
  }

  private faceAssist(f: Fighter): void {
    let best: Fighter | null = null;
    let bestDist = 3.1;
    for (const other of this.fighters) {
      if (other === f || !other.alive) continue;
      const dist = f.pos.distanceTo(other.pos);
      if (dist < bestDist) {
        bestDist = dist;
        best = other;
      }
    }
    if (best) f.facing = yawTo(f.pos, best.pos);
  }

  private startAttack(f: Fighter, kind: AttackKind, dur: number, cd: number): void {
    f.attackKind = kind;
    f.attackClock = 0;
    f.attackDur = dur;
    f.attackCd = cd;
    f.didHit = false;
    if (kind === 'punch') {
      f.comboStep = (f.comboStep + 1) % 3;
      f.attackSide = f.comboStep === 1 ? -1 : 1;
    } else if (kind === 'kick') {
      f.attackSide = 1;
    }
    this.playSwing(kind, f);
  }

  private tryPunch(f: Fighter): void {
    if (!f.alive || f.attackKind !== 'none' || f.attackCd > 0) return;
    if (f.isPlayer) this.faceAssist(f);
    this.startAttack(f, 'punch', 0.3, 0.34);
    f.kb.addScaledVector(this.facingDir(f), 3.4);
  }

  private tryKick(f: Fighter): void {
    if (!f.alive || f.attackKind !== 'none' || f.attackCd > 0) return;
    if (f.isPlayer) this.faceAssist(f);
    this.startAttack(f, 'kick', 0.48, 0.72);
    f.kb.addScaledVector(this.facingDir(f), 2.2);
  }

  private tryJump(f: Fighter): void {
    if (!f.alive || !f.grounded || f.attackKind === 'kick' || f.attackKind === 'ult') return;
    f.vy = JUMP_V;
    f.grounded = false;
    if (f.isPlayer) this.audio.jump();
  }

  private tryDash(f: Fighter): void {
    if (!f.alive || f.dashCd > 0 || f.attackKind === 'ult') return;
    const dir = f.moveDir.lengthSq() > 0.04 ? f.moveDir.clone().setY(0).normalize() : this.facingDir(f);
    f.dashVel.copy(dir).multiplyScalar(17);
    f.dashT = 0.16;
    f.dashCd = 1.05;
    f.invulnT = Math.max(f.invulnT, 0.24);
    f.facing = Math.atan2(dir.x, dir.z);
    if (f.isPlayer) this.audio.dash();
  }

  private tryUlt(f: Fighter): void {
    if (!f.alive || f.energy < 100 || f.attackKind !== 'none') return;
    f.energy = 0;
    this.startAttack(f, 'ult', 0.65, 0.85);
    if (f.isPlayer) {
      this.audio.ult();
      this.addTrauma(0.35);
    } else if (f.pos.distanceTo(this.player().pos) < 10) {
      this.audio.ult();
    }
    this.spawnShock(f.pos, f.colorHex, 2.2, 0.4);
  }

  // ---------- 战斗结算 ----------

  private dealDamage(attacker: Fighter, victim: Fighter, rawDmg: number, kbAmt: number, kind: AttackKind | 'ult'): boolean {
    if (!victim.alive) return false;
    const hitPos = victim.pos.clone().setY(victim.pos.y + 1.25);
    if (victim.invulnT > 0 || victim.dashT > 0) {
      this.spawnBurst(hitPos, 0xcfd8e6, 5, 3, 0.3, 0.4);
      return false;
    }
    const blocking = victim.blockHold && victim.grounded && victim.attackKind === 'none';
    const diffMul = attacker.isPlayer ? 1 : DIFF[this.config.difficulty].dmg;
    let dmg = rawDmg * diffMul;
    let kb = kbAmt;
    if (blocking) {
      dmg *= 0.16;
      kb *= 0.22;
      this.audio.blockHit();
      this.spawnBurst(hitPos, 0xa5d8ff, 10, 4.5, 0.35, 0.6);
      this.spawnDmgNumber(hitPos.clone().setY(victim.pos.y + 2.05), `${Math.max(1, Math.round(dmg))}`, 'block');
      victim.hurtT = Math.max(victim.hurtT, 0.12);
      attacker.energy = Math.min(100, attacker.energy + 3);
      victim.energy = Math.min(100, victim.energy + dmg * 0.5);
      dirPush(victim, attacker, kb, 0);
      return true;
    }

    victim.hp -= dmg;
    victim.hurtT = kind === 'kick' || kind === 'ult' ? 0.38 : 0.28;
    if ((kind === 'kick' || kind === 'ult') && victim.attackKind === 'punch') {
      victim.attackKind = 'none';
      victim.spinYaw = 0;
    }
    dirPush(victim, attacker, kb, kind === 'ult' ? 6 : kind === 'kick' ? 4.2 : 0);
    if (kind === 'kick' || kind === 'ult') victim.grounded = false;

    const isHeavy = kind === 'kick' || kind === 'ult';
    this.spawnBurst(hitPos, attacker.colorHex, isHeavy ? 18 : 10, isHeavy ? 6.5 : 4.5, 0.5, 1);
    this.spawnSlash(victim.pos, yawTo(victim.pos, attacker.pos), attacker.colorHex, isHeavy ? 1.35 : 1, attacker.isPlayer ? 1 : -1);

    if (kind === 'kick' || kind === 'ult') this.audio.kickHit();
    else this.audio.punchHit(attacker.comboStep === 2);
    if (victim.isPlayer) this.audio.hurt();

    attacker.energy = Math.min(100, attacker.energy + dmg * 0.85);
    victim.energy = Math.min(100, victim.energy + dmg * 0.45);
    attacker.damageDealt += dmg;
    this.spawnDmgNumber(hitPos.clone().setY(victim.pos.y + 2.1), `${Math.round(dmg)}`, attacker.isPlayer ? 'deal' : 'hurt');

    if (attacker.isPlayer) {
      this.combo.hits += 1;
      this.combo.timer = 1.7;
      this.combo.max = Math.max(this.combo.max, this.combo.hits);
      this.events.onCombo(this.combo.hits);
      if (isHeavy || attacker.comboStep === 2) this.hitstopT = Math.max(this.hitstopT, 0.05);
      this.addTrauma(isHeavy ? 0.16 : 0.07);
    }
    if (victim.isPlayer) {
      this.events.onPlayerHurt();
      this.addTrauma(0.1 + kbAmt * 0.006);
    }

    if (victim.hp <= 0) this.kill(attacker, victim);
    return true;
  }

  private kill(attacker: Fighter, victim: Fighter): void {
    victim.hp = 0;
    victim.alive = false;
    victim.deadT = 0;
    victim.hurtT = 0;
    victim.attackKind = 'none';
    victim.spinYaw = 0;
    victim.blockHold = false;
    victim.vel.set(0, 0, 0);
    victim.deaths += 1;
    attacker.kills += 1;
    attacker.energy = Math.min(100, attacker.energy + 20);

    const burstPos = victim.pos.clone().setY(victim.pos.y + 1.1);
    this.spawnBurst(burstPos, attacker.colorHex, 26, 8, 0.8, 1);
    this.spawnBurst(burstPos, victim.colorHex, 16, 6, 0.7, 1);
    this.spawnShock(victim.pos, attacker.colorHex, 3.2, 0.5);
    this.audio.ko();
    this.addTrauma(0.32);
    if (attacker.isPlayer || victim.isPlayer) this.slowmo(0.3, 0.5);

    if (this.elapsed - attacker.lastKillAt < 6) attacker.killChain += 1;
    else attacker.killChain = 1;
    attacker.lastKillAt = this.elapsed;

    this.events.onFeed(`${attacker.name} 击破 ${victim.name}`, 'kill', attacker.colorCss);

    if (victim.isPlayer) {
      this.combo.hits = 0;
      this.combo.timer = 0;
      this.events.onCombo(0);
      this.events.onPlayerDeath();
    }

    const chainLabels: Record<number, string> = { 2: '双杀！', 3: '三杀！', 4: '四杀！' };
    if (attacker.killChain >= 2) {
      const label = chainLabels[attacker.killChain] ?? '疯狂连杀！';
      this.events.onAnnounce(label, `${attacker.name} · ${attacker.killChain} 连破`);
    } else if (attacker.isPlayer) {
      this.events.onAnnounce('击破！', `${victim.name} 被打倒了`);
    } else if (victim.isPlayer) {
      this.events.onAnnounce('你倒下了', this.config.mode === 'points' ? '即将重生' : '淘汰赛结束');
    }

    victim.respawnT = this.config.mode === 'points' ? 2.4 : Number.POSITIVE_INFINITY;
  }

  private resolveHit(f: Fighter): void {
    const kind = f.attackKind;
    if (kind === 'ult') {
      let hitAny = false;
      for (const other of this.fighters) {
        if (other === f || !other.alive) continue;
        const dist = f.pos.distanceTo(other.pos);
        if (dist <= 4.3) {
          if (this.dealDamage(f, other, 24, 10.5, 'ult')) hitAny = true;
        }
      }
      this.spawnShock(f.pos, f.colorHex, 4.4, 0.55);
      this.spawnBurst(f.pos.clone().setY(f.pos.y + 1.1), f.colorHex, 24, 7, 0.6, 0.7);
      if (hitAny && f.isPlayer) this.slowmo(0.35, 0.3);
      return;
    }
    const isPunch = kind === 'punch';
    const range = isPunch ? 1.8 : 2.2;
    const dmg = isPunch ? [6, 6.5, 10.5][f.comboStep]! : 13;
    const kb = isPunch ? [2.6, 3, 5.5][f.comboStep]! : 8;
    const dir = this.facingDir(f);
    const candidates: Fighter[] = [];
    for (const other of this.fighters) {
      if (other === f || !other.alive) continue;
      const dx = other.pos.x - f.pos.x;
      const dz = other.pos.z - f.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > range) continue;
      const dot = dist > 0.01 ? (dx * dir.x + dz * dir.z) / dist : 1;
      if (dist >= 0.95 && dot <= (isPunch ? 0.25 : 0.02)) continue;
      candidates.push(other);
    }
    candidates.sort((a, b) => f.pos.distanceTo(a.pos) - f.pos.distanceTo(b.pos));
    const targets = isPunch ? candidates.slice(0, 1) : candidates.slice(0, 3);
    for (const target of targets) this.dealDamage(f, target, dmg, kb, kind);
  }

  private checkEndConditions(): void {
    if (this.state !== 'fighting') return;
    if (this.config.mode === 'points') {
      const winner = this.fighters.find((f) => f.kills >= this.config.killsToWin);
      if (winner) {
        this.endMatch(winner);
        return;
      }
      if (this.elapsed >= POINTS_TIME_LIMIT) this.endMatch(null);
      return;
    }
    const p = this.player();
    if (p && !p.alive) {
      this.endMatch(null);
      return;
    }
    const alive = this.fighters.filter((f) => f.alive);
    if (alive.length === 1) this.endMatch(alive[0]!);
    else if (this.elapsed >= ELIM_TIME_LIMIT) this.endMatch(null);
  }

  private sortStandings(): Fighter[] {
    return [...this.fighters].sort((a, b) =>
      b.kills - a.kills || a.deaths - b.deaths || b.damageDealt - a.damageDealt || b.hp - a.hp,
    );
  }

  private endMatch(winnerFighter: Fighter | null): void {
    if (this.state === 'finished') return;
    const standings = this.sortStandings();
    const winner = winnerFighter ?? standings[0]!;
    this.winnerId = winner.id;
    const p = this.player();
    const placement = p ? standings.indexOf(p) + 1 : 0;
    this.setState('finished');
    this.slowmo(0.35, 0.6);
    if (winnerFighter) {
      this.events.onAnnounce(winner.isPlayer ? '胜利！' : '对决结束', `${winner.name} 获得最终胜利`);
    } else {
      this.events.onAnnounce('对局结束', `你排名第 ${placement} 名`);
    }
    const result: MatchResult = {
      winner: this.snap(winner),
      standings: standings.map((f) => this.snap(f)),
      placement,
      playerKills: p?.kills ?? 0,
      playerDeaths: p?.deaths ?? 0,
      playerDamage: Math.round(p?.damageDealt ?? 0),
      maxCombo: this.combo.max,
      durationSec: Math.round(this.elapsed),
      mode: this.config.mode,
    };
    this.events.onMatchEnd(result);
  }

  private snap(f: Fighter): FighterSnapshot {
    return {
      id: f.id,
      name: f.name,
      colorCss: f.colorCss,
      isPlayer: f.isPlayer,
      hp: Math.max(0, Math.round(f.hp)),
      maxHp: 100,
      energy: Math.round(f.energy),
      kills: f.kills,
      deaths: f.deaths,
      alive: f.alive,
      damageDealt: Math.round(f.damageDealt),
    };
  }

  // ---------- AI ----------

  private aiControl(f: Fighter, dt: number): THREE.Vector3 {
    const params = DIFF[this.config.difficulty];
    f.thinkT -= dt;
    if (f.thinkT <= 0) {
      f.thinkT = params.think * rand(0.7, 1.3);
      let best: Fighter | null = null;
      let bestScore = Infinity;
      for (const other of this.fighters) {
        if (other === f || !other.alive) continue;
        const dist = f.pos.distanceTo(other.pos);
        const score = dist - (other.hp < 35 ? (100 - other.hp) * 0.035 : 0);
        if (score < bestScore) {
          bestScore = score;
          best = other;
        }
      }
      if (best) f.aiTargetId = best.id;
      if (Math.random() < 0.3) f.aiStrafe *= -1;
    }

    let target = this.fighters[f.aiTargetId]!;
    if (!target || !target.alive) {
      let bestDist = Infinity;
      for (const other of this.fighters) {
        if (other === f || !other.alive) continue;
        const d = f.pos.distanceTo(other.pos);
        if (d < bestDist) {
          bestDist = d;
          target = other;
        }
      }
      if (target) f.aiTargetId = target.id;
    }
    if (!target) return new THREE.Vector3();

    const toTarget = target.pos.clone().sub(f.pos).setY(0);
    const dist = toTarget.length();
    const dir = dist > 0.001 ? toTarget.clone().divideScalar(dist) : this.facingDir(f);

    f.facing = angleDamp(f.facing, Math.atan2(dir.x, dir.z), params.turn, dt);

    // 防御反应
    if (f.aiBlockT > 0) {
      f.aiBlockT -= dt;
      f.blockHold = true;
    } else {
      f.blockHold = false;
      if (
        (target.attackKind === 'punch' || target.attackKind === 'kick')
        && dist < 2.5
        && Math.random() < params.blockChance * dt * 7
        && f.attackKind === 'none'
      ) {
        f.aiBlockT = rand(0.25, 0.45);
        f.blockHold = true;
      }
    }

    // 移动：接近 + 环绕
    const move = new THREE.Vector3();
    if (dist > 1.55) move.addScaledVector(dir, 1);
    else if (dist < 1.1 && f.attackKind === 'none') move.addScaledVector(dir, -0.45);
    if (dist < 3.6 && dist > 0.9) {
      const perp = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(f.aiStrafe);
      move.addScaledVector(perp, Math.sin(this.time * 0.9 + f.id * 1.7) * 0.55 + 0.25);
    }
    // 躲避场边
    const fromCenter = Math.hypot(f.pos.x, f.pos.z);
    if (fromCenter > ARENA_RADIUS - 2.4 && fromCenter > 0.01) {
      const inward = new THREE.Vector3(-f.pos.x / fromCenter, 0, -f.pos.z / fromCenter);
      move.addScaledVector(inward, 0.7);
    }

    // 进攻决策
    if (f.attackKind === 'none' && f.attackCd <= 0 && !f.blockHold) {
      if (dist < 1.85 && Math.random() < params.aggression * dt * 3.2) {
        this.faceAssist(f);
        this.tryPunch(f);
      } else if (dist >= 1.2 && dist < 2.3 && Math.random() < 0.28 * params.aggression * dt * 3) {
        this.faceAssist(f);
        this.tryKick(f);
      }
    }
    if (f.energy >= 100 && f.attackKind === 'none') {
      const near = this.fighters.filter((o) => o !== f && o.alive && o.pos.distanceTo(f.pos) <= 4).length;
      if ((near >= 2 && Math.random() < params.ultChance * dt * 2) || (f.hp < 16 && near >= 1 && Math.random() < dt)) {
        this.tryUlt(f);
      }
    }
    if (f.hp < 28 && dist < 3 && f.dashCd <= 0 && Math.random() < dt * 0.9) {
      f.moveDir.copy(dir).multiplyScalar(-1);
      this.tryDash(f);
    }
    if (f.grounded && Math.random() < dt * 0.04) this.tryJump(f);

    if (move.lengthSq() > 1) move.normalize();
    f.moveDir.copy(move);
    return move;
  }

  // ---------- 主循环 ----------

  private update(dtReal: number): void {
    // 时间流控制：顿帧 / 慢动作
    let scale = 1;
    if (this.hitstopT > 0) {
      this.hitstopT -= dtReal;
      scale = 0.08;
    } else if (this.slowT > 0) {
      this.slowT -= dtReal;
      scale = this.slowVal;
    }
    this.timeScale += (scale - this.timeScale) * Math.min(1, dtReal * 14);
    const dt = dtReal * this.timeScale;
    this.time += dt;

    this.updateAmbient(dtReal);
    this.updateParticles(dt);
    this.updateSlashes(dt);
    this.updateShocks(dt);
    this.updateDamageNumbers(dtReal);

    if (this.state === 'menu') {
      this.updateMenu(dtReal);
    } else if (this.state === 'countdown') {
      this.updateCountdown(dtReal);
    } else if (this.state === 'fighting') {
      this.simulate(dt);
      this.emitHud();
    } else if (this.state === 'finished') {
      this.updateFinished(dtReal, dt);
      this.emitHud();
    }
  }

  private updateAmbient(dt: number): void {
    for (const fl of this.floaters) {
      fl.angle += dt * fl.speed;
      fl.mesh.position.set(Math.cos(fl.angle) * fl.radius, fl.height + Math.sin(this.time * 0.9 + fl.radius) * 0.3, Math.sin(fl.angle) * fl.radius);
      fl.mesh.rotation.x += dt * 0.7;
      fl.mesh.rotation.y += dt * 1.1;
    }
  }

  private updateMenu(dt: number): void {
    this.menuAngle += dt * 0.1;
    const dist = 13.5;
    this.camera.position.set(Math.sin(this.menuAngle) * dist, 6.2, Math.cos(this.menuAngle) * dist);
    this.camera.lookAt(0, 1.15, 0);
    for (const f of this.fighters) {
      if (f.attackKind === 'none') {
        f.menuAtkT -= dt;
        if (f.menuAtkT <= 0) {
          f.menuAtkT = rand(1.4, 4.2);
          f.attackKind = 'punch';
          f.attackClock = 0;
          f.attackDur = 0.32;
          f.comboStep = (f.comboStep + 1) % 3;
          f.attackSide = f.comboStep === 1 ? -1 : 1;
          f.facing = yawTo(f.pos, new THREE.Vector3(0, 0, 0));
        }
      }
      if (f.attackKind !== 'none') {
        f.attackClock += dt;
        if (f.attackClock >= f.attackDur) f.attackKind = 'none';
      }
      f.figure.group.rotation.y = f.facing;
      f.figure.update(dt, {
        time: this.time,
        moveSpeed: 0,
        airborne: false,
        attackKind: f.attackKind,
        attackT: f.attackKind === 'none' ? 0 : f.attackClock / f.attackDur,
        attackSide: f.attackSide,
        blocking: false,
        hurtT: 0,
        dashing: false,
        ko: false,
        koT: 0,
        victory: false,
      });
      f.hpBar.visible = false;
    }
  }

  private updateCountdown(dtReal: number): void {
    this.countdownT -= dtReal;
    const n = Math.ceil(this.countdownT - 0.2);
    if (n >= 1 && n <= 3) {
      const label = String(n);
      if (label !== this.countdownShown) {
        this.countdownShown = label;
        this.events.onCountdown(label);
        this.audio.countBeep(false);
      }
    }
    if (this.countdownT <= 0) {
      this.events.onCountdown('FIGHT');
      this.audio.countBeep(true);
      this.elapsed = 0;
      this.setState('fighting');
      this.events.onFeed('战斗开始！把对手全部打倒！', 'info');
    }
    for (const f of this.fighters) {
      f.figure.update(dtReal, {
        time: this.time + f.id * 0.6,
        moveSpeed: 0,
        airborne: false,
        attackKind: 'none',
        attackT: 0,
        attackSide: 1,
        blocking: false,
        hurtT: 0,
        dashing: false,
        ko: false,
        koT: 0,
        victory: false,
      });
    }
    this.updateFightCamera(dtReal);
    this.emitHud();
  }

  private simulate(dt: number): void {
    this.elapsed += dt;

    // 连击窗口
    if (this.combo.timer > 0) {
      this.combo.timer -= dt;
      if (this.combo.timer <= 0 && this.combo.hits > 0) {
        this.combo.hits = 0;
        this.events.onCombo(0);
      }
    }

    const p = this.player();

    for (const f of this.fighters) {
      // 计时器
      f.attackCd = Math.max(0, f.attackCd - dt);
      f.dashCd = Math.max(0, f.dashCd - dt);
      f.hurtT = Math.max(0, f.hurtT - dt);
      f.invulnT = Math.max(0, f.invulnT - dt);

      if (!f.alive) {
        f.deadT += dt;
        if (this.config.mode === 'points' && Number.isFinite(f.respawnT)) {
          f.respawnT -= dt;
          if (f.respawnT <= 0) this.respawn(f);
        }
        f.vel.set(0, 0, 0);
        f.kb.multiplyScalar(Math.exp(-4 * dt));
        f.pos.addScaledVector(f.kb, dt);
        this.applyGravity(f, dt);
        continue;
      }

      // 控制
      let moveVec: THREE.Vector3;
      let speed = PLAYER_SPEED;
      if (f.isPlayer) {
        moveVec = this.playerMoveInput();
        f.blockHold = (this.keys.has('KeyL') || this.touchBlock) && f.grounded && f.attackKind === 'none';
        if (f.blockHold) speed *= 0.35;
        if (moveVec.lengthSq() > 0.04) {
          f.moveDir.copy(moveVec).normalize();
          if (f.attackKind === 'none') {
            f.facing = angleDamp(f.facing, Math.atan2(f.moveDir.x, f.moveDir.z), 16, dt);
          }
        } else {
          f.moveDir.set(0, 0, 0);
        }
      } else {
        moveVec = this.aiControl(f, dt);
        if (f.blockHold) speed *= 0.35;
      }
      if (f.attackKind === 'kick' || f.attackKind === 'ult') speed *= 0.3;
      else if (f.attackKind === 'punch') speed *= 0.6;

      const targetVel = moveVec.clone().multiplyScalar(speed);
      f.vel.x = dampValue(f.vel.x, targetVel.x, 11, dt);
      f.vel.z = dampValue(f.vel.z, targetVel.z, 11, dt);

      // 攻击推进
      if (f.attackKind !== 'none') {
        f.attackClock += dt;
        const progress = f.attackClock / f.attackDur;
        if (!f.didHit && ((f.attackKind === 'punch' || f.attackKind === 'kick') ? progress >= 0.35 : progress >= 0.22)) {
          f.didHit = true;
          this.resolveHit(f);
        }
        if (f.attackKind === 'ult') f.spinYaw += dt * 21 * (1 - progress * 0.35);
        if (progress >= 1) {
          f.attackKind = 'none';
          f.spinYaw = 0;
        }
      }

      // 冲刺位移
      if (f.dashT > 0) {
        f.dashT -= dt;
        f.pos.addScaledVector(f.dashVel, dt);
        this.spawnBurst(f.pos.clone().setY(f.pos.y + 0.9), f.colorHex, 2, 1.2, 0.35, 0.1);
      }

      f.pos.addScaledVector(f.vel, dt);
      f.kb.multiplyScalar(Math.exp(-3.4 * dt));
      f.pos.addScaledVector(f.kb, dt);
      this.applyGravity(f, dt);
      clampToArena(f.pos);
    }

    // 分离
    this.separateFighters();

    // 同步模型
    for (const f of this.fighters) this.syncFigure(f, dt);

    // 镜头震动衰减
    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    if (this.prefs.shake) this.updateFightCamera(dt);
    else {
      this.trauma = 0;
      this.updateFightCameraHard();
    }

    this.checkEndConditions();
    void p;
  }

  private applyGravity(f: Fighter, dt: number): void {
    if (!f.grounded || f.vy > 0) {
      f.vy -= GRAVITY * dt;
      f.pos.y += f.vy * dt;
      if (f.pos.y <= 0) {
        if (f.vy < -7) {
          this.audio.land();
          this.spawnBurst(f.pos.clone().setY(0.12), f.colorHex, 6, 2.2, 0.35, 0.8);
        }
        f.pos.y = 0;
        f.vy = 0;
        f.grounded = true;
      }
    }
  }

  private respawn(f: Fighter): void {
    const spawn = this.spawnPointFor(f);
    f.pos.copy(spawn);
    f.vel.set(0, 0, 0);
    f.kb.set(0, 0, 0);
    f.vy = 0;
    f.hp = 100;
    f.energy *= 0.5;
    f.alive = true;
    f.respawnT = 0;
    f.deadT = 0;
    f.invulnT = 1.3;
    f.attackKind = 'none';
    f.spinYaw = 0;
    f.grounded = true;
    f.facing = yawTo(f.pos, new THREE.Vector3(0, 0, 0));
    this.spawnBurst(f.pos.clone().setY(1), f.colorHex, 22, 5.5, 0.55, 0.6);
    this.spawnShock(f.pos, f.colorHex, 2.4, 0.45);
  }

  private separateFighters(): void {
    const alive = this.fighters.filter((f) => f.alive);
    for (let i = 0; i < alive.length; i += 1) {
      for (let j = i + 1; j < alive.length; j += 1) {
        const a = alive[i]!;
        const b = alive[j]!;
        const dx = b.pos.x - a.pos.x;
        const dz = b.pos.z - a.pos.z;
        const distSq = dx * dx + dz * dz;
        if (distSq > 1.1 * 1.1 || distSq < 1e-6) continue;
        const dist = Math.sqrt(distSq);
        const push = ((1.1 - dist) / 2);
        const nx = dx / dist;
        const nz = dz / dist;
        a.pos.x -= nx * push;
        a.pos.z -= nz * push;
        b.pos.x += nx * push;
        b.pos.z += nz * push;
        clampToArena(a.pos);
        clampToArena(b.pos);
      }
    }
  }

  private syncFigure(f: Fighter, dt: number): void {
    const hSpeed = Math.hypot(f.vel.x, f.vel.z) + Math.hypot(f.kb.x, f.kb.z) * 0.5;
    f.walkSm = dampValue(f.walkSm, f.alive ? THREE.MathUtils.clamp(hSpeed / PLAYER_SPEED, 0, 1) : 0, 8, dt);
    f.figure.group.position.copy(f.pos);
    f.figure.group.rotation.y = f.facing + f.spinYaw;
    f.figure.glowDisc.position.y = -f.pos.y + 0.03;
    f.figure.glowDisc.visible = f.alive;
    f.figure.marker.visible = f.isPlayer && f.alive;

    // 无敌闪烁
    if (f.alive && f.invulnT > 0) {
      const on = Math.sin(this.time * 26) > 0;
      if (on !== f.blinkOn) {
        f.blinkOn = on;
        f.figure.setOpacity(on ? 1 : 0.35);
      }
    } else if (!f.blinkOn) {
      f.blinkOn = true;
      f.figure.setOpacity(f.alive ? 1 : 0.6);
    } else if (!f.alive) {
      f.figure.setOpacity(0.6);
    }

    // 血条
    f.hpBar.visible = f.alive;
    if (f.alive) {
      f.hpBar.lookAt(this.camera.position);
      const ratio = THREE.MathUtils.clamp(f.hp / 100, 0, 1);
      f.hpFg.scale.x = Math.max(0.001, ratio);
      f.hpFg.material.color.setHex(f.hp < 30 ? 0xff4757 : f.colorHex);
    }

    f.figure.update(dt, {
      time: this.time + f.id * 0.7,
      moveSpeed: f.walkSm,
      airborne: !f.grounded,
      attackKind: f.attackKind,
      attackT: f.attackKind === 'none' ? 0 : f.attackClock / f.attackDur,
      attackSide: f.attackSide,
      blocking: f.blockHold && f.alive,
      hurtT: f.hurtT,
      dashing: f.dashT > 0,
      ko: !f.alive,
      koT: THREE.MathUtils.clamp(f.deadT * 1.7, 0, 1),
      victory: this.state === 'finished' && this.winnerId === f.id && f.alive,
    });
  }

  private updateFinished(dtReal: number, dt: number): void {
    const winner = this.fighters[this.winnerId ?? -1];
    this.finishAngle += dtReal * 0.45;
    if (winner) {
      const target = winner.pos;
      this.camera.position.set(
        target.x + Math.sin(this.finishAngle) * 7.5,
        target.y + 3.4,
        target.z + Math.cos(this.finishAngle) * 7.5,
      );
      this.camera.lookAt(target.x, target.y + 1.2, target.z);
      this.confettiT -= dtReal;
      if (this.confettiT <= 0) {
        this.confettiT = rand(0.5, 1.1);
        this.spawnBurst(target.clone().setY(target.y + rand(1.6, 2.6)), winner.colorHex, 16, 4.5, 0.8, 0.5);
      }
    }
    for (const f of this.fighters) {
      f.vel.multiplyScalar(Math.exp(-6 * dt));
      f.pos.addScaledVector(f.vel, dt);
      this.applyGravity(f, dt);
      clampToArena(f.pos);
      this.syncFigure(f, dt);
    }
  }

  // ---------- 镜头 ----------

  private snapCameraToPlayer(): void {
    const p = this.player();
    if (!p) return;
    const centroid = centroidOf(this.fighters);
    this.camTargetSmooth.copy(p.pos).multiplyScalar(0.85).addScaledVector(centroid, 0.15);
    this.camTargetSmooth.y = 0;
    const offset = new THREE.Vector3(0.38, 0.52, 1).normalize().multiplyScalar(11.5 * this.camDistMul);
    this.camSmooth.copy(this.camTargetSmooth).add(offset);
    this.camera.position.copy(this.camSmooth);
    this.camera.lookAt(this.camTargetSmooth.x, 1.1, this.camTargetSmooth.z);
  }

  private updateFightCameraHard(): void {
    this.updateFightCamera(0.016, true);
  }

  private updateFightCamera(dt: number, hard = false): void {
    const p = this.player();
    if (!p) return;
    const centroid = centroidOf(this.fighters);
    const focus = p.pos.clone().multiplyScalar(p.alive ? 0.85 : 0.2).addScaledVector(centroid, p.alive ? 0.15 : 0.8);
    focus.y = 0;
    this.camTargetSmooth.x = dampValue(this.camTargetSmooth.x, focus.x, hard ? 30 : 4.5, dt);
    this.camTargetSmooth.z = dampValue(this.camTargetSmooth.z, focus.z, hard ? 30 : 4.5, dt);
    let spread = 0;
    for (const f of this.fighters) {
      if (!f.alive) continue;
      spread = Math.max(spread, Math.hypot(f.pos.x - focus.x, f.pos.z - focus.z));
    }
    const dist = THREE.MathUtils.clamp(10.8 + spread * 0.45, 10.8, 16) * this.camDistMul;
    const offset = new THREE.Vector3(0.38, 0.52, 1).normalize().multiplyScalar(dist);
    const desired = focus.clone().add(offset);
    this.camSmooth.x = dampValue(this.camSmooth.x, desired.x, hard ? 30 : 5, dt);
    this.camSmooth.y = dampValue(this.camSmooth.y, desired.y, hard ? 30 : 5, dt);
    this.camSmooth.z = dampValue(this.camSmooth.z, desired.z, hard ? 30 : 5, dt);
    this.camera.position.copy(this.camSmooth);
    if (!hard && this.prefs.shake && this.trauma > 0.003) {
      const mag = this.trauma * this.trauma * 0.85;
      this.camera.position.x += rand(-mag, mag);
      this.camera.position.y += rand(-mag * 0.7, mag * 0.7);
      this.camera.position.z += rand(-mag, mag);
    }
    this.camera.lookAt(this.camTargetSmooth.x, 1.12, this.camTargetSmooth.z);
  }

  // ---------- 输入解算 ----------

  private playerMoveInput(): THREE.Vector3 {
    const camForward = this.camTargetSmooth.clone().sub(this.camera.position).setY(0);
    if (camForward.lengthSq() < 1e-6) camForward.set(0, 0, -1);
    camForward.normalize();
    const right = new THREE.Vector3(-camForward.z, 0, camForward.x);
    const move = new THREE.Vector3();
    const k = this.keys;
    if (k.has('KeyW') || k.has('ArrowUp')) move.add(camForward);
    if (k.has('KeyS') || k.has('ArrowDown')) move.sub(camForward);
    if (k.has('KeyD') || k.has('ArrowRight')) move.add(right);
    if (k.has('KeyA') || k.has('ArrowLeft')) move.sub(right);
    if (this.touchMove.x !== 0 || this.touchMove.y !== 0) {
      move.addScaledVector(camForward, -this.touchMove.y);
      move.addScaledVector(right, this.touchMove.x);
    }
    if (move.lengthSq() > 1) move.normalize();
    return move;
  }

  // ---------- HUD ----------

  private emitHud(): void {
    const p = this.player();
    if (!p) return;
    const limit = this.config.mode === 'points' ? POINTS_TIME_LIMIT : ELIM_TIME_LIMIT;
    const snapshot: HudSnapshot = {
      state: this.state,
      elapsedSec: this.elapsed,
      timeLeftSec: this.config.mode === 'points' ? Math.max(0, limit - this.elapsed) : null,
      mode: this.config.mode,
      killsToWin: this.config.killsToWin,
      player: this.snap(p),
      fighters: this.fighters.map((f) => this.snap(f)),
      dashReady: p.dashCd <= 0,
      blocking: p.blockHold,
      respawnIn: !p.alive && this.config.mode === 'points' ? Math.max(0, p.respawnT) : 0,
      aliveCount: this.fighters.filter((f) => f.alive).length,
    };
    this.events.onHud(snapshot);
  }

  // ---------- 特效 ----------

  private addTrauma(amount: number): void {
    if (!this.prefs.shake) return;
    this.trauma = Math.min(1, this.trauma + amount);
  }

  private slowmo(value: number, duration: number): void {
    this.slowVal = value;
    this.slowT = Math.max(this.slowT, duration);
  }

  private spawnBurst(pos: THREE.Vector3, colorHex: number, count: number, speed: number, life: number, grav: number): void {
    if (!this.prefs.particles) return;
    const color = new THREE.Color(colorHex);
    for (let i = 0; i < count; i += 1) {
      if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(rand(-1, 1));
      const sp = speed * rand(0.3, 1.15);
      const brightness = rand(0.75, 1.2);
      this.particles.push({
        x: pos.x, y: pos.y, z: pos.z,
        vx: Math.sin(phi) * Math.cos(theta) * sp,
        vy: Math.abs(Math.cos(phi)) * sp * 0.9 + speed * 0.25,
        vz: Math.sin(phi) * Math.sin(theta) * sp,
        life: life * rand(0.6, 1.2),
        maxLife: life,
        r: Math.min(1, color.r * brightness + 0.15),
        g: Math.min(1, color.g * brightness + 0.15),
        b: Math.min(1, color.b * brightness + 0.15),
        grav,
      });
    }
  }

  private updateParticles(dt: number): void {
    let aliveCount = 0;
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const pt = this.particles[i]!;
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy -= 9 * pt.grav * dt;
      const drag = Math.exp(-1.1 * dt);
      pt.vx *= drag;
      pt.vz *= drag;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.z += pt.vz * dt;
      if (pt.y < 0.05) {
        pt.y = 0.05;
        pt.vy *= -0.4;
      }
    }
    for (const pt of this.particles) {
      const fade = THREE.MathUtils.clamp(pt.life / pt.maxLife, 0, 1);
      this.particlePos[aliveCount * 3] = pt.x;
      this.particlePos[aliveCount * 3 + 1] = pt.y;
      this.particlePos[aliveCount * 3 + 2] = pt.z;
      this.particleCol[aliveCount * 3] = pt.r * fade;
      this.particleCol[aliveCount * 3 + 1] = pt.g * fade;
      this.particleCol[aliveCount * 3 + 2] = pt.b * fade;
      aliveCount += 1;
      if (aliveCount >= MAX_PARTICLES) break;
    }
    this.particleGeo.setDrawRange(0, aliveCount);
    (this.particleGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (this.particleGeo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
  }

  private spawnSlash(pos: THREE.Vector3, yaw: number, colorHex: number, scale: number, sweep: number): void {
    if (!this.prefs.particles) return;
    const fx = this.slashes.find((s) => !s.active) ?? this.slashes[0]!;
    fx.active = true;
    fx.t = 0;
    fx.baseScale = scale;
    fx.sweep = sweep;
    fx.pivot.position.set(pos.x + Math.sin(yaw) * 0.7, pos.y + 1.15, pos.z + Math.cos(yaw) * 0.7);
    fx.pivot.rotation.y = yaw - 0.52;
    fx.mesh.material.color.setHex(colorHex);
    fx.mesh.scale.setScalar(scale * 0.7);
    fx.mesh.material.opacity = 0.95;
    fx.pivot.visible = true;
  }

  private updateSlashes(dt: number): void {
    for (const fx of this.slashes) {
      if (!fx.active) continue;
      fx.t += dt;
      const p = fx.t / fx.dur;
      if (p >= 1) {
        fx.active = false;
        fx.pivot.visible = false;
        continue;
      }
      fx.mesh.scale.setScalar(fx.baseScale * (0.7 + 1.15 * p));
      fx.mesh.material.opacity = 0.95 * (1 - p);
      fx.pivot.rotation.y += fx.sweep * 2.6 * dt * (1 - p);
    }
  }

  private spawnShock(pos: THREE.Vector3, colorHex: number, maxR: number, dur: number): void {
    if (!this.prefs.particles) return;
    const fx = this.shocks.find((s) => !s.active) ?? this.shocks[0]!;
    fx.active = true;
    fx.t = 0;
    fx.dur = dur;
    fx.maxR = maxR;
    fx.mesh.position.set(pos.x, 0.06, pos.z);
    fx.mesh.material.color.setHex(colorHex);
    fx.mesh.scale.setScalar(0.3);
    fx.mesh.material.opacity = 0.85;
    fx.mesh.visible = true;
  }

  private updateShocks(dt: number): void {
    for (const fx of this.shocks) {
      if (!fx.active) continue;
      fx.t += dt;
      const p = fx.t / fx.dur;
      if (p >= 1) {
        fx.active = false;
        fx.mesh.visible = false;
        continue;
      }
      const ease = 1 - (1 - p) * (1 - p);
      fx.mesh.scale.setScalar(0.3 + fx.maxR * ease);
      fx.mesh.material.opacity = 0.85 * (1 - p);
    }
  }

  private spawnDmgNumber(world: THREE.Vector3, text: string, kind: 'deal' | 'hurt' | 'block'): void {
    if (!this.prefs.damageNumbers) return;
    const item = this.dmgPool.find((d) => !d.active) ?? this.dmgPool[0]!;
    item.active = true;
    item.t = 0;
    item.dur = 0.85;
    item.world.copy(world);
    item.el.textContent = text;
    item.el.className = `sg-dmg sg-dmg-${kind}`;
    item.el.style.display = '';
    item.el.style.opacity = '1';
  }

  private readonly projTmp = new THREE.Vector3();
  private updateDamageNumbers(dt: number): void {
    for (const item of this.dmgPool) {
      if (!item.active) continue;
      item.t += dt;
      if (item.t >= item.dur) {
        item.active = false;
        item.el.style.display = 'none';
        continue;
      }
      item.world.y += dt * 1.15;
      this.projTmp.copy(item.world).project(this.camera);
      if (this.projTmp.z > 1) {
        item.el.style.display = 'none';
        continue;
      }
      item.el.style.display = '';
      const x = (this.projTmp.x * 0.5 + 0.5) * this.viewW;
      const y = (-this.projTmp.y * 0.5 + 0.5) * this.viewH;
      const p = item.t / item.dur;
      item.el.style.transform = `translate(-50%,-50%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${1 + (1 - p) * 0.25})`;
      item.el.style.opacity = String(1 - p * p);
    }
  }

  private clearFx(): void {
    this.particles = [];
    for (const s of this.slashes) {
      s.active = false;
      s.pivot.visible = false;
    }
    for (const s of this.shocks) {
      s.active = false;
      s.mesh.visible = false;
    }
    for (const d of this.dmgPool) {
      d.active = false;
      d.el.style.display = 'none';
    }
  }
}

function barVisible(fighters: Fighter[]): void {
  for (const f of fighters) f.hpBar.visible = false;
}

function dampValue(cur: number, target: number, lambda: number, dt: number): number {
  return cur + (target - cur) * (1 - Math.exp(-lambda * dt));
}

function clampToArena(pos: THREE.Vector3): void {
  const len = Math.hypot(pos.x, pos.z);
  if (len > FIGHTER_LIMIT) {
    pos.x *= FIGHTER_LIMIT / len;
    pos.z *= FIGHTER_LIMIT / len;
  }
}

function dirPush(victim: Fighter, attacker: Fighter, kb: number, up: number): void {
  const dx = victim.pos.x - attacker.pos.x;
  const dz = victim.pos.z - attacker.pos.z;
  const len = Math.hypot(dx, dz);
  const nx = len > 0.01 ? dx / len : Math.sin(attacker.facing);
  const nz = len > 0.01 ? dz / len : Math.cos(attacker.facing);
  victim.kb.x += nx * kb;
  victim.kb.z += nz * kb;
  if (up > 0) victim.vy = Math.max(victim.vy, up);
}

function centroidOf(fighters: Fighter[]): THREE.Vector3 {
  const alive = fighters.filter((f) => f.alive);
  const list = alive.length > 0 ? alive : fighters;
  const out = new THREE.Vector3();
  for (const f of list) out.add(f.pos);
  if (list.length > 0) out.divideScalar(list.length);
  out.y = 0;
  return out;
}
