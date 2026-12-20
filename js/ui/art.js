// Hi-bit pixel art, drawn procedurally on small canvases and scaled up with
// crisp pixels. No external images, no build step. Object-only art direction:
// no people, animals, plants or other living creatures anywhere.

const W = 160;
const H = 96;

function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function pixelCircle(ctx, cx, cy, r, color) {
  ctx.fillStyle = color;
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      if (x * x + y * y <= r * r + r * 0.6) ctx.fillRect(cx + x, cy + y, 1, 1);
    }
  }
}

function ring(ctx, cx, cy, r, color) {
  ctx.fillStyle = color;
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      const d = x * x + y * y;
      if (d <= r * r + r * 0.6 && d > (r - 1.6) * (r - 1.6)) ctx.fillRect(cx + x, cy + y, 1, 1);
    }
  }
}

const STARS = [
  [12, 8, '#f4e9c8'], [28, 14, '#9fb2e8'], [44, 6, '#f4e9c8'], [58, 18, '#cfd8f5'],
  [72, 9, '#f4e9c8'], [86, 15, '#9fb2e8'], [100, 6, '#f4e9c8'], [114, 12, '#cfd8f5'],
  [148, 8, '#f4e9c8'], [154, 24, '#9fb2e8'], [8, 26, '#cfd8f5'], [64, 30, '#8a98c9'],
  [120, 28, '#f4e9c8'], [36, 30, '#8a98c9'],
];

function drawBackdrop(ctx, accent) {
  // sky bands (dither edges keep it feeling like pixel art)
  rect(ctx, 0, 0, W, 18, '#111831');
  rect(ctx, 0, 18, W, 16, '#172144');
  rect(ctx, 0, 34, W, 16, '#1f2c56');
  rect(ctx, 0, 50, W, 14, '#293a6b');
  rect(ctx, 0, 64, W, 14, '#36477c');
  // dithered seam between bands
  ctx.fillStyle = '#1a254c';
  for (let x = 0; x < W; x += 2) ctx.fillRect(x, 18, 1, 1);
  ctx.fillStyle = '#26365f';
  for (let x = 1; x < W; x += 2) ctx.fillRect(x, 50, 1, 1);

  // stars
  for (const [x, y, c] of STARS) {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, 1, 1);
    if ((x + y) % 5 === 0) {
      ctx.fillStyle = '#5c6ca0';
      ctx.fillRect(x - 1, y, 1, 1);
      ctx.fillRect(x + 1, y, 1, 1);
      ctx.fillRect(x, y - 1, 1, 1);
      ctx.fillRect(x, y + 1, 1, 1);
    }
  }

  // moon
  pixelCircle(ctx, 138, 18, 8, '#ffe6a8');
  pixelCircle(ctx, 141, 16, 6, '#141b36'); // crescent bite
  pixelCircle(ctx, 131, 22, 1, '#e8c98a');

  // distant skyline
  rect(ctx, 0, 66, W, 16, '#131b36');
  const skyline = [
    [4, 58, 14, 22], [20, 64, 10, 16], [34, 54, 16, 26], [54, 62, 12, 18],
    [70, 50, 12, 30], [86, 60, 18, 20], [106, 56, 12, 24], [122, 64, 16, 16], [142, 58, 14, 22],
  ];
  for (const [x, y, w, h] of skyline) {
    rect(ctx, x, y, w, h, '#1b2548');
    // a few lit windows
    ctx.fillStyle = '#e8b25f';
    ctx.fillRect(x + 3, y + 4, 2, 2);
    ctx.fillRect(x + w - 6, y + 9, 2, 2);
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(x + 5, y + 12, 2, 2);
    ctx.globalAlpha = 1;
  }

  // ground: sidewalk + road
  rect(ctx, 0, 80, W, 5, '#3a466e');
  rect(ctx, 0, 80, W, 1, '#5a6896');
  rect(ctx, 0, 85, W, 11, '#12182d');
  for (let x = 6; x < W; x += 16) rect(ctx, x, 90, 8, 1, '#3a466e');
  // pavement joints
  for (let x = 10; x < W; x += 22) rect(ctx, x, 81, 1, 4, '#2c375a');
}

function warmGlow(ctx, x, y, w, h, color, alpha = 0.25) {
  ctx.globalAlpha = alpha;
  rect(ctx, x, y, w, h, color);
  ctx.globalAlpha = 1;
}

function drawWheel(ctx, cx, cy, r = 7) {
  pixelCircle(ctx, cx, cy, r, '#0d1222');
  pixelCircle(ctx, cx, cy, r - 2, '#1c243c');
  pixelCircle(ctx, cx, cy, 3, '#9aa6c9');
  rect(ctx, cx, cy - 1, 1, 3, '#2a3352');
  rect(ctx, cx - 1, cy, 3, 1, '#2a3352');
}

