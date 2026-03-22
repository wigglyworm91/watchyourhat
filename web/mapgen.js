// Port of mapgen.py
// gen_block(seed) returns { bg, fg, en, it } — all Maps with "(x,y)" string keys → tile ID
// Tile IDs map to spritesheet (col, row) coordinates and a layer (-1=bg, 0=obstacle, 1=fg)

const TILES = {
  // Grass
  0:   { pos: [5, 4], layer: -1 },
  // Tree Trunk
  1:   { pos: [2, 1], layer:  0 },
  // Tree Foliage
  2:   { pos: [1, 0], layer:  1 },
  3:   { pos: [2, 0], layer:  1 },
  4:   { pos: [3, 0], layer:  1 },
  5:   { pos: [1, 1], layer:  1 },
  6:   { pos: [3, 1], layer:  1 },
  7:   { pos: [1, 2], layer:  1 },
  8:   { pos: [2, 2], layer:  1 },
  9:   { pos: [3, 2], layer:  1 },
  // Bush Foliage
  10:  { pos: [2, 6], layer:  1 },
  // Helicopter / Clearing
  100: { pos: [5, 1], layer: -1 },
  101: { pos: [5, 1], layer: -1 },
  // Dark-center clearing edges
  102: { pos: [4, 3], layer: -1 },
  103: { pos: [5, 3], layer: -1 },
  104: { pos: [6, 3], layer: -1 },
  105: { pos: [4, 4], layer: -1 },
  106: { pos: [6, 4], layer: -1 },
  107: { pos: [4, 5], layer: -1 },
  108: { pos: [5, 5], layer: -1 },
  109: { pos: [6, 5], layer: -1 },
  // Light-center clearing edges
  110: { pos: [4, 0], layer: -1 },
  111: { pos: [5, 0], layer: -1 },
  112: { pos: [6, 0], layer: -1 },
  113: { pos: [4, 1], layer: -1 },
  114: { pos: [6, 1], layer: -1 },
  115: { pos: [4, 2], layer: -1 },
  116: { pos: [5, 2], layer: -1 },
  117: { pos: [6, 2], layer: -1 },
  // Ruins tiles
  200: { pos: [8, 1], layer: -1 },
  201: { pos: [7, 3], layer: -1 },
  202: { pos: [8, 3], layer: -1 },
  203: { pos: [9, 3], layer: -1 },
  204: { pos: [7, 4], layer: -1 },
  205: { pos: [9, 4], layer: -1 },
  206: { pos: [7, 5], layer: -1 },
  207: { pos: [8, 5], layer: -1 },
  208: { pos: [9, 5], layer: -1 },
  210: { pos: [7, 0], layer: -1 },
  211: { pos: [8, 0], layer: -1 },
  212: { pos: [9, 0], layer: -1 },
  213: { pos: [7, 1], layer: -1 },
  214: { pos: [9, 1], layer: -1 },
  215: { pos: [7, 2], layer: -1 },
  216: { pos: [8, 2], layer: -1 },
  217: { pos: [9, 2], layer: -1 },
};

// Decorate the border cells of a dungeon room with the correct wall tile variant.
// mp is a 2D array [row][col] of tile IDs.
// c (visited Set) is passed explicitly — unlike Python, JS default args are re-evaluated each call.
function addBorders(x, y, mp, c = new Set()) {
  const key = `${y},${x}`;
  if (c.has(key)) return;
  if (mp[y][x] < 200) return;
  c.add(key);

  const i = {
    0: mp[y - 1][x - 1] >= 200,
    1: mp[y - 1][x]     >= 200,
    2: mp[y - 1][x + 1] >= 200,
    3: mp[y][x - 1]     >= 200,
    4: mp[y][x + 1]     >= 200,
    5: mp[y + 1][x - 1] >= 200,
    6: mp[y + 1][x]     >= 200,
    7: mp[y + 1][x + 1] >= 200,
  };

  const all = (...idxs) => idxs.every(k => i[k]);
  const none = (...idxs) => idxs.every(k => !i[k]);
  const allExcept = (excl) => [0,1,2,3,4,5,6,7].filter(k => k !== excl).every(k => i[k]);
  const allExceptNot = (excls) => [0,1,2,3,4,5,6,7].filter(k => !excls.includes(k)).every(k => i[k]);

  if (all(0,1,2,3,4,5,6) && !i[7])          mp[y][x] = 201;
  else if (!i[6] && i[3] && i[4])            mp[y][x] = 216;
  else if (allExcept(5) && !i[5])            mp[y][x] = 203;
  else if (allExcept(0) && !i[0])            mp[y][x] = 208;
  else if (allExcept(2) && !i[2])            mp[y][x] = 206;
  else if (!i[4] && i[1] && i[6])            mp[y][x] = 214;
  else if (!i[3] && i[1] && i[6])            mp[y][x] = 213;
  else if (!i[1] && i[3] && i[4])            mp[y][x] = 211;
  else if (none(0,1,2,3,5) && all(4,6,7))   mp[y][x] = 210;
  else if (none(0,1,2,4,7) && all(3,5,6))   mp[y][x] = 212;
  else if (none(0,3,5,6,7) && all(1,2,4))   mp[y][x] = 215;
  else if (none(2,4,5,6,7) && all(0,1,3))   mp[y][x] = 217;

  for (const [dx, dy] of [[0,1],[0,-1],[-1,0],[1,0]]) {
    addBorders(x + dx, y + dy, mp, c);
  }
}

