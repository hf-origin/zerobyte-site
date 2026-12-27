import * as THREE from 'three';

export type AttackKind = 'none' | 'punch' | 'kick' | 'ult';

export interface AnimState {
  time: number;
  /** 0..1 移动速度强度 */
  moveSpeed: number;
  airborne: boolean;
  attackKind: AttackKind;
  /** 攻击进度 0..1 */
  attackT: number;
  /** 出拳侧：1 右手，-1 左手 */
  attackSide: number;
  blocking: boolean;
  /** 受击剩余时间（秒） */
  hurtT: number;
  dashing: boolean;
  ko: boolean;
  /** 倒地动画进度 0..1 */
  koT: number;
  victory: boolean;
}

function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

function discTexture(): THREE.Texture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const gradient = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, 'rgba(255,255,255,0.9)');
    gradient.addColorStop(0.45, 'rgba(255,255,255,0.35)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  return texture;
}

let sharedDiscTexture: THREE.Texture | null = null;

/** 程序化骨骼火柴人：关节组 + 胶囊圆柱四肢，面向本地 +Z。 */
export class StickFigure {
  /** 外层组：由引擎设置位置与朝向 */
  readonly group = new THREE.Group();
  /** 脚下辉光圆盘，引擎负责贴地 */
  readonly glowDisc: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>;
  /** 玩家标记箭头（非玩家隐藏） */
  readonly marker: THREE.Mesh<THREE.ConeGeometry, THREE.MeshBasicMaterial>;

  private readonly fall = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly upper = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly shoulderL = new THREE.Group();
  private readonly shoulderR = new THREE.Group();
  private readonly elbowL = new THREE.Group();
  private readonly elbowR = new THREE.Group();
  private readonly hipL = new THREE.Group();
  private readonly hipR = new THREE.Group();
  private readonly kneeL = new THREE.Group();
  private readonly kneeR = new THREE.Group();

  private readonly bodyMat: THREE.MeshStandardMaterial;
  private readonly jointMat: THREE.MeshStandardMaterial;
  private readonly visorMat: THREE.MeshStandardMaterial;
  private readonly discMat: THREE.MeshBasicMaterial;
  private walkPhase = Math.random() * Math.PI * 2;
  private koShown = 0;

