/**
 * Scene4NewYearWish — Coordinates the poetic finale overlay state & gentle
 * living shimmer without obstructing the heart-hands formation or "Anshu".
 */

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function computeSceneChoreography(progress) {
  // Smooth continuous film timeline [0..1]
  // 0.00 - 0.08 : Scene 1 Invitation (dissolves cleanly once user enters & scrolls)
  // 0.04 - 0.44 : Scene 2 A World Blooming for Her (real-time growth!)
  // 0.38 - 0.80 : Scene 3 Flowers -> vortex -> Heart Hands -> "Anshu" script!
  // 0.78 - 1.00 : Scene 4 New Year Wish rises cleanly beneath hands

  const bloomGrow = smoothstep(0.03, 0.34, progress);
  const bloomFadeOut = 1.0 - smoothstep(0.42, 0.56, progress);
  const bloomDissolve = smoothstep(0.36, 0.54, progress);

  const bloomQuoteIn = smoothstep(0.16, 0.25, progress);
  const bloomQuoteOut = 1.0 - smoothstep(0.37, 0.46, progress);
  const bloomQuoteOpacity = bloomQuoteIn * bloomQuoteOut;

  const handsVisibility = smoothstep(0.36, 0.48, progress);
  const handsAssemble = smoothstep(0.40, 0.71, progress);

  // "Anshu" writes itself gracefully inside the heart right as hands lock in!
  const anshuWrite = smoothstep(0.65, 0.79, progress);
  const anshuOpacity = smoothstep(0.63, 0.72, progress);

  // Scene 4 Wish: shifts hands gently upward & reveals exact 3 lines below them!
  const wishShift = smoothstep(0.77, 0.90, progress);
  const wishLine1 = smoothstep(0.80, 0.87, progress);
  const wishLine2 = smoothstep(0.85, 0.92, progress);
  const wishLine3 = smoothstep(0.90, 0.98, progress);

  // Backdrop mood weights
  const backdropBloom = smoothstep(0.02, 0.22, progress) * (1.0 - smoothstep(0.44, 0.60, progress));
  const backdropHands = smoothstep(0.42, 0.68, progress);

  return {
    bloomGrow,
    bloomOpacity: smoothstep(0.02, 0.12, progress) * bloomFadeOut,
    bloomDissolve,
    bloomQuoteOpacity,
    handsVisibility,
    handsAssemble,
    anshuWrite,
    anshuOpacity,
    wishShift,
    wishLine1,
    wishLine2,
    wishLine3,
    backdropBloom,
    backdropHands,
  };
}