function drawStringLights(ctx, x1, y, x2, colors) {
  // wire
  for (let x = x1; x <= x2; x++) {
    const sag = Math.round(Math.sin(((x - x1) / (x2 - x1)) * Math.PI) * 3);
    rect(ctx, x, y + sag, 1, 1, '#0d1222');
  }
  let i = 0;
  for (let x = x1 + 6; x <= x2 - 4; x += 13) {
    const sag = Math.round(Math.sin(((x - x1) / (x2 - x1)) * Math.PI) * 3);
    const c = colors[i % colors.length];
    rect(ctx, x, y + sag + 1, 2, 3, c);
    rect(ctx, x, y + sag, 2, 1, '#0d1222');
    warmGlow(ctx, x - 1, y + sag + 1, 4, 5, c, 0.18);
    i++;
  }
}

// ---------------------------------------------------------------------------
// FOOD TRUCK — "Lunch Rush"
// ---------------------------------------------------------------------------
function drawTruck(ctx, level) {
  const accent = '#ffb347';
  const accentDark = '#b4671d';
  drawBackdrop(ctx, accent);

  // street lamp on the right
  rect(ctx, 149, 38, 2, 43, '#3d4a73');
  rect(ctx, 145, 36, 9, 3, '#4d5b8a');
  rect(ctx, 146, 39, 7, 2, '#ffe2a0');
  warmGlow(ctx, 141, 39, 17, 10, '#ffd98a', 0.18);

  // shadow under truck
  ctx.globalAlpha = 0.35;
  rect(ctx, 26, 78, 120, 4, '#070b18');
  ctx.globalAlpha = 1;

  // extra grill cart at level >= 2 (left side)
  if (level >= 2) {
    rect(ctx, 12, 60, 18, 18, '#2a3352');
    rect(ctx, 12, 58, 18, 3, '#4d5b8a');
    rect(ctx, 14, 66, 14, 2, '#0d1222');
    for (let i = 0; i < 4; i++) rect(ctx, 15 + i * 4, 68, 2, 1, '#ff7a3c');
    pixelCircle(ctx, 16, 79, 3, '#0d1222');
    pixelCircle(ctx, 26, 79, 3, '#0d1222');
    // steam puffs (inanimate vapour)
    rect(ctx, 17, 54, 3, 2, '#cfd8f5');
    rect(ctx, 20, 50, 3, 3, '#aab6dd');
    rect(ctx, 16, 46, 2, 2, '#8a98c9');
  }

  // cab
  rect(ctx, 106, 51, 30, 21, '#e2d3b8');
  rect(ctx, 109, 45, 21, 6, '#f2e6cf');
  rect(ctx, 106, 45, 3, 6, '#cdbfa6');
  rect(ctx, 112, 52, 17, 9, '#9fd0e6'); // windshield
  rect(ctx, 114, 53, 5, 1, '#d7f0fa');
  rect(ctx, 122, 54, 1, 5, '#d7f0fa');
  rect(ctx, 108, 64, 2, 5, '#b8a88c'); // door seam
  rect(ctx, 130, 66, 5, 2, '#7b87ab'); // bumper
  rect(ctx, 132, 60, 2, 2, '#ffd166'); // headlight
  rect(ctx, 104, 69, 34, 3, '#a99a80'); // lower trim

  // cargo box
  rect(ctx, 30, 42, 78, 30, '#f2e6cf');
  rect(ctx, 30, 68, 78, 4, '#cdbfa6');
  rect(ctx, 30, 42, 78, 1, '#fff7e6');
  rect(ctx, 30, 46, 2, 26, '#d9cbb1');
  // accent stripe
  rect(ctx, 30, 64, 78, 4, accent);
  rect(ctx, 30, 67, 78, 1, accentDark);

  // serving window
  rect(ctx, 39, 48, 54, 14, '#151c32');
  rect(ctx, 40, 49, 52, 2, '#4a3a2e');
  rect(ctx, 42, 51, 12, 2, '#ffcf7a'); // hanging warm lamps
  rect(ctx, 58, 51, 12, 2, '#ffcf7a');
  rect(ctx, 74, 51, 12, 2, '#ffcf7a');
  warmGlow(ctx, 42, 53, 48, 6, '#ffb968', 0.12);
  // counter shelf + items (cups, bottles, a box — objects only)
  rect(ctx, 39, 60, 54, 2, '#b8a98c');
  rect(ctx, 44, 55, 4, 5, '#ff8b6b');
  rect(ctx, 50, 56, 3, 4, '#7fe0c3');
  rect(ctx, 55, 54, 2, 6, '#cfd8f5');
  rect(ctx, 60, 55, 5, 5, '#ffd166');
  rect(ctx, 69, 54, 3, 6, '#9fb2e8');
  rect(ctx, 76, 55, 5, 5, '#f2e6cf');
  rect(ctx, 84, 53, 6, 7, '#3d4a73');
  rect(ctx, 85, 54, 4, 1, '#ffd166');
  rect(ctx, 85, 56, 4, 1, '#7fe0c3');
  rect(ctx, 85, 58, 3, 1, '#ff8b6b');

  // wheels
  drawWheel(ctx, 46, 75);
  drawWheel(ctx, 118, 75);

  // level 1: awning + roof sign
  if (level >= 1) {
    for (let i = 0; i < 15; i++) {
      rect(ctx, 38 + i * 4, 42, 4, 5, i % 2 === 0 ? accent : '#f7efe0');
    }
    for (let i = 0; i < 15; i++) {
      rect(ctx, 38 + i * 4, 47, 4, 1, i % 2 === 0 ? accentDark : '#d9cbb1');
    }
    // roof sign
    rect(ctx, 48, 29, 46, 12, '#101729');
    rect(ctx, 48, 29, 46, 1, accent);
    rect(ctx, 48, 40, 46, 1, accentDark);
    rect(ctx, 49, 29, 1, 12, accentDark);
    rect(ctx, 92, 29, 1, 12, accentDark);
    // sign "text" as pixel strokes
    rect(ctx, 54, 33, 10, 3, '#ffd166');
    rect(ctx, 67, 33, 4, 3, '#ffd166');
    rect(ctx, 74, 33, 13, 3, '#ffd166');
    rect(ctx, 52, 37, 6, 1, accent);
    rect(ctx, 60, 37, 14, 1, '#9fb2e8');
    rect(ctx, 76, 37, 8, 1, '#9fb2e8');
    rect(ctx, 86, 37, 3, 1, accent);
  }

  // level 2: string lights across the scene
  if (level >= 2) {
    drawStringLights(ctx, 6, 22, 154, ['#ffd166', '#ff8b6b', '#7fe0c3', '#9fb2e8', accent]);
  }

  // level 3: corner spot — A-frame board + crates + bollards
  if (level >= 3) {
    rect(ctx, 132, 68, 14, 12, '#101729');
    rect(ctx, 132, 68, 14, 1, accent);
    rect(ctx, 134, 71, 10, 1, '#ffd166');
    rect(ctx, 134, 73, 8, 1, '#9fb2e8');
    rect(ctx, 134, 75, 10, 1, '#7fe0c3');
    rect(ctx, 133, 80, 2, 2, '#3d4a73');
    rect(ctx, 144, 80, 2, 2, '#3d4a73');
    // crates (no plants)
    rect(ctx, 6, 70, 9, 10, '#6d4a2f');
    rect(ctx, 6, 70, 9, 1, '#9a6c44');
    rect(ctx, 7, 74, 7, 1, '#4f3420');
    rect(ctx, 16, 72, 8, 8, '#5c3f29');
    rect(ctx, 16, 72, 8, 1, '#9a6c44');
    // bollards
    rect(ctx, 150, 71, 3, 10, '#3d4a73');
    rect(ctx, 150, 73, 3, 1, '#ffd166');
  }
}

