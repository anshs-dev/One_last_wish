/**
 * Extensible Chapter Registry
 * Phase 1 defines timeline ranges [0..1] for Scenes 1–4.
 * Phase 2 (semester-by-semester college memories) can append new chapters here
 * and extend totalScrollHeight without modifying existing Phase 1 scenes.
 */

export const CHAPTERS = [
  {
    id: 'invitation',
    phase: 1,
    label: 'The Invitation',
    range: [0.0, 0.08],
    scrollAnchor: 0.0,
  },
  {
    id: 'bloom',
    phase: 1,
    label: 'A World Blooming for Her',
    range: [0.04, 0.44],
    scrollAnchor: 0.24,
  },
  {
    id: 'heart-hands',
    phase: 1,
    label: 'Heart Hands',
    range: [0.38, 0.84],
    scrollAnchor: 0.72,
  },
  {
    id: 'new-year-wish',
    phase: 1,
    label: 'The New Year Wish',
    range: [0.78, 1.0],
    scrollAnchor: 0.96,
  },
];

export function getActiveChapter(progress) {
  for (let i = CHAPTERS.length - 1; i >= 0; i--) {
    if (progress >= CHAPTERS[i].range[0]) return CHAPTERS[i];
  }
  return CHAPTERS[0];
}