// Recursively place a 5×5 dungeon room and its neighbors.
function spawnRoom(x, y, maxX, maxY, mp, en, it, blocked, rng, p = 1) {
  const sz = 5;
  if (x < 1 || y < 1) return;
  if (x > maxX - sz || y > maxY - sz) return;
  const key = (gy, gx) => `${gy},${gx}`;
  if (blocked.has(key(y, x))) return;

  if (p === 1) {
    const ri = randrange(rng, sz - 3) + x + 1;
    const rj = randrange(rng, sz - 3) + y + 1;
    it[`${ri},${rj}`] = 1;
  }

  for (let j = y; j < y + sz; j++) {
    for (let ii = x; ii < x + sz; ii++) {
      mp[j][ii] = 200;
      blocked.add(key(j, ii));
    }
  }

  let enCount = 0;
  while (enCount < 3) {
    const ei = randrange(rng, sz) + x;
    const ej = randrange(rng, sz) + y;
    const ek = `${ei},${ej}`;
    if (en[ek]) continue;
    enCount++;
    en[ek] = 1;
  }

  for (const [dx, dy] of [[0, -sz],[0, sz],[sz, 0],[-sz, 0]]) {
    if (random(rng) > p) continue;
    spawnRoom(x + dx, y + dy, maxX, maxY, mp, en, it, blocked, rng, p * 0.4);
  }

  if (p === 1) {
    addBorders(x + 1, y + 1, mp);
  }
}

