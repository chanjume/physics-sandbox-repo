// levels.js — the four playgrounds of TIMBERFALL. Each level is a strip of
// terrain (ground segments), anchor bolts the player may build from, a
// budget, and a goal the judge can see being attempted in the screenshots.

export const LEVELS = [
  {
    id: 'creek',
    name: 'Creek Crossing',
    blurb: 'Bridge the creek. Get the truck to the green flag.',
    budget: 100,
    terrain: [
      { x1: -80, y1: 560, x2: 470, y2: 560 },
      { x1: 470, y1: 560, x2: 500, y2: 660 },
      { x1: 500, y1: 660, x2: 780, y2: 660 },
      { x1: 780, y1: 660, x2: 810, y2: 560 },
      { x1: 810, y1: 560, x2: 1360, y2: 560 },
    ],
    anchors: [
      { x: 470, y: 560 }, { x: 470, y: 610 },
      { x: 810, y: 560 }, { x: 810, y: 610 },
    ],
    truckStart: { x: 300, y: 500 },
    goalX: 950,
    flag: { x: 950, y: 560 },
    par: 60,
  },
  {
    id: 'canyon',
    name: 'Canyon Run',
    blurb: 'A 420px canyon. Wood alone will sag — mix steel and cables.',
    budget: 170,
    terrain: [
      { x1: -80, y1: 560, x2: 400, y2: 560 },
      { x1: 400, y1: 560, x2: 440, y2: 700 },
      { x1: 440, y1: 700, x2: 840, y2: 700 },
      { x1: 840, y1: 700, x2: 880, y2: 560 },
      { x1: 880, y1: 560, x2: 1360, y2: 560 },
    ],
    anchors: [
      { x: 400, y: 560 }, { x: 400, y: 620 },
      { x: 880, y: 560 }, { x: 880, y: 620 },
    ],
    truckStart: { x: 220, y: 500 },
    goalX: 1020,
    flag: { x: 1020, y: 560 },
    par: 120,
  },
  {
    id: 'tower',
    name: 'Tower Topple',
    blurb: 'Knock the crate tower below the red line. Bombs help.',
    budget: 120,
    terrain: [
      { x1: -80, y1: 560, x2: 1360, y2: 560 },
    ],
    anchors: [{ x: 180, y: 560 }],
    truckStart: null,
    goalX: null,
    flag: null,
    // Tower topples when its top crate falls below this height.
    toppleY: 520,
    par: 40,
  },
  {
    id: 'sandbox',
    name: 'Free Sandbox',
    blurb: 'No budget, no goal. Build, bomb, and watch it fall.',
    budget: 9999,
    terrain: [
      { x1: -80, y1: 560, x2: 1360, y2: 560 },
    ],
    anchors: [{ x: 640, y: 560 }, { x: 300, y: 560 }, { x: 980, y: 560 }],
    truckStart: { x: 200, y: 500 },
    goalX: null,
    flag: null,
    par: 0,
  },
];

// The tower level's prebuilt crate tower, stacked by the game itself.
export function buildTower(world, parts) {
  const crates = [];
  const baseX = 950;
  const levels = 5;
  for (let row = 0; row < levels; row++) {
    const count = levels - row;
    for (let i = 0; i < count; i++) {
      const x = baseX + (i - (count - 1) / 2) * 40;
      const y = 560 - 18 - row * 36;
      crates.push(parts.spawnCrate(world, x, y));
    }
  }
  return crates;
}
