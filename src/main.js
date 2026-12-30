import './styles/main.css';
import './story.js';
import { PHASE1_COPY } from './content/phase1Copy.js';
import { AudioEngine } from './engine/AudioEngine.js';
import { ScrollDirector } from './engine/ScrollDirector.js';
import { ExperienceEngine } from './engine/ExperienceEngine.js';
import { Canvas2DFallback } from './engine/Canvas2DFallback.js';

const canvas = document.getElementById('stage');
const invitationEl = document.getElementById('scene-invitation');
const enterBtn = document.getElementById('enter-btn');
const bloomCopyEl = document.getElementById('scene-bloom-copy');
const wishLine1 = document.getElementById('wish-line-1');
const wishLine2 = document.getElementById('wish-line-2');
const wishLine3 = document.getElementById('wish-line-3');
const progressFill = document.getElementById('progress-fill');
const scrollCue = document.getElementById('scroll-cue');
const audioToggle = document.getElementById('audio-toggle');
const audioLabel = document.getElementById('audio-label');

const audioEngine = new AudioEngine(PHASE1_COPY.audio.src);
const scrollDirector = new ScrollDirector();

let entered = false;
let engine = null;

// Update discreet audio control UI
audioEngine.onChange(({ playing, muted }) => {
  const active = playing && !muted;
  audioToggle.classList.toggle('is-playing', active);
  audioToggle.setAttribute('aria-pressed', active ? 'true' : 'false');
  audioLabel.textContent = active ? 'Sound on' : 'Sound off';
});

audioToggle.addEventListener('click', () => {
  audioEngine.toggleMute();
});

// Drive lightweight GPU-composited DOM choreography directly from the single rAF loop
function updateDOMChoreography(progress, ch) {
  progressFill.style.transform = `scaleY(${scrollDirector.lenis.progress})`;

  // Scene 2 poetic quote (blooming garden)
  const bOp = ch.bloomQuoteOpacity;
  bloomCopyEl.style.opacity = bOp.toFixed(3);
  const bY = (1 - bOp) * 18;
  bloomCopyEl.style.transform = `translate3d(0, ${bY.toFixed(1)}px, 0)`;

  // Scene 4 New Year Wish (cleanly positioned BELOW hands & "Anshu")
  const applyLine = (el, v, shift = 16) => {
    el.style.opacity = v.toFixed(3);
    el.style.transform = `translate3d(0, ${((1 - v) * shift).toFixed(1)}px, 0)`;
  };
  applyLine(wishLine1, ch.wishLine1, 18);
  applyLine(wishLine2, ch.wishLine2, 14);
  applyLine(wishLine3, ch.wishLine3, 14);

  // Scroll cue fades in after entry and retreats gracefully once Wish arrives
  const cueOp = entered ? Math.max(0, 1 - Math.max(0, (progress - 0.72) / 0.14)) * 0.85 : 0;
  scrollCue.style.opacity = cueOp.toFixed(3);
}

// Launch Three.js WebGL film (or seamless 2D Canvas fallback if WebGL fails)
function activateFallback() {
  if (engine instanceof Canvas2DFallback) return;
  try {
    engine?.dispose();
  } catch {
    // ignore
  }
  const fb = new Canvas2DFallback({
    canvas,
    scrollDirector,
    onChoreography: updateDOMChoreography,
  });
  engine = fb;
  if (entered) fb.enter();
  fb.init();
}

async function boot() {
  const webgl = new ExperienceEngine({
    canvas,
    audioEngine,
    scrollDirector,
    onChoreography: updateDOMChoreography,
    onFallback: activateFallback,
  });
  engine = webgl;
  const ok = await webgl.init();
  if (!ok) {
    activateFallback();
  }
}

// Scene 1 -> Main Experience transition
function beginExperience() {
  if (entered) return;
  entered = true;
  document.body.classList.add('has-entered');
  invitationEl.classList.add('is-dismissed');
  invitationEl.setAttribute('aria-hidden', 'true');

  // Start "A Thousand Years" gracefully behind this exact user click gesture
  audioEngine.start();

  // Unlock smooth scrolling & awaken the blooming vine shoots gently
  scrollDirector.enable();
  engine?.enter?.();

  // Gently advance just into the opening vine emergence so motion feels instant & alive!
  window.setTimeout(() => {
    if (scrollDirector.rawProgress < 0.08) {
      scrollDirector.scrollToProgress(0.11, 3.2 / 0.75);
    }
  }, 550);
}

// A refresh should always start at the invitation, even after a long letter.
history.scrollRestoration = 'manual';

enterBtn.addEventListener('click', beginExperience);

// Also support keyboard Enter / Space when invitation button is focused (native button handles it)
// Cleanup cleanly on unload
window.addEventListener('pagehide', (event) => {
  if (event.persisted) return;
  engine?.dispose?.();
  scrollDirector.dispose();
  audioEngine.dispose();
});

boot();