// ---------------------------------------------------------------------------
// BOOKSHOP — "Shelf Space"
// ---------------------------------------------------------------------------
function drawBookSpine(ctx, x, y, h, color) {
  rect(ctx, x, y, 2, h, color);
  rect(ctx, x, y + 1, 2, 1, '#fff3d6');
}

function drawBookshop(ctx, level) {
  const accent = '#6fb1ff';
  const wall = '#7b4b52';
  const wallDark = '#5c3740';
  const wallLight = '#945a62';
  drawBackdrop(ctx, accent);

  // shadow/base
  ctx.globalAlpha = 0.35;
  rect(ctx, 20, 78, 122, 4, '#070b18');
  ctx.globalAlpha = 1;

  // second floor at level >= 3
  if (level >= 3) {
    rect(ctx, 26, 14, 110, 22, wall);
    rect(ctx, 26, 14, 110, 2, wallLight);
    rect(ctx, 24, 12, 114, 3, '#d9c9a8');
    rect(ctx, 24, 15, 114, 1, '#a99a80');
    // cornice teeth
    for (let x = 28; x < 134; x += 8) rect(ctx, x, 16, 3, 2, '#d9c9a8');
    // upper windows
    for (const wx of [40, 74, 106]) {
      rect(ctx, wx, 21, 16, 11, '#d9c9a8');
      rect(ctx, wx + 2, 23, 12, 7, '#ffd98a');
      rect(ctx, wx + 2, 23, 12, 1, '#ffeec2');
      rect(ctx, wx + 7, 23, 1, 7, '#a99a80');
      // little book display silhouettes
      drawBookSpine(ctx, wx + 4, 27, 3, '#7b4b52');
      drawBookSpine(ctx, wx + 9, 26, 4, '#2e5b8a');
      warmGlow(ctx, wx - 2, 22, 20, 12, '#ffd98a', 0.12);
    }
    // ledge
    rect(ctx, 26, 34, 110, 2, '#a99a80');
  }

  // main building
  rect(ctx, 28, 36, 108, 44, wall);
  rect(ctx, 28, 36, 108, 2, wallLight);
  rect(ctx, 28, 72, 108, 8, wallDark);
  // brick texture
  for (let y = 40; y < 72; y += 6) {
    for (let x = 32 + ((y / 6) % 2) * 6; x < 132; x += 14) rect(ctx, x, y, 6, 1, '#6d424a');
  }
  // roof cornice
  rect(ctx, 24, 33, 116, 4, '#d9c9a8');
  rect(ctx, 24, 37, 116, 1, '#a99a80');

  // sign band
  rect(ctx, 40, 39, 84, 10, '#101729');
  rect(ctx, 40, 39, 84, 1, accent);
  rect(ctx, 40, 48, 84, 1, '#25406b');
  rect(ctx, 42, 39, 1, 10, accent);
  rect(ctx, 121, 39, 1, 10, accent);
  // sign text strokes
  rect(ctx, 48, 42, 16, 3, '#f2e6cf');
  rect(ctx, 68, 42, 5, 3, accent);
  rect(ctx, 77, 42, 12, 3, '#f2e6cf');
  rect(ctx, 93, 42, 9, 3, accent);
  rect(ctx, 106, 42, 8, 3, '#f2e6cf');

  // display window
  rect(ctx, 38, 52, 50, 22, '#d9c9a8');
  rect(ctx, 40, 54, 46, 18, '#ffd98a');
  rect(ctx, 40, 54, 46, 2, '#fff0c8');
  // shelf lines
  rect(ctx, 40, 62, 46, 1, '#b9823e');
  rect(ctx, 40, 69, 46, 1, '#b9823e');
  if (level >= 2) {
    // left part: shelves with books; right part: reading nook (armchair + lamp)
    const books = ['#6fb1ff', '#ff8b6b', '#ffd166', '#7fe0c3', '#c78bff', '#f2e6cf', '#9fb2e8'];
    let i = 0;
    for (const x of [42, 46, 50, 54, 58]) {
      drawBookSpine(ctx, x, 57 + (i % 2), 4 + (i % 3), books[i % books.length]);
      drawBookSpine(ctx, x, 64 + (i % 2), 4 + ((i + 1) % 3), books[(i + 3) % books.length]);
      i++;
    }
    // armchair silhouette (object)
    rect(ctx, 64, 65, 12, 7, '#8a4b52');
    rect(ctx, 63, 60, 3, 12, '#6d3a42');
    rect(ctx, 74, 60, 3, 12, '#6d3a42');
    rect(ctx, 66, 63, 8, 4, '#a35c64');
    rect(ctx, 65, 70, 2, 2, '#4f3420');
    rect(ctx, 73, 70, 2, 2, '#4f3420');
    // floor lamp
    rect(ctx, 82, 62, 1, 10, '#a99a80');
    rect(ctx, 79, 58, 7, 4, '#fff3c4');
    rect(ctx, 81, 62, 3, 1, '#fff3c4');
    warmGlow(ctx, 77, 56, 12, 10, '#fff3c4', 0.28);
  } else {
    const books = ['#6fb1ff', '#ff8b6b', '#ffd166', '#7fe0c3', '#c78bff', '#f2e6cf', '#9fb2e8', '#ffd166', '#ff8b6b'];
    let i = 0;
    for (let x = 42; x <= 82; x += 4) {
      drawBookSpine(ctx, x, 56 + (i % 2), 5 + (i % 3), books[i % books.length]);
      drawBookSpine(ctx, x, 63 + ((i + 1) % 2), 4 + ((i + 2) % 3), books[(i + 4) % books.length]);
      i++;
    }
  }
  warmGlow(ctx, 34, 50, 58, 26, '#ffd98a', 0.16);

  // door
  rect(ctx, 98, 50, 22, 30, '#d9c9a8');
  rect(ctx, 101, 53, 16, 12, '#2e4370');
  rect(ctx, 102, 54, 14, 2, '#6fa0d6');
  rect(ctx, 101, 67, 16, 9, '#ffcf7a');
  rect(ctx, 101, 73, 16, 2, '#b9823e');
  rect(ctx, 114, 68, 2, 3, '#ffd166');
  rect(ctx, 96, 80, 26, 2, '#5a6896');

  // level 1: awning + hanging sign
  if (level >= 1) {
    for (let i = 0; i < 14; i++) {
      rect(ctx, 34 + i * 4, 48, 4, 4, i % 2 === 0 ? accent : '#f7efe0');
      if (i % 2 === 1) rect(ctx, 34 + i * 4, 52, 4, 1, '#d9cbb1');
    }
    // window display stack (books on a little stand)
    rect(ctx, 60, 58, 12, 2, '#8a4b52');
    rect(ctx, 62, 55, 8, 3, '#2e5b8a');
    rect(ctx, 63, 54, 6, 1, '#f2e6cf');
    // hanging OPEN sign
    rect(ctx, 85, 51, 8, 2, '#101729');
    rect(ctx, 85, 53, 8, 5, '#101729');
    rect(ctx, 86, 54, 6, 1, '#ffd166');
    rect(ctx, 86, 56, 4, 1, '#ffd166');
    warmGlow(ctx, 83, 51, 12, 10, '#ffd166', 0.2);
  }

  // level 3: extra touches on ground floor
  if (level >= 3) {
    // lantern-style wall lamp on the right
    rect(ctx, 124, 54, 2, 5, '#3d4a73');
    rect(ctx, 122, 59, 6, 6, '#ffd98a');
    warmGlow(ctx, 118, 56, 14, 13, '#ffd98a', 0.2);
  }
}

