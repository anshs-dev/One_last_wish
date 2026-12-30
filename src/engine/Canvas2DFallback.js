import { loadHeartHandsAssets } from '../scenes/Scene3HeartHands.js';
import { computeSceneChoreography } from '../scenes/Scene4NewYearWish.js';

/**
 * Canvas2DFallback — Lightweight non-WebGL graceful experience.
 * Ensures that even if hardware acceleration is disabled, she still sees the
 * glowing rose-gold heart-hands drone formation, "Anshu", and romantic wishes!
 */
export class Canvas2DFallback {
  constructor({ canvas, scrollDirector, onChoreography }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.scroll = scrollDirector;
    this.onChoreography = onChoreography;
    this.rafId = null;
    this.disposed = false;
    this.handsData = null;
    this.strokes = [];
    this.stars = Array.from({ length: 90 }, (_, i) => ({
      x: ((i * 73.1) % 100) / 100,
      y: ((i * 41.7) % 100) / 100,
      r: 0.7 + (i % 4) * 0.45,
      ph: i * 0.9,
    }));
    this._onResize = () => this.resize();
  }

  async init() {
    this.resize();
    window.addEventListener('resize', this._onResize, { passive: true });
    try {
      const assets = await loadHeartHandsAssets();
      this.handsData = assets.data;
      this.strokes = assets.strokes;
    } catch {
      // Fallback runs gracefully with stars & typography
    }
    this.last = performance.now();
    this.elapsed = 0;
    const loop = (now) => {
      if (this.disposed) return;
      this.rafId = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - this.last) / 1000);
      this.last = now;
      this.elapsed += dt;
      this.draw(now, dt);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.floor(this.w * dpr);
    this.canvas.height = Math.floor(this.h * dpr);
    this.canvas.style.width = `${this.w}px`;
    this.canvas.style.height = `${this.h}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  draw(now, dt) {
    const ctx = this.ctx;
    const p = this.scroll.update(now, dt, false);
    if (this.scroll.inStory) return;
    const ch = computeSceneChoreography(p);
    this.onChoreography?.(p, ch);

    ctx.fillStyle = '#09050B';
    ctx.fillRect(0, 0, this.w, this.h);

    const g = ctx.createRadialGradient(this.w * 0.5, this.h * 0.44, 10, this.w * 0.5, this.h * 0.44, Math.max(this.w, this.h) * 0.55);
    g.addColorStop(0, `rgba(180, 62, 108, ${0.18 * (0.4 + ch.backdropBloom + ch.backdropHands)})`);
    g.addColorStop(1, 'rgba(9, 5, 11, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.w, this.h);

    // Ambient stars
    for (const s of this.stars) {
      const a = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(this.elapsed * 1.1 + s.ph));
      ctx.fillStyle = `rgba(255, 240, 224, ${a})`;
      ctx.beginPath();
      ctx.arc(s.x * this.w, s.y * this.h, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Simplified heart-hands point cloud
    if (this.handsData && ch.handsVisibility > 0.02) {
      const total = this.handsData.length / 6;
      const step = Math.max(1, Math.floor(total / 2600));
      const scale = Math.min(this.w, this.h) * 0.135;
      const cx = this.w * 0.5;
      const cy = this.h * (0.50 - ch.wishShift * 0.10);
      ctx.fillStyle = `rgba(246, 198, 186, ${ch.handsVisibility * 0.72})`;
      for (let i = 0; i < total; i += step) {
        const x = this.handsData[i * 6] * scale * (0.85 + 0.15 * ch.handsAssemble);
        const y = -this.handsData[i * 6 + 1] * scale * (0.85 + 0.15 * ch.handsAssemble);
        ctx.fillRect(cx + x, cy + y, 1.8, 1.8);
      }

      if (ch.anshuOpacity > 0.02) {
        ctx.save();
        ctx.strokeStyle = `rgba(255, 246, 236, ${ch.anshuOpacity * 0.9})`;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        for (const stroke of this.strokes) {
          ctx.beginPath();
          stroke.forEach(([sx, sy], idx) => {
            const px = cx + sx * scale * 0.88;
            const py = cy - (sy + 0.08) * scale * 0.88;
            if (idx === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  enter() {}

  dispose() {
    this.disposed = true;
    if (this.rafId != null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this._onResize);
  }
}
