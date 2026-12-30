import Lenis from 'lenis';

/**
 * ScrollDirector — Owns smooth scrolling (Lenis) and emits a single
 * normalized, framerate-independent progress value p ∈ [0..1].
 * Future Phase 2 chapters only need to extend `.scroll-spacer` height.
 */
export class ScrollDirector {
  constructor() {
    this.rawProgress = 0;
    this.smoothProgress = 0;
    this.velocity = 0;
    this.enabled = false;
    this.lenis = null;

    this.lenis = new Lenis({
      duration: 1.45,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: 'vertical',
      gestureOrientation: 'vertical',
      smoothWheel: true,
      wheelMultiplier: 0.78 * 0.75 ** 2,
      syncTouch: !matchMedia('(prefers-reduced-motion: reduce)').matches,
      touchMultiplier: 0.75 ** 2,
      infinite: false,
    });

    this.lenis.stop();
    this.opening = document.querySelector('.scroll-spacer');
    this.lenis.on('scroll', ({ scroll, velocity }) => {
      this.rawProgress = Math.max(0, Math.min(1, scroll / this.openingLength));
      this.velocity = velocity || 0;
    });
  }

  get openingLength() {
    return Math.max(1, this.opening.offsetHeight - window.innerHeight);
  }

  enable() {
    this.enabled = true;
    document.body.classList.remove('is-locked');
    this.lenis.resize();
    this.lenis.start();
  }

  scrollToProgress(p, duration = 2.6) {
    const maxScroll = this.openingLength;
    const target = Math.max(0, Math.min(1, p)) * maxScroll;
    if (this.enabled) {
      this.lenis.scrollTo(target, { duration });
    } else {
      window.scrollTo({ top: target, behavior: 'auto' });
      this.rawProgress = p;
      this.smoothProgress = p;
    }
  }

  /** Jump immediately (used for testing / anchor deep links) */
  jumpToProgress(p) {
    const maxScroll = this.openingLength;
    const target = Math.max(0, Math.min(1, p)) * maxScroll;
    this.lenis.scrollTo(target, { immediate: true, force: true });
    this.rawProgress = p;
    this.smoothProgress = p;
  }

  update(nowMs, deltaSec, reducedMotion = false) {
    this.lenis.raf(nowMs);
    this.inStory = window.scrollY >= this.opening.offsetHeight;
    const baseEase = reducedMotion ? 0.14 : 0.085;
    const factor = 1 - Math.pow(1 - baseEase, Math.max(0.5, deltaSec * 60));
    this.smoothProgress += (this.rawProgress - this.smoothProgress) * factor;
    if (Math.abs(this.smoothProgress - this.rawProgress) < 0.0001) {
      this.smoothProgress = this.rawProgress;
    }
    return this.smoothProgress;
  }

  dispose() {
    if (this.lenis) {
      this.lenis.destroy();
      this.lenis = null;
    }
  }
}