// ---------------------------------------------------------------------------
// LAUNDROMAT — "Spin Cycle"
// ---------------------------------------------------------------------------
function drawWasher(ctx, x, y, w, h, accent) {
  rect(ctx, x, y, w, h, '#d7dcef');
  rect(ctx, x, y, w, 1, '#ffffff');
  rect(ctx, x, y + h - 1, w, 1, '#8a94b3');
  // control panel
  rect(ctx, x + 1, y + 1, w - 2, 3, '#aab6dd');
  rect(ctx, x + 2, y + 2, 2, 1, accent);
  rect(ctx, x + w - 4, y + 2, 2, 1, '#3d4a73');
  // door
  const cx = x + Math.floor(w / 2);
  const cy = y + Math.floor(h / 2) + 2;
  const r = Math.min(5, Math.floor((w - 4) / 2));
  ring(ctx, cx, cy, r, '#8a94b3');
  pixelCircle(ctx, cx, cy, r - 1, '#3f8fbf');
  pixelCircle(ctx, cx, cy, r - 2, '#63c7e8');
  rect(ctx, cx - r + 1, cy - r + 1, 2, 1, '#c9f3ff');
  rect(ctx, cx - r + 1, cy - r + 2, 1, 2, '#c9f3ff');
}

function drawLaundromat(ctx, level) {
  const accent = '#63e0c2';
  const wall = '#27656a';
  const wallDark = '#1b464b';
  const wallLight = '#3a7f83';
  drawBackdrop(ctx, accent);

  // shadow
  ctx.globalAlpha = 0.35;
  rect(ctx, 18, 78, 126, 4, '#070b18');
  ctx.globalAlpha = 1;

  // main building (wider at level >= 3 for drop-off counter)
  const bx = 22;
  const bw = level >= 3 ? 122 : 108;
  rect(ctx, bx, 36, bw, 44, wall);
  rect(ctx, bx, 36, bw, 2, wallLight);
  rect(ctx, bx, 72, bw, 8, wallDark);
  // tile seams
  for (let y = 44; y < 72; y += 8) rect(ctx, bx + 2, y, bw - 4, 1, '#21575c');
  for (let x = bx + 10; x < bx + bw; x += 16) rect(ctx, x, 38, 1, 34, '#21575c');
  // cornice
  rect(ctx, bx - 4, 33, bw + 8, 4, '#d9c9a8');
  rect(ctx, bx - 4, 37, bw + 8, 1, '#a99a80');

  // sign band
  rect(ctx, 38, 40, 76, 10, '#101729');
  rect(ctx, 38, 40, 76, 1, accent);
  rect(ctx, 38, 49, 76, 1, '#1f5f62');
  rect(ctx, 40, 40, 1, 10, accent);
  rect(ctx, 111, 40, 1, 10, accent);
  rect(ctx, 46, 43, 18, 3, '#f2e6cf');
  rect(ctx, 68, 43, 5, 3, accent);
  rect(ctx, 77, 43, 14, 3, '#f2e6cf');
  rect(ctx, 95, 43, 10, 3, accent);

  // front window with washers
  rect(ctx, 32, 54, 60, 22, '#d9c9a8');
  rect(ctx, 34, 56, 56, 18, '#22325a');
  rect(ctx, 34, 56, 56, 1, '#3f5a8a');
  if (level >= 2) {
    drawWasher(ctx, 36, 58, 12, 14, accent);
    drawWasher(ctx, 49, 58, 12, 14, accent);
    drawWasher(ctx, 62, 58, 12, 14, accent);
    drawWasher(ctx, 75, 58, 12, 14, accent);
  } else {
    drawWasher(ctx, 37, 58, 15, 14, accent);
    drawWasher(ctx, 55, 58, 15, 14, accent);
    drawWasher(ctx, 73, 58, 15, 14, accent);
  }
  warmGlow(ctx, 30, 52, 64, 26, '#63c7e8', 0.12);
  rect(ctx, 34, 72, 56, 2, '#a99a80');

  // door
  rect(ctx, 98, 52, 20, 28, '#d9c9a8');
  rect(ctx, 101, 55, 14, 13, '#3f5a8a');
  rect(ctx, 102, 56, 12, 2, '#63c7e8');
  rect(ctx, 101, 68, 14, 8, '#ffcf7a');
  rect(ctx, 114, 68, 2, 3, '#ffd166');
  rect(ctx, 96, 80, 24, 2, '#5a6896');

  // level 1: coin changer + bulb lights on the sign
  if (level >= 1) {
    rect(ctx, 92, 56, 6, 18, '#d7dcef');
    rect(ctx, 92, 56, 6, 1, '#ffffff');
    rect(ctx, 93, 58, 4, 2, '#3d4a73');
    rect(ctx, 95, 61, 2, 1, accent);
    rect(ctx, 93, 66, 4, 3, '#0d1222');
    rect(ctx, 94, 67, 2, 1, '#ffd166');
    for (let x = 42; x <= 110; x += 8) rect(ctx, x, 39, 1, 1, '#ffd166');
  }

  // level 3: awning + drop-off counter on the right
  if (level >= 3) {
    for (let i = 0; i < 15; i++) {
      rect(ctx, 30 + i * 4, 50, 4, 3, i % 2 === 0 ? accent : '#f7efe0');
      rect(ctx, 30 + i * 4, 53, 4, 1, i % 2 === 0 ? '#2f9e8b' : '#d9cbb1');
    }
    // service hatch extension
    rect(ctx, 122, 54, 20, 26, wallDark);
    rect(ctx, 122, 54, 20, 1, wallLight);
    rect(ctx, 124, 57, 16, 11, '#d9c9a8');
    rect(ctx, 126, 59, 12, 7, '#ffd98a');
    // folded stack + basket under the hatch
    rect(ctx, 127, 60, 9, 2, '#ff8b6b');
    rect(ctx, 128, 62, 8, 2, '#6fb1ff');
    rect(ctx, 127, 64, 10, 1, '#f7efe0');
    rect(ctx, 125, 70, 14, 2, '#a99a80'); // counter shelf
    rect(ctx, 126, 74, 12, 6, '#3d4a73');
    rect(ctx, 126, 78, 12, 2, '#4d5b8a');
    warmGlow(ctx, 122, 56, 20, 14, '#ffd98a', 0.2);
  }
}

