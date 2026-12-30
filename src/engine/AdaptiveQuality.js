/**
 * AdaptiveQuality — Intel UHD / integrated-graphics-first hardware profiler
 * and smooth runtime frame-time governor.
 *
 * Tiers:
 *  - 'lite':     weak laptops, Intel HD/UHD, <=4 GB RAM, mobile, software GL
 *  - 'balanced': typical modern laptops & tablets
 *  - 'cinema':   capable discrete or Apple Silicon GPUs
 */

export const QUALITY_PRESETS = {
  lite: {
    name: 'lite',
    maxDpr: 1.0,
    handParticles: 7200,
    ambientStars: 160,
    vineBranches: 6,
    leafCount: 150,
    bougainvilleaCount: 54,
    camelliaCount: 8,
    loosePetals: 48,
    butterflyCount: 3,
    anshuParticles: 420,
    sparkleMultiplier: 1.15, // slightly larger point sizes compensate for fewer lights
  },
  balanced: {
    name: 'balanced',
    maxDpr: 1.35,
    handParticles: 12500,
    ambientStars: 260,
    vineBranches: 8,
    leafCount: 240,
    bougainvilleaCount: 84,
    camelliaCount: 12,
    loosePetals: 84,
    butterflyCount: 5,
    anshuParticles: 650,
    sparkleMultiplier: 1.0,
  },
  cinema: {
    name: 'cinema',
    maxDpr: 1.75,
    handParticles: 18535,
    ambientStars: 380,
    vineBranches: 10,
    leafCount: 340,
    bougainvilleaCount: 112,
    camelliaCount: 16,
    loosePetals: 120,
    butterflyCount: 7,
    anshuParticles: 900,
    sparkleMultiplier: 0.92,
  },
};

const TIER_ORDER = ['lite', 'balanced', 'cinema'];

export class AdaptiveQuality {
  constructor(gl = null) {
    this.reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    this.isTouch =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(pointer: coarse)').matches;

    // Allow manual testing via ?quality=lite|balanced|cinema
    const params =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search)
        : new URLSearchParams();
    const forced = params.get('quality');

    this.locked = Boolean(forced && QUALITY_PRESETS[forced]);
    this.tier = this.locked ? forced : this.detectTier(gl);
    this.dpr = this.computeDpr();

    // Rolling frame-time governor
    this.samples = [];
    this.maxSamples = 50;
    this.lastAdjustment = 0;
    this.listeners = new Set();
  }

  detectTier(gl) {
    const cores = navigator.hardwareConcurrency || 4;
    const mem = navigator.deviceMemory || 4; // Chrome reports <= 8
    const width = window.innerWidth || 1280;

    let rendererStr = '';
    if (gl) {
      try {
        const dbg = gl.getExtension('WEBGL_debug_renderer_info');
        if (dbg) {
          rendererStr = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
        }
      } catch {
        rendererStr = '';
      }
    }

    const rLow = rendererStr.toLowerCase();
    const isSoftware = /swiftshader|llvmpipe|software|angle.*basic/.test(rLow);
    const isIntegratedWeak =
      /intel.*(hd graphics|uhd graphics [0-5]|uhd graphics$|iris|celeron|pentium)|adreno [1-5]|mali-g[1-6]|powervr/.test(
        rLow
      );
    const isStrongGpu =
      /nvidia|geforce|rtx|gtx|radeon rx|apple m[1-9]|apple gpu/.test(rLow);

    if (isSoftware || mem <= 4 || cores <= 2 || (this.isTouch && width < 768)) {
      return 'lite';
    }
    if (isStrongGpu && mem >= 8 && cores >= 6 && !this.isTouch) {
      return 'cinema';
    }
    if (isIntegratedWeak && mem <= 8 && cores <= 6) {
      return 'lite';
    }
    return 'balanced';
  }

  computeDpr() {
    const preset = this.preset;
    const native = window.devicePixelRatio || 1;
    return Math.min(native, preset.maxDpr);
  }

  get preset() {
    return QUALITY_PRESETS[this.tier];
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    this.dpr = this.computeDpr();
    for (const fn of this.listeners) fn(this.tier, this.preset, this.dpr);
  }

  setTier(tier) {
    if (!QUALITY_PRESETS[tier] || this.tier === tier) return;
    this.tier = tier;
    this.samples.length = 0;
    this.emit();
  }

  /**
   * Call once per rendered frame with deltaMs (clamped below 250ms so tab switches
   * don't trigger false downgrades). Only degrades gently when sustained FPS drops.
   */
  recordFrame(deltaMs, nowMs) {
    if (this.locked || deltaMs <= 0 || deltaMs > 220) return;
    this.samples.push(deltaMs);
    if (this.samples.length > this.maxSamples) this.samples.shift();

    if (this.samples.length < this.maxSamples) return;
    if (nowMs - this.lastAdjustment < 4500) return;

    const sorted = this.samples.slice().sort((a, b) => a - b);
    const p75 = sorted[Math.floor(sorted.length * 0.75)];
    const idx = TIER_ORDER.indexOf(this.tier);

    // If p75 frame time exceeds 31ms (~32 FPS), gracefully step down one rung
    if (p75 > 31 && idx > 0) {
      this.tier = TIER_ORDER[idx - 1];
      this.lastAdjustment = nowMs;
      this.samples.length = 0;
      this.emit();
    } else if (p75 > 23 && this.dpr > 1.0) {
      // Micro-tune DPR before lowering particle counts
      this.dpr = Math.max(1.0, +(this.dpr - 0.15).toFixed(2));
      this.lastAdjustment = nowMs;
      this.samples.length = 0;
      for (const fn of this.listeners) fn(this.tier, this.preset, this.dpr);
    }
  }
}
