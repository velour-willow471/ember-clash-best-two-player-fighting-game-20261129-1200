// The two fighters of Ember Clash. Both are original: a forge-brawler who
// throws his own fire, and a wind-dancer who crosses the arena in a blink.
// Each entry carries the look (silhouette + palette) and the feel (speed,
// weight, special) of its fighter, so the match-up reads at a glance.
export const FIGHTERS = [
  {
    id: 'bram',
    name: 'BRAM',
    title: 'the Forge-Brawler',
    tagline: 'Slow feet, heavy hands, and a fireball he forged himself.',
    walkSpeed: 2.9,
    jumpSpeed: 12.6,
    weight: 1.15,
    special: 'bolt', // Cinder Bolt: a travelling fireball.
    specialName: 'Cinder Bolt',
    colors: {
      skin: '#e8a06a',
      main: '#c33d1e',   // ember-red tunic
      dark: '#7a2410',   // shaded cloth
      accent: '#ffb347', // molten trim
      hair: '#2e1a12',
      boots: '#4a2c1a',
    },
    // Silhouette knobs the renderer reads: bulk, helm horns, shoulder pads.
    build: { bulk: 1.25, horns: true, scarf: false, braid: false, pads: true },
  },
  {
    id: 'wren',
    name: 'WREN',
    title: 'the Gale-Dancer',
    tagline: 'She never walks where she can glide, and never warns twice.',
    walkSpeed: 3.7,
    jumpSpeed: 13.6,
    weight: 0.9,
    special: 'rush', // Gale Rush: a dashing slash across the arena.
    specialName: 'Gale Rush',
    colors: {
      skin: '#f2c9a0',
      main: '#0f7d7a',   // deep teal wrap
      dark: '#0a4f4d',
      accent: '#7fe8d8', // pale gale trim
      hair: '#123a4d',
      boots: '#17384a',
    },
    build: { bulk: 0.85, horns: false, scarf: true, braid: true, pads: false },
  },
];

/** The fighter definition for player index 0 (Bram) or 1 (Wren). */
export function fighterDef(index) {
  return FIGHTERS[index % FIGHTERS.length];
}