// ---------------------------------------------------------------------------
// HERO street (240x100)
// ---------------------------------------------------------------------------
function drawHero(ctx) {
  const w = 240;
  const h = 100;
  // sky
  const bands = ['#0f1730', '#162044', '#1e2c57', '#283a6b', '#34477c', '#41558c'];
  for (let i = 0; i < bands.length; i++) rect(ctx, 0, i * 12, w, 12, bands[i]);
  for (let i = 0; i < 46; i++) {
    const x = (i * 53 + 17) % w;
    const y = (i * 29 + 7) % 56;
    ctx.fillStyle = i % 4 === 0 ? '#f4e9c8' : i % 3 === 0 ? '#9fb2e8' : '#6b7bb0';
    ctx.fillRect(x, y, 1, 1);
  }
  pixelCircle(ctx, 204, 20, 9, '#ffe6a8');
  pixelCircle(ctx, 208, 17, 7, '#162044');
  // distant skyline
  rect(ctx, 0, 70, w, 14, '#121a34');
  const sky = [[2, 58, 18, 26], [24, 64, 12, 20], [40, 54, 14, 30], [178, 58, 12, 26], [210, 62, 16, 22], [228, 56, 10, 28]];
  for (const [x, y, ww, hh] of sky) {
    rect(ctx, x, y, ww, hh, '#1a2447');
    rect(ctx, x + 3, y + 4, 2, 2, '#e8b25f');
    rect(ctx, x + ww - 6, y + 10, 2, 2, '#e8b25f');
  }
  // sidewalk + road
  rect(ctx, 0, 84, w, 5, '#3a466e');
  rect(ctx, 0, 84, w, 1, '#5a6896');
  rect(ctx, 0, 89, w, 11, '#12182d');
  for (let x = 8; x < w; x += 22) rect(ctx, x, 94, 10, 1, '#3a466e');

  // --- bookshop (left) ---
  rect(ctx, 18, 44, 56, 40, '#7b4b52');
  rect(ctx, 18, 44, 56, 2, '#945a62');
  rect(ctx, 15, 41, 62, 3, '#d9c9a8');
  rect(ctx, 26, 47, 40, 7, '#101729');
  rect(ctx, 26, 47, 40, 1, '#6fb1ff');
  rect(ctx, 30, 49, 9, 2, '#f2e6cf');
  rect(ctx, 42, 49, 5, 2, '#6fb1ff');
  rect(ctx, 50, 49, 10, 2, '#f2e6cf');
  // awning
  for (let i = 0; i < 11; i++) rect(ctx, 22 + i * 4, 56, 4, 3, i % 2 === 0 ? '#6fb1ff' : '#f7efe0');
  // window + door
  rect(ctx, 24, 61, 26, 17, '#d9c9a8');
  rect(ctx, 26, 63, 22, 13, '#ffd98a');
  rect(ctx, 26, 69, 22, 1, '#b9823e');
  const bc = ['#6fb1ff', '#ff8b6b', '#ffd166', '#7fe0c3', '#c78bff'];
  for (let i = 0; i < 5; i++) {
    rect(ctx, 28 + i * 4, 65 + (i % 2), 2, 4, bc[i]);
    rect(ctx, 28 + i * 4, 71 + ((i + 1) % 2), 2, 4, bc[(i + 2) % 5]);
  }
  rect(ctx, 54, 60, 14, 24, '#d9c9a8');
  rect(ctx, 56, 62, 10, 10, '#3f5a8a');
  rect(ctx, 56, 73, 10, 8, '#ffcf7a');
  rect(ctx, 62, 74, 1, 2, '#ffd166');
  rect(ctx, 16, 84, 60, 1, '#2c375a');

  // --- food truck (center) ---
  rect(ctx, 104, 78, 62, 3, '#070b18');
  rect(ctx, 100, 60, 44, 18, '#f2e6cf');
  rect(ctx, 100, 74, 44, 4, '#cdbfa6');
  rect(ctx, 100, 68, 44, 3, '#ffb347');
  rect(ctx, 144, 64, 18, 14, '#e2d3b8');
  rect(ctx, 146, 60, 12, 5, '#f2e6cf');
  rect(ctx, 147, 65, 10, 6, '#9fd0e6');
  rect(ctx, 104, 63, 32, 8, '#151c32');
  rect(ctx, 106, 64, 26, 1, '#ffcf7a');
  rect(ctx, 104, 70, 32, 1, '#b8a98c');
  rect(ctx, 108, 66, 3, 4, '#ff8b6b');
  rect(ctx, 113, 66, 3, 4, '#7fe0c3');
  rect(ctx, 118, 65, 2, 5, '#ffd166');
  rect(ctx, 123, 66, 3, 4, '#9fb2e8');
  for (let i = 0; i < 11; i++) rect(ctx, 101 + i * 4, 59, 4, 2, i % 2 === 0 ? '#ffb347' : '#f7efe0');
  rect(ctx, 108, 49, 30, 9, '#101729');
  rect(ctx, 108, 49, 30, 1, '#ffb347');
  rect(ctx, 112, 52, 8, 2, '#ffd166');
  rect(ctx, 123, 52, 3, 2, '#ffd166');
  rect(ctx, 128, 52, 6, 2, '#9fb2e8');
  // wheels
  pixelCircle(ctx, 110, 80, 4, '#0d1222');
  pixelCircle(ctx, 110, 80, 2, '#9aa6c9');
  pixelCircle(ctx, 151, 80, 4, '#0d1222');
  pixelCircle(ctx, 151, 80, 2, '#9aa6c9');

  // --- laundromat (right) ---
  rect(ctx, 166, 46, 56, 38, '#27656a');
  rect(ctx, 166, 46, 56, 2, '#3a7f83');
  rect(ctx, 163, 43, 62, 3, '#d9c9a8');
  rect(ctx, 174, 48, 40, 7, '#101729');
  rect(ctx, 174, 48, 40, 1, '#63e0c2');
  rect(ctx, 178, 50, 10, 2, '#f2e6cf');
  rect(ctx, 191, 50, 5, 2, '#63e0c2');
  rect(ctx, 199, 50, 9, 2, '#f2e6cf');
  // window with washers
  rect(ctx, 172, 60, 30, 19, '#d9c9a8');
  rect(ctx, 174, 62, 26, 15, '#22325a');
  for (let i = 0; i < 2; i++) {
    const wx = 177 + i * 12;
    rect(ctx, wx, 64, 10, 12, '#d7dcef');
    rect(ctx, wx, 64, 10, 1, '#ffffff');
    rect(ctx, wx + 1, 65, 8, 2, '#aab6dd');
    pixelCircle(ctx, wx + 5, 71, 4, '#8a94b3');
    pixelCircle(ctx, wx + 5, 71, 3, '#63c7e8');
    rect(ctx, wx + 3, 69, 1, 1, '#c9f3ff');
  }
  // door
  rect(ctx, 205, 61, 12, 22, '#d9c9a8');
  rect(ctx, 207, 63, 8, 9, '#3f5a8a');
  rect(ctx, 207, 73, 8, 7, '#ffcf7a');
  rect(ctx, 213, 74, 1, 2, '#ffd166');
  // coin changer
  rect(ctx, 197, 66, 5, 10, '#d7dcef');
  rect(ctx, 198, 68, 3, 1, '#3d4a73');
  rect(ctx, 199, 71, 1, 1, '#63e0c2');
  rect(ctx, 164, 84, 60, 1, '#2c375a');

  // string lights across the street
  drawStringLights(ctx, 4, 22, w - 4, ['#ffd166', '#ff8b6b', '#7fe0c3', '#9fb2e8', '#ffb347']);
  // warm ground glow
  warmGlow(ctx, 0, 78, w, 8, '#ffd98a', 0.06);
}