// Generate one block of the world given a seed.
// Returns { bg, fg, en, it } — each a plain object mapping "x,y" → tile ID.
function genBlock(seed) {
  const SZ = 32; // TILES_PER_BLOCK
  const rng = mulberry32(seed);

  // Build 2D tile ID grid [row][col]
  const mp = Array.from({ length: SZ }, () => new Array(SZ).fill(0));
  const blocked = new Set();

  // Pick map type from weighted pool: 40×forest, 10×clearing, 15×dungeon
  const pool = [...Array(40).fill(0), ...Array(10).fill(1), ...Array(15).fill(2)];
  const mpType = pool[randrange(rng, pool.length)];

  const bg = {};
  const fg = {};
  const en = {};
  const it = {};

  let trDens = 0;
  let bushDens = 0;

  if (mpType === 0) {
    trDens = 15;
    bushDens = 20;

  } else if (mpType === 1) {
    // Clearing
    trDens = 12;
    bushDens = 10;
    const x = randrange(rng, SZ - 13) + 5;
    const y = randrange(rng, SZ - 13) + 5;

    mp[y][x] = 100;
    for (let j = y - 1; j < y + 3; j++) {
      for (let ii = x - 2; ii < x + 5; ii++) {
        blocked.add(`${j},${ii}`);
        mp[j][ii] = 101;
      }
    }
    for (const [j, ii] of [
      [y-2,x],[y-2,x+1],[y-2,x+2],[y+3,x],[y+3,x+1],[y+3,x+2]
    ]) {
      blocked.add(`${j},${ii}`);
      mp[j][ii] = 101;
    }
    mp[y][x] = 100;

    // Diagonal corners
    const corners = [
      [y-2, x-1, 109], [y-2, x+3, 107], [y+3, x-1, 104], [y+3, x+3, 102],
      [y-3, x-1, 110], [y-3, x+3, 112], [y+4, x-1, 115], [y+4, x+3, 117],
      [y-2, x-3, 110], [y-2, x+5, 112], [y+3, x-3, 115], [y+3, x+5, 117],
    ];
    for (const [j, ii, tid] of corners) {
      blocked.add(`${j},${ii}`);
      mp[j][ii] = tid;
    }

    // Linear edges
    const topEdge  = [[y-2,x-2],[y-3,x],[y-3,x+1],[y-3,x+2],[y-2,x+4]];
    const botEdge  = [[y+3,x-2],[y+4,x],[y+4,x+1],[y+4,x+2],[y+3,x+4]];
    const leftEdge = [[y-1,x-3],[y,x-3],[y+1,x-3],[y+2,x-3]];
    const rightEdge= [[y-1,x+5],[y,x+5],[y+1,x+5],[y+2,x+5]];

    for (const [j, ii] of topEdge)   { blocked.add(`${j},${ii}`); mp[j][ii] = 108; }
    for (const [j, ii] of leftEdge)  { blocked.add(`${j},${ii}`); mp[j][ii] = 106; }
    for (const [j, ii] of rightEdge) { blocked.add(`${j},${ii}`); mp[j][ii] = 105; }
    for (const [j, ii] of botEdge)   { blocked.add(`${j},${ii}`); mp[j][ii] = 103; }

  } else if (mpType === 2) {
    // Dungeon / ruins
    trDens = 4;
    const x = randrange(rng, SZ - 8) + 1;
    const y = randrange(rng, SZ - 8) + 1;
    spawnRoom(x, y, SZ - 1, SZ - 1, mp, en, it, blocked, rng);
  }

  // Generate trees (snap to 3-tile grid, 3×3 footprint)
  const trees = new Set();
  while (trees.size < trDens) {
    const x = randrange(rng, Math.floor((SZ - 2) / 3)) * 3 + 1;
    const y = randrange(rng, Math.floor((SZ - 2) / 3)) * 3 + 1;
    if (blocked.has(`${y},${x}`)) continue;

    trees.add(`${y},${x}`);
    let lastJ = y, lastI = x;
    for (let j = y - 1; j < y + 2; j++) {
      for (let ii = x - 1; ii < x + 2; ii++) {
        blocked.add(`${j},${ii}`);
        lastJ = j; lastI = ii;
      }
    }
    // tr = bottom-right corner (lastJ=y+1, lastI=x+1) — matches Python's loop final values
    const trX = lastI;
    const trY = lastJ;

    mp[trY][trX] = 1;
    fg[`${trX},${trY}`]     = 1;
    fg[`${trX-1},${trY-1}`] = 2;
    fg[`${trX},${trY-1}`]   = 3;
    fg[`${trX+1},${trY-1}`] = 4;
    fg[`${trX-1},${trY}`]   = 5;
    fg[`${trX+1},${trY}`]   = 6;
    fg[`${trX-1},${trY+1}`] = 7;
    fg[`${trX},${trY+1}`]   = 8;
    fg[`${trX+1},${trY+1}`] = 9;

    if (random(rng) < 0.15) {
      en[`${x},${y}`] = 2;
    }
  }

  // Generate bushes
  let bushCount = 0;
  while (bushCount < bushDens) {
    const x = randrange(rng, SZ);
    const y = randrange(rng, SZ);
    if (blocked.has(`${y},${x}`)) continue;
    bushCount++;
    mp[y][x] = 10;
    blocked.add(`${y},${x}`);
  }

  // Build bg from mp grid
  for (let j = 0; j < SZ; j++) {
    for (let ii = 0; ii < SZ; ii++) {
      bg[`${ii},${j}`] = mp[j][ii];
    }
  }

  // Fill remaining enemies to minimum count of 5
  while (Object.keys(en).length < 5) {
    const x = randrange(rng, SZ - 3) + 1;
    const y = randrange(rng, SZ - 3) + 1;
    if (en[`${x},${y}`] || blocked.has(`${y},${x}`)) continue;
    en[`${x},${y}`] = 1;
  }

  return { bg, fg, en, it };
}
