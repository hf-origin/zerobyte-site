import { NEWYEAR_TARGET_MS, newyearPhase } from '../shared/newyear';

interface FireworkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

function startFireworks(canvas: HTMLCanvasElement): () => void {
  const context = canvas.getContext('2d');
  if (!context) return () => {};
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (reducedMotion) return () => {};
  const colors = ['#ffd166', '#ff7a90', '#ffb86b', '#8bd3ff', '#f5a3ff', '#fff3c4'];
  let width = 1;
  let height = 1;
  let particles: FireworkParticle[] = [];
  let frame = 0;
  let lastTime = 0;
  let nextBurst = 0;

  const resize = (): void => {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
  };

  const spawnBurst = (): void => {
    const cx = width * (0.12 + Math.random() * 0.76);
    const cy = height * (0.12 + Math.random() * 0.48);
    const color = colors[Math.floor(Math.random() * colors.length)];
    const count = 26 + Math.floor(Math.random() * 22);
    const speed = 48 + Math.random() * 110;
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.2;
      const velocity = speed * (0.35 + Math.random() * 0.75);
      const life = 1.1 + Math.random() * 0.9;
      particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        life,
        maxLife: life,
        color: Math.random() > 0.25 ? color : '#fff3c4',
        size: 1.2 + Math.random() * 1.8,
      });
    }
  };

  const draw = (time: number): void => {
    const delta = Math.min(0.05, lastTime ? (time - lastTime) / 1000 : 0.016);
    lastTime = time;
    context.globalCompositeOperation = 'source-over';
    context.fillStyle = 'rgba(5, 8, 22, 0.2)';
    context.fillRect(0, 0, width, height);
    context.globalCompositeOperation = 'lighter';
    if (time > nextBurst) {
      spawnBurst();
      nextBurst = time + 500 + Math.random() * 900;
    }
    particles = particles.filter((particle) => {
      particle.life -= delta;
      if (particle.life <= 0) return false;
      particle.vy += 38 * delta;
      particle.vx *= 0.992;
      particle.vy *= 0.992;
      particle.x += particle.vx * delta;
      particle.y += particle.vy * delta;
      const alpha = Math.max(0, particle.life / particle.maxLife);
      context.globalAlpha = alpha;
      context.fillStyle = particle.color;
      context.beginPath();
      context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      context.fill();
      return true;
    });
    context.globalAlpha = 1;
    context.globalCompositeOperation = 'source-over';
    frame = window.requestAnimationFrame(draw);
  };

  resize();
  window.addEventListener('resize', resize);
  spawnBurst();
  frame = window.requestAnimationFrame(draw);
  return () => {
    window.cancelAnimationFrame(frame);
    window.removeEventListener('resize', resize);
    particles = [];
  };
}

/** 启动跨年页面的倒计时、阶段切换与烟花动画；返回清理函数。 */
export function startNewyearEffects(root: HTMLElement): () => void {
  const page = root.querySelector<HTMLElement>('[data-newyear-page]');
  if (!page) return () => {};
  const days = page.querySelector<HTMLElement>('[data-newyear-days]');
  const hours = page.querySelector<HTMLElement>('[data-newyear-hours]');
  const minutes = page.querySelector<HTMLElement>('[data-newyear-minutes]');
  const seconds = page.querySelector<HTMLElement>('[data-newyear-seconds]');
  const update = (): void => {
    const now = Date.now();
    page.dataset.phase = newyearPhase(now);
    const remaining = Math.max(0, NEWYEAR_TARGET_MS - now);
    const totalSeconds = Math.floor(remaining / 1000);
    const dayValue = Math.floor(totalSeconds / 86400);
    const hourValue = Math.floor((totalSeconds % 86400) / 3600);
    const minuteValue = Math.floor((totalSeconds % 3600) / 60);
    const secondValue = totalSeconds % 60;
    if (days) days.textContent = String(dayValue).padStart(2, '0');
    if (hours) hours.textContent = String(hourValue).padStart(2, '0');
    if (minutes) minutes.textContent = String(minuteValue).padStart(2, '0');
    if (seconds) seconds.textContent = String(secondValue).padStart(2, '0');
  };
  update();
  const timer = window.setInterval(update, 1000);
  const canvas = page.querySelector<HTMLCanvasElement>('[data-newyear-fireworks]');
  const stopFireworks = canvas ? startFireworks(canvas) : () => {};
  return () => {
    window.clearInterval(timer);
    stopFireworks();
  };
}
