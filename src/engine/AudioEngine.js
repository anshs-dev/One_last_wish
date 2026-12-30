/**
 * AudioEngine — Plays "A Thousand Years (Piano & Cello)" gracefully across scenes.
 * Uses a tiny 64-bin Web Audio AnalyserNode for subtle breathing/twinkle reactivity
 * with automatic fallback to gentle harmonic sine modulation if Web Audio is blocked.
 */

const STORAGE_KEY = 'anshu-2027-audio-muted';

// Subtle emotional swell windows in "A Thousand Years (Piano & Cello)" (~266s)
// Used only for delicate shimmer accents — never forces scrolling!
const MUSICAL_SWELLS = [18, 48, 86, 128, 168, 206, 238];

export class AudioEngine {
  constructor(src) {
    this.src = src;
    this.audio = new Audio();
    this.audio.loop = true;
    this.audio.preload = 'none';
    this.audio.crossOrigin = 'anonymous';
    this.audio.volume = 0;

    this.ctx = null;
    this.analyser = null;
    this.bins = null;
    this.started = false;
    this.playing = false;
    this.muted = false;
    this.targetVolume = 0.72;
    this.fadeRaf = null;
    this.energy = 0;
    this.bassEnergy = 0;
    this.lastPulseAt = -10;
    this.listeners = new Set();

    try {
      this.muted = window.localStorage.getItem(STORAGE_KEY) === '1';
    } catch {
      this.muted = false;
    }

    this.audio.addEventListener('play', () => {
      this.playing = true;
      this.notify();
    });
    this.audio.addEventListener('pause', () => {
      this.playing = false;
      this.notify();
    });
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    const state = {
      started: this.started,
      playing: this.playing,
      muted: this.muted,
      currentTime: this.audio.currentTime || 0,
      duration: this.audio.duration || 266,
    };
    for (const fn of this.listeners) fn(state);
  }

  initAnalyser() {
    if (this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const source = this.ctx.createMediaElementSource(this.audio);
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 64;
      this.analyser.smoothingTimeConstant = 0.86;
      source.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
      this.bins = new Uint8Array(this.analyser.frequencyBinCount);
    } catch {
      // Graceful fallback: plain HTMLAudioElement playback without FFT
      this.analyser = null;
      this.bins = null;
    }
  }

  async loadTrack() {
    try {
      const cache = await caches.open('anshu-audio-v2');
      const cached = await cache.match(this.src);
      let track = await cached?.blob();
      if (!track?.size) {
        // Local static hosting can return an empty 204 for a plain MP3 fetch.
        const response = await fetch(this.src, { headers: { Range: 'bytes=0-' } });
        if (!response.ok) throw new Error('Audio unavailable');
        track = await response.blob();
        const total = response.headers.get('Content-Range')?.split('/')[1];
        if (!track.size || (response.status === 206 && track.size !== Number(total))) {
          throw new Error('Incomplete track');
        }
        // Cache Storage accepts complete 200 responses, not partial 206 responses.
        cache.put(this.src, new Response(track)).catch(() => {});
      }
      this.trackUrl = URL.createObjectURL(track);
      this.audio.src = this.trackUrl;
    } catch {
      this.audio.src = this.src;
    }
  }

  async start() {
    this.started = true;
    this.initAnalyser();
    if (this.ctx && this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        // Ignore
      }
    }
    try {
      this.loading ??= this.loadTrack();
      await this.loading;
      await this.audio.play();
      this.fadeTo(this.muted ? 0 : this.targetVolume, 1800);
    } catch {
      // If autoplay somehow fails, UI stays ready for manual toggle
      this.playing = false;
    }
    this.notify();
  }

  toggleMute() {
    if (!this.started) {
      this.muted = false;
      this.start();
      return;
    }
    if (!this.playing) {
      this.muted = false;
      try {
        window.localStorage.setItem(STORAGE_KEY, '0');
      } catch {
        // ignore
      }
      this.start();
      return;
    }
    this.muted = !this.muted;
    try {
      window.localStorage.setItem(STORAGE_KEY, this.muted ? '1' : '0');
    } catch {
      // ignore
    }
    this.fadeTo(this.muted ? 0 : this.targetVolume, 450);
    this.notify();
  }

  togglePlayPause() {
    if (!this.started || !this.playing) {
      this.start();
      return;
    }
    this.fadeTo(0, 320, () => {
      this.audio.pause();
    });
  }

  fadeTo(goal, durationMs = 600, onDone = null) {
    if (this.fadeRaf) cancelAnimationFrame(this.fadeRaf);
    const startVol = this.audio.volume;
    const t0 = performance.now();
    const tick = (now) => {
      const k = Math.min(1, (now - t0) / durationMs);
      const eased = 1 - Math.pow(1 - k, 3);
      this.audio.volume = Math.max(0, Math.min(1, startVol + (goal - startVol) * eased));
      if (k < 1) {
        this.fadeRaf = requestAnimationFrame(tick);
      } else {
        this.fadeRaf = null;
        if (onDone) onDone();
      }
    };
    this.fadeRaf = requestAnimationFrame(tick);
  }

  /**
   * Call once per frame — returns { energy, bass, swell } in [0..1]
   * with zero allocations.
   */
  sample(elapsedSec) {
    let raw = 0;
    let bass = 0;

    if (this.analyser && this.bins && this.playing && !this.muted) {
      this.analyser.getByteFrequencyData(this.bins);
      let sum = 0;
      for (let i = 0; i < this.bins.length; i++) sum += this.bins[i];
      raw = sum / (this.bins.length * 255);
      bass = (this.bins[0] + this.bins[1] + this.bins[2] + this.bins[3]) / (4 * 255);
    } else {
      // Tender heartbeat/cello-like breathing curve when silent or fallback mode
      raw = 0.22 + 0.14 * Math.sin(elapsedSec * 0.72) + 0.06 * Math.sin(elapsedSec * 1.44);
      bass = 0.18 + 0.16 * Math.sin(elapsedSec * 0.54 + 0.8);
    }

    this.energy += (raw - this.energy) * 0.08;
    this.bassEnergy += (bass - this.bassEnergy) * 0.09;

    // Gentle swell proximity cue from song timeline
    let swell = 0;
    if (this.playing && !this.muted) {
      const ct = this.audio.currentTime || 0;
      for (let i = 0; i < MUSICAL_SWELLS.length; i++) {
        const d = Math.abs(ct - MUSICAL_SWELLS[i]);
        if (d < 4.5) {
          const s = 1 - d / 4.5;
          if (s * s > swell) swell = s * s;
        }
      }
    }

    return {
      energy: this.energy,
      bass: this.bassEnergy,
      swell,
    };
  }

  dispose() {
    if (this.fadeRaf) cancelAnimationFrame(this.fadeRaf);
    this.audio.pause();
    this.audio.removeAttribute('src');
    if (this.trackUrl) URL.revokeObjectURL(this.trackUrl);
    if (this.ctx) {
      try {
        this.ctx.close();
      } catch {
        // ignore
      }
    }
    this.listeners.clear();
  }
}
