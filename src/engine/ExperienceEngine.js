import * as THREE from 'three';
import { AdaptiveQuality } from './AdaptiveQuality.js';
import { createBackdrop } from '../scenes/BackdropShader.js';
import { createAmbientStars } from '../scenes/Scene1Invitation.js';
import { createBloomGarden } from '../scenes/Scene2Bloom.js';
import { loadHeartHandsAssets, createHeartHandsScene } from '../scenes/Scene3HeartHands.js';
import { computeSceneChoreography } from '../scenes/Scene4NewYearWish.js';

/**
 * ExperienceEngine — Lightweight, zero-postprocessing Three.js film orchestrator.
 *
 * Built specifically to hold smooth 60 FPS on ordinary Intel UHD laptops:
 *  - ~10 total draw calls
 *  - Automatic quality tier + rolling frame-time governor
 *  - Pauses GPU loop cleanly when tab is hidden
 *  - Graceful WebGL context-loss handler & explicit GPU disposal
 */
export class ExperienceEngine {
  constructor({ canvas, audioEngine, scrollDirector, onChoreography, onFallback }) {
    this.canvas = canvas;
    this.audio = audioEngine;
    this.scroll = scrollDirector;
    this.onChoreography = onChoreography;
    this.onFallback = onFallback;

    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.quality = null;

    this.backdrop = null;
    this.stars = null;
    this.garden = null;
    this.hands = null;
    this.handsReady = false;

    this.rafId = null;
    this.running = false;
    this.lastNow = 0;
    this.elapsed = 0;
    this.entered = false;
    this.entryMix = 0; // eases gently 0->1 when clicking "Let the trouble begin ♡"

    this.pointerTarget = { x: 0, y: 0 };
    this.pointer = { x: 0, y: 0 };
    this.disposed = false;
    this.debugEl = null;
    this.fpsAccum = 0;
    this.fpsFrames = 0;

    this._onResize = this.handleResize.bind(this);
    this._onPointer = this.handlePointer.bind(this);
    this._onVis = this.handleVisibility.bind(this);
    this._onContextLost = this.handleContextLost.bind(this);
  }