// ---------------------------------------------------------------------------
// Public drawing entry points
// ---------------------------------------------------------------------------

const SCENES = {
  truck: { w: W, h: H, draw: drawTruck },
  bookshop: { w: W, h: H, draw: drawBookshop },
  laundromat: { w: W, h: H, draw: drawLaundromat },
  hero: { w: 240, h: 100, draw: drawHero },
};

// Rainy-day overlay: low cloud bank hides the stars and moon, then diagonal
// streaks and puddle glints make the weather read at a glance.
function drawRain(ctx) {
  // solid overcast band first (hides the stars and moon completely)
  rect(ctx, 0, 0, W, 32, '#1b2547');
  rect(ctx, 0, 32, W, 3, '#182140');
  const clouds = [
    [10, 10, 22, 14], [34, 4, 28, 16], [64, 12, 24, 12], [90, 2, 30, 16],
    [120, 10, 26, 14], [142, 4, 22, 14], [0, 22, 18, 12], [146, 20, 14, 12],
  ];
  for (const [x, y, w, h] of clouds) {
    rect(ctx, x, y, w, h, '#1b2547');
    rect(ctx, x + 2, y - 2, Math.max(4, w - 6), 2, '#232f58');
    rect(ctx, x + 3, y + h, Math.max(4, w - 6), 1, '#141c37');
  }
  // wet sheen on sidewalk and road
  ctx.globalAlpha = 0.28;
  rect(ctx, 0, 80, W, 16, '#0c1226');
  ctx.globalAlpha = 1;
  // rain streaks (deterministic hash placement, no randomness at paint time)
  ctx.fillStyle = '#8fb0e8';
  for (let i = 0; i < 90; i++) {
    const x = (i * 47 + 13) % W;
    const y = 4 + ((i * 29 + (i * i) % 7) % 84);
    ctx.globalAlpha = i % 3 === 0 ? 0.75 : 0.45;
    ctx.fillRect(x, y, 1, 1);
    ctx.fillRect(x - 1, y + 1, 1, 1);
    if (i % 2 === 0) ctx.fillRect(x - 2, y + 2, 1, 1);
  }
  ctx.globalAlpha = 1;
  // puddle glints on the ground
  ctx.fillStyle = '#5b79b8';
  for (let i = 0; i < 12; i++) {
    const x = (i * 31 + 7) % (W - 8);
    ctx.fillRect(x, 83 + (i % 3), 3 + (i % 2), 1);
  }
}

