// JUNGLE GAMES - THE ELEMENT TRIANGLE (Notion 2026-12-25). Every balance number for elements lives here, nowhere else.
//   water beats fire · fire beats grass · grass beats water · air is neutral (nothing resists it, nothing fears it).
// Each player brings ONE element, and every attack that carries it (click, Q, F, burn) uses these multipliers.
// Weapons, tools and Kaizen carry no element: always neutral.
'use strict';
window.ELEMENTS = {
  BEATS: { water: 'fire', fire: 'grass', grass: 'water' },
  STRONG: 1.3,        // my element beats yours
  WEAK: 0.8,          // yours beats mine
  NEUTRAL: 1,         // same element, air, or no element at all
  // 1 = strong, -1 = weak, 0 = neutral
  match(attack, target){ return this.BEATS[attack] === target ? 1 : this.BEATS[target] === attack ? -1 : 0; },
  multiplier(attack, target){ const m = this.match(attack, target); return m > 0 ? this.STRONG : m < 0 ? this.WEAK : this.NEUTRAL; },
};