  async init() {
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: false, // shader halos + particles are naturally soft; skips MSAA bandwidth!
        alpha: false,
        powerPreference: 'high-performance',
        stencil: false,
        depth: true,
        preserveDrawingBuffer: false,
      });
    } catch {
      this.onFallback?.('WebGL unavailable');
      return false;
    }

    const gl = this.renderer.getContext();
    if (!gl) {
      this.onFallback?.('WebGL context failed');
      return false;
    }

    this.quality = new AdaptiveQuality(gl);
    this.renderer.setPixelRatio(this.quality.dpr);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.setClearColor('#09050B', 1);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);
    this.camera.position.set(0, 0, 7.6);

    const preset = this.quality.preset;

    // 1. Immediate lightweight Layer (renders in < 30ms for instant Invitation beauty!)
    this.backdrop = createBackdrop();
    this.scene.add(this.backdrop.mesh);

    this.stars = createAmbientStars(preset.ambientStars, preset.sparkleMultiplier);
    this.scene.add(this.stars.mesh);

    // 2. Blooming Bougainvillea Conservatory
    this.garden = createBloomGarden(preset);
    this.scene.add(this.garden.group);

    this.handleResize();
    this.bindEvents();
    this.quality.onChange((tier, newPreset, newDpr) => {
      this.renderer?.setPixelRatio(newDpr);
      if (this.hands) {
        this.hands.setParticleBudget(newPreset.handParticles);
      }
      if (this.debugEl) {
        this.debugEl.dataset.tier = tier;
      }
    });

    // Optional lightweight diagnostic badge only when ?debug=1
    if (new URLSearchParams(window.location.search).get('debug') === '1') {
      this.debugEl = document.createElement('div');
      this.debugEl.className = 'perf-debug';
      document.body.appendChild(this.debugEl);
    }

    // Expose safe read-only handle for automated testing & future Phase 2 hooks
    window.__ANSHU_EXPERIENCE__ = {
      getTier: () => this.quality.tier,
      setTier: (t) => this.quality.setTier(t),
      jumpTo: (p) => this.scroll.jumpToProgress(p),
      getProgress: () => this.scroll.smoothProgress,
      getHandsReady: () => this.handsReady,
      getDrawCalls: () => this.renderer?.info?.render?.calls ?? 0,
      getTriangles: () => this.renderer?.info?.render?.triangles ?? 0,
      getFps: () => this._lastFps ?? 0,
    };

    // Start rendering Scene 1 immediately while heart-hands binary streams progressively!
    this.startLoop();

    // 3. Progressive async load of heart-hands.bin & calligraphy strokes (434 KB)
    loadHeartHandsAssets()
      .then((assets) => {
        if (this.disposed) return;
        this.hands = createHeartHandsScene({
          assets,
          flowerOrigins: this.garden.flowerOrigins,
          flowerColors: this.garden.flowerColors,
          preset: this.quality.preset,
        });
        this.scene.add(this.hands.group);
        this.handsReady = true;
      })
      .catch(() => {
        // Non-fatal: keep garden & stars running cleanly
      });

    return true;
  }

  enter() {
    this.entered = true;
  }

  bindEvents() {
    window.addEventListener('resize', this._onResize, { passive: true });
    window.addEventListener('pointermove', this._onPointer, { passive: true });
    document.addEventListener('visibilitychange', this._onVis);
    this.canvas.addEventListener('webglcontextlost', this._onContextLost, false);
  }

  handleResize() {
    if (!this.renderer || !this.camera) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.renderer.setPixelRatio(this.quality.dpr);
  }

  handlePointer(e) {
    const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    const ny = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
    this.pointerTarget.x = Math.max(-1, Math.min(1, nx));
    this.pointerTarget.y = Math.max(-1, Math.min(1, ny));
  }

  handleVisibility() {
    if (document.hidden) {
      this.stopLoop();
    } else if (!this.disposed) {
      this.lastNow = performance.now();
      this.startLoop();
    }
  }

  handleContextLost(e) {
    e.preventDefault();
    this.stopLoop();
    this.onFallback?.('WebGL context lost');
  }

  startLoop() {
    if (this.running || this.disposed) return;
    this.running = true;
    this.lastNow = performance.now();
    const tick = (now) => {
      if (!this.running || this.disposed) return;
      this.rafId = requestAnimationFrame(tick);
      this.renderFrame(now);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stopLoop() {
    this.running = false;
    if (this.rafId != null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  renderFrame(now) {
    const rawDeltaMs = now - this.lastNow;
    this.lastNow = now;
    const deltaMs = Math.min(100, Math.max(1, rawDeltaMs));
    const deltaSec = deltaMs * 0.001;
    this.elapsed += deltaSec;

    // Performance governor & optional debug readout
    this.quality.recordFrame(rawDeltaMs, now);
    if (this.debugEl) {
      this.fpsAccum += rawDeltaMs;
      this.fpsFrames++;
      if (this.fpsAccum > 500) {
        const fps = Math.round((this.fpsFrames * 1000) / this.fpsAccum);
        this._lastFps = fps;
        this.debugEl.textContent = `${fps} fps · ${this.quality.tier} · dpr ${this.quality.dpr} · dc ${this.renderer.info.render.calls}`;
        this.fpsAccum = 0;
        this.fpsFrames = 0;
      }
    }

    // Smooth entry fade-in for Scene 1->2 awakening
    if (this.entered && this.entryMix < 1) {
      this.entryMix = Math.min(1, this.entryMix + deltaSec * 0.68);
    }

    const reduced = this.quality.reducedMotion;
    const progress = this.scroll.update(now, deltaSec, reduced);
    if (this.scroll.inStory) return;
    const ch = computeSceneChoreography(progress);

    // Smooth pointer parallax (framerate-independent lerp!)
    const pFactor = 1 - Math.pow(1 - 0.055, deltaSec * 60);
    this.pointer.x += (this.pointerTarget.x - this.pointer.x) * pFactor;
    this.pointer.y += (this.pointerTarget.y - this.pointer.y) * pFactor;

    const audio = this.audio.sample(this.elapsed);
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const isNarrow = aspect < 0.9;

    // Subtle cinematic camera choreography (never jarring, slow lerped breath!)
    const baseZ = isNarrow ? 10.6 : aspect < 1.25 ? 8.8 : 7.5;
    const camZ = baseZ - ch.bloomGrow * 0.55 + ch.handsVisibility * (isNarrow ? 0.55 : 0.42);
    const camY = -ch.wishShift * 0.15 + this.pointer.y * (reduced ? 0.06 : 0.18);
    const camX = this.pointer.x * (reduced ? 0.08 : 0.24);

    this.camera.position.x += (camX - this.camera.position.x) * pFactor;
    this.camera.position.y += (camY - this.camera.position.y) * pFactor;
    this.camera.position.z += (camZ - this.camera.position.z) * pFactor;
    this.camera.lookAt(0, ch.wishShift * -0.10, 0);

    // Update Layer 1: Backdrop
    this.backdrop.update({
      time: this.elapsed,
      bloomMix: ch.backdropBloom * (0.35 + 0.65 * this.entryMix),
      handsMix: ch.backdropHands,
      wishMix: ch.wishShift,
      energy: audio.energy,
      mouseX: this.pointer.x,
      mouseY: this.pointer.y,
      aspect,
    });

    // Update Layer 2: Ambient starlight & bokeh
    this.stars.update({
      time: this.elapsed,
      pixelRatio: this.quality.dpr,
      opacity: 0.72 + 0.18 * ch.backdropHands + 0.1 * audio.swell,
      energy: audio.energy,
    });

    // Update Layer 3: Real-time Blooming Bougainvillea Garden
    // Fade the gentle entry hint away completely once the film reaches Scene 3
    // so the velvety night sky behind the heart-hands is spotless & zero wasted draw calls!
    const effectiveGrow = Math.max(this.entryMix * 0.14, ch.bloomGrow);
    const entryHintFade = Math.max(0, 1 - Math.max(0, (progress - 0.14) / 0.18));
    const effectiveOpacity = this.entered
      ? Math.max(this.entryMix * 0.36 * entryHintFade, ch.bloomOpacity)
      : 0.14;
    const gardenScale = isNarrow ? 0.74 : 1.0;
    this.garden.group.scale.setScalar(gardenScale);
    this.garden.update({
      time: this.elapsed,
      grow: effectiveGrow,
      opacity: effectiveOpacity,
      dissolve: ch.bloomDissolve,
      swayAmp: reduced ? 0.25 : 1.0,
    });

    // Update Layer 4: Heart-Hands Drone Light Show + "Anshu" Calligraphy
    if (this.hands) {
      const mobileScale = isNarrow ? 0.72 : aspect < 1.25 ? 0.88 : 1.0;
      const wishScale = 1.0 - ch.wishShift * 0.08;
      // Lift heart-hands cleanly into upper canvas so Scene 4 Wish NEVER overlaps them!
      const yLift = isNarrow ? 0.35 + ch.wishShift * 0.75 : 0.05 + ch.wishShift * 0.68;

      this.hands.update({
        time: this.elapsed,
        deltaSec,
        assemble: ch.handsAssemble,
        visibility: ch.handsVisibility,
        anshuWrite: ch.anshuWrite,
        anshuOpacity: ch.anshuOpacity,
        pixelRatio: this.quality.dpr,
        energy: audio.energy,
        swell: audio.swell,
        pointerX: reduced ? this.pointer.x * 0.25 : this.pointer.x,
        pointerY: reduced ? this.pointer.y * 0.25 : this.pointer.y,
        targetYOffset: yLift,
        targetScale: mobileScale * wishScale,
      });
    }

    // Emit choreography state to lightweight DOM text overlays
    this.onChoreography?.(progress, ch);

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.disposed = true;
    this.stopLoop();
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('pointermove', this._onPointer);
    document.removeEventListener('visibilitychange', this._onVis);
    this.canvas.removeEventListener('webglcontextlost', this._onContextLost);

    this.backdrop?.dispose();
    this.stars?.dispose();
    this.garden?.dispose();
    this.hands?.dispose();
    this.renderer?.dispose();
    if (this.debugEl?.parentNode) this.debugEl.parentNode.removeChild(this.debugEl);
  }
}