export function paintScene(canvas, kind, level = 0, opts = {}) {
  const scene = SCENES[kind];
  if (!scene || !canvas) return;
  canvas.width = scene.w;
  canvas.height = scene.h;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  scene.draw(ctx, Math.max(0, Math.min(3, level)));
  if (opts.rain && kind !== 'hero') drawRain(ctx);
}

export function paintAllScenes(root = document) {
  root.querySelectorAll('canvas[data-scene]').forEach((canvas) => {
    paintScene(canvas, canvas.dataset.scene, Number(canvas.dataset.level || 0), {
      rain: canvas.dataset.weather === 'rain',
    });
  });
}

// ---------------------------------------------------------------------------
// Pixel sprite icons (rendered to cached data URLs)
// ---------------------------------------------------------------------------

const ICON_SPRITES = {
  star: {
    rows: [
      '....X....',
      '....X....',
      '...XXX...',
      'XXXXXXXXX',
      '.XXXXXXX.',
      '..XXXXX..',
      '..XXXXX..',
      '.XX...XX.',
      '.........',
    ],
    palette: { X: '#ffd166' },
  },
  starEmpty: {
    rows: [
      '....X....',
      '....X....',
      '...XXX...',
      'XXXXXXXXX',
      '.XXXXXXX.',
      '..XXXXX..',
      '..XXXXX..',
      '.XX...XX.',
      '.........',
    ],
    palette: { X: '#33406b' },
  },
  coin: {
    rows: [
      '..XXXXX..',
      '.XHHXXXX.',
      'XHHXXXXXD',
      'XHXXXXXXD',
      'XXXXXXXDD',
      'XXXXXXXDD',
      'XXXXXXXDD',
      '.XXXXXDD.',
      '..DDDDD..',
    ],
    palette: { X: '#ffd166', H: '#fff3c4', D: '#c98a2b' },
  },
  lock: {
    rows: [
      '..XXXXX..',
      '.XX...XX.',
      '.XX...XX.',
      'XXXXXXXXX',
      'XXXXXXXXX',
      'XXX...XXX',
      'XXX...XXX',
      'XXXXXXXXX',
      'XXXXXXXXX',
    ],
    palette: { X: '#8f9cc4' },
  },
  check: {
    rows: [
      '........X',
      '.......XX',
      'X.....XX.',
      'XX...XX..',
      '.XX.XX...',
      '..XXX....',
      '...X.....',
      '.........',
      '.........',
    ],
    palette: { X: '#7fe0c3' },
  },
  back: {
    rows: [
      '....X....',
      '...XX....',
      '..XXX....',
      '.XXXXXXXX',
      'XXXXXXXXX',
      '.XXXXXXXX',
      '..XXX....',
      '...XX....',
      '....X....',
    ],
    palette: { X: '#cfd8f5' },
  },
  chart: {
    rows: [
      'X........',
      'X........',
      'X.....XX.',
      'X.....XX.',
      'X..X..XX.',
      'X..X..XX.',
      'X.XX..XX.',
      'XXXXXXXXX',
      '.........',
    ],
    palette: { X: '#7fe0c3' },
  },
};

const iconCache = new Map();

export function iconDataURL(name, scale = 2) {
  const key = `${name}@${scale}`;
  if (iconCache.has(key)) return iconCache.get(key);
  const sprite = ICON_SPRITES[name];
  if (!sprite) return '';
  const c = document.createElement('canvas');
  const cols = sprite.rows[0].length;
  const rows = sprite.rows.length;
  c.width = cols * scale;
  c.height = rows * scale;
  const ctx = c.getContext('2d');
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const ch = sprite.rows[r][col];
      const color = sprite.palette[ch];
      if (color) {
        ctx.fillStyle = color;
        ctx.fillRect(col * scale, r * scale, scale, scale);
      }
    }
  }
  const url = c.toDataURL('image/png');
  iconCache.set(key, url);
  return url;
}

export function iconImg(name, scale = 2, cls = 'icon') {
  const url = iconDataURL(name, scale);
  return `<img class="${cls}" src="${url}" alt="" aria-hidden="true">`;
}