  constructor(facingColor: number) {
    this.bodyMat = new THREE.MeshStandardMaterial({
      color: 0x141826,
      emissive: facingColor,
      emissiveIntensity: 0.42,
      roughness: 0.35,
      metalness: 0.15,
    });
    this.jointMat = new THREE.MeshStandardMaterial({
      color: 0x0b0e18,
      emissive: facingColor,
      emissiveIntensity: 1.25,
      roughness: 0.3,
      metalness: 0.1,
    });
    this.visorMat = new THREE.MeshStandardMaterial({
      color: 0x111111,
      emissive: 0xffffff,
      emissiveIntensity: 1.6,
      roughness: 0.2,
    });

    const hipY = 0.98;
    this.body.position.y = hipY;
    this.fall.add(this.body);
    this.group.add(this.fall);

    // 胸腔组（可扭转/前倾）
    this.upper.position.y = 0.02;
    this.body.add(this.upper);

    const torsoGeo = new THREE.CylinderGeometry(0.105, 0.135, 0.52, 14);
    torsoGeo.translate(0, 0.26, 0);
    const torso = new THREE.Mesh(torsoGeo, this.bodyMat);
    torso.castShadow = true;
    this.upper.add(torso);

    const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 12), this.jointMat);
    pelvis.scale.set(1.25, 0.75, 0.9);
    pelvis.castShadow = true;
    this.body.add(pelvis);

    // 头
    this.head.position.y = 0.52;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.1, 10), this.jointMat);
    neck.position.y = 0.02;
    this.head.add(neck);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.205, 24, 18), this.bodyMat);
    skull.position.y = 0.24;
    skull.scale.set(0.95, 1.12, 0.98);
    skull.castShadow = true;
    this.head.add(skull);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.07, 0.06), this.visorMat);
    visor.position.set(0, 0.27, 0.16);
    this.head.add(visor);
    this.upper.add(this.head);

    // 手臂
    const buildArm = (side: 1 | -1): { shoulder: THREE.Group; elbow: THREE.Group } => {
      const shoulder = side < 0 ? this.shoulderL : this.shoulderR;
      const elbow = side < 0 ? this.elbowL : this.elbowR;
      shoulder.position.set(0.27 * side, 0.48, 0);
      shoulder.add(this.limb(0.3, 0.055, this.bodyMat));
      const shoulderBall = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 10), this.jointMat);
      shoulderBall.castShadow = true;
      shoulder.add(shoulderBall);
      elbow.position.y = -0.3;
      elbow.add(this.limb(0.28, 0.048, this.bodyMat));
      const elbowBall = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), this.jointMat);
      elbow.add(elbowBall);
      const fist = new THREE.Mesh(new THREE.SphereGeometry(0.078, 14, 10), this.jointMat);
      fist.position.y = -0.3;
      fist.castShadow = true;
      elbow.add(fist);
      shoulder.add(elbow);
      this.upper.add(shoulder);
      return { shoulder, elbow };
    };
    buildArm(-1);
    buildArm(1);

    // 腿
    const buildLeg = (side: 1 | -1): void => {
      const hip = side < 0 ? this.hipL : this.hipR;
      const knee = side < 0 ? this.kneeL : this.kneeR;
      hip.position.set(0.12 * side, -0.02, 0);
      hip.add(this.limb(0.46, 0.068, this.bodyMat));
      const hipBall = new THREE.Mesh(new THREE.SphereGeometry(0.082, 14, 10), this.jointMat);
      hipBall.castShadow = true;
      hip.add(hipBall);
      knee.position.y = -0.46;
      knee.add(this.limb(0.44, 0.056, this.bodyMat));
      const kneeBall = new THREE.Mesh(new THREE.SphereGeometry(0.066, 12, 10), this.jointMat);
      knee.add(kneeBall);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.055, 0.22), this.jointMat);
      foot.position.set(0, -0.44, 0.05);
      foot.castShadow = true;
      knee.add(foot);
      hip.add(knee);
      this.body.add(hip);
    };
    buildLeg(-1);
    buildLeg(1);

    // 脚下辉光
    sharedDiscTexture ??= discTexture();
    this.discMat = new THREE.MeshBasicMaterial({
      map: sharedDiscTexture,
      color: facingColor,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.glowDisc = new THREE.Mesh(new THREE.CircleGeometry(0.62, 32), this.discMat);
    this.glowDisc.rotation.x = -Math.PI / 2;
    this.glowDisc.position.y = 0.03;
    this.group.add(this.glowDisc);

    // 玩家标记
    const markerMat = new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.95 });
    this.marker = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.22, 4), markerMat);
    this.marker.rotation.x = Math.PI;
    this.marker.position.y = 2.45;
    this.marker.visible = false;
    this.group.add(this.marker);

    this.setColor(facingColor);
  }

  private limb(length: number, radius: number, mat: THREE.Material): THREE.Mesh {
    const geo = new THREE.CylinderGeometry(radius * 0.85, radius, length, 12);
    geo.translate(0, -length / 2, 0);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    return mesh;
  }

  setColor(hex: number): void {
    this.bodyMat.emissive.setHex(hex);
    this.jointMat.emissive.setHex(hex);
    this.discMat.color.setHex(hex);
    const white = new THREE.Color(0xffffff);
    const tinted = new THREE.Color(hex);
    this.visorMat.emissive.copy(white.lerp(tinted, 0.35));
  }

  setOpacity(value: number): void {
    for (const mat of [this.bodyMat, this.jointMat, this.visorMat]) {
      mat.transparent = value < 1;
      mat.opacity = value;
    }
    this.discMat.opacity = 0.5 * value;
  }

  update(dt: number, anim: AnimState): void {
    const ms = THREE.MathUtils.clamp(anim.moveSpeed, 0, 1);
    if (ms > 0.03 && !anim.ko) this.walkPhase += dt * (5 + ms * 8);
    const phase = this.walkPhase;
    const env = anim.attackKind === 'none' ? 0 : Math.sin(Math.PI * THREE.MathUtils.clamp(anim.attackT, 0, 1));
    const hurt = THREE.MathUtils.clamp(anim.hurtT / 0.28, 0, 1);
    const l = 18;

    // ---- 腿 ----
    let hipLx = Math.sin(phase) * 0.8 * ms + 0.04;
    let hipRx = -Math.sin(phase) * 0.8 * ms - 0.04;
    let kneeLx = (0.5 - 0.5 * Math.cos(phase)) * 0.95 * ms + 0.06;
    let kneeRx = (0.5 - 0.5 * Math.cos(phase + Math.PI)) * 0.95 * ms + 0.06;
    if (anim.airborne && !anim.ko) {
      hipLx = -0.55; kneeLx = 0.95;
      hipRx = 0.35; kneeRx = 0.45;
    }
    if (anim.attackKind === 'kick') {
      const legSide = anim.attackSide;
      if (legSide > 0) { hipRx = -1.5 * Math.max(env, 0.15); kneeRx = 0.12; }
      else { hipLx = -1.5 * Math.max(env, 0.15); kneeLx = 0.12; }
    }
    if (anim.blocking) {
      hipLx = -0.28; hipRx = 0.32; kneeLx = 0.35; kneeRx = 0.3;
    }
    if (anim.ko) { hipLx = -0.15; hipRx = 0.2; kneeLx = 0.25; kneeRx = 0.15; }

    // ---- 手臂 ----
    let shLx = -0.78 - Math.sin(phase) * 0.35 * ms;
    let shRx = -0.78 + Math.sin(phase) * 0.35 * ms;
    let elLx = -2.05;
    let elRx = -2.05;
    let shLz = 0.12 + (anim.airborne ? -0.55 : 0);
    let shRz = -0.12 + (anim.airborne ? 0.55 : 0);

    if (anim.attackKind === 'punch') {
      if (anim.attackSide > 0) { shRx = -0.78 - 0.98 * env; elRx = -2.05 + 1.97 * env; }
      else { shLx = -0.78 - 0.98 * env; elLx = -2.05 + 1.97 * env; }
    }
    if (anim.attackKind === 'kick') { shLx = 0.35 * env; shRx = 0.35 * env; elLx = -0.7; elRx = -0.7; }
    if (anim.attackKind === 'ult') {
      const e = Math.max(env, 0.35);
      shLz = -1.25 * e; shRz = 1.25 * e;
      shLx = -0.25; shRx = -0.25; elLx = -0.2; elRx = -0.2;
    }
    if (anim.blocking) {
      shLx = -1.0; shRx = -1.0; elLx = -2.05; elRx = -2.05; shLz = 0.4; shRz = -0.4;
    }
    if (anim.victory) {
      shLx = -2.85; shRx = -2.85; elLx = -0.25; elRx = -0.25; shLz = -0.25; shRz = 0.25;
    }
    if (hurt > 0 && !anim.ko) {
      shLx += 0.85 * hurt; shRx += 0.85 * hurt;
      elLx += 1.1 * hurt; elRx += 1.1 * hurt;
    }
    if (anim.ko) {
      shLz = -0.85 * anim.koT; shRz = 0.85 * anim.koT;
      shLx = 0.3; shRx = 0.5; elLx = -0.4; elRx = -0.9;
    }

    const d = (obj: THREE.Group, prop: 'x' | 'y' | 'z', target: number, lambda = l): void => {
      obj.rotation[prop] = damp(obj.rotation[prop], target, lambda, dt);
    };
    d(this.hipL, 'x', hipLx); d(this.hipR, 'x', hipRx);
    d(this.kneeL, 'x', kneeLx); d(this.kneeR, 'x', kneeRx);
    d(this.shoulderL, 'x', shLx); d(this.shoulderR, 'x', shRx);
    d(this.shoulderL, 'z', shLz); d(this.shoulderR, 'z', shRz);
    d(this.elbowL, 'x', elLx); d(this.elbowR, 'x', elRx);

    // ---- 躯干 ----
    const bob = anim.ko ? 0 : Math.sin(anim.time * 2.1) * 0.015 + Math.abs(Math.sin(phase)) * 0.045 * ms
      + (anim.victory ? Math.abs(Math.sin(anim.time * 7)) * 0.14 : 0);
    this.body.position.y = damp(this.body.position.y, 0.98 + bob, 14, dt);

    let upperX = 0;
    let upperY = 0;
    if (anim.dashing) upperX = 0.38;
    if (anim.attackKind === 'punch') upperY = -0.4 * env * anim.attackSide;
    if (anim.attackKind === 'kick') upperX = -0.22 * env;
    if (anim.attackKind === 'ult') upperX = 0.15;
    upperX -= 0.42 * hurt;
    if (anim.blocking) upperX = 0.18;
    d(this.upper, 'x', upperX);
    d(this.upper, 'y', upperY);
    d(this.head, 'x', -0.35 * hurt + (anim.dashing ? 0.1 : 0));

    // 待机呼吸式微动，避免雕像感
    this.head.rotation.y = damp(this.head.rotation.y, Math.sin(anim.time * 0.7) * 0.08, 3, dt);

    // ---- 倒地 ----
    const targetKo = anim.ko ? THREE.MathUtils.clamp(anim.koT, 0, 1) : 0;
    this.koShown = damp(this.koShown, targetKo, 6, dt);
    const easeOut = 1 - (1 - this.koShown) * (1 - this.koShown);
    this.fall.rotation.x = -Math.PI / 2 * easeOut;
    if (!anim.ko && this.koShown < 0.02) this.fall.rotation.x = 0;

    // 玩家标记浮动
    if (this.marker.visible) {
      this.marker.position.y = 2.45 + Math.sin(anim.time * 3.2) * 0.07;
      this.marker.rotation.y += dt * 2.4;
    }
    // 辉光脉冲
    const pulse = 1 + Math.sin(anim.time * 4) * 0.06;
    this.glowDisc.scale.setScalar(pulse);
  }

  dispose(): void {
    this.group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.geometry?.dispose();
        const mat = mesh.material as THREE.Material | THREE.Material[];
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else mat?.dispose();
      }
    });
  }
}
