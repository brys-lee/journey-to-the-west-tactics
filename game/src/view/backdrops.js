// Stand-in backdrops for the story screens, drawn small so that they read as pixel art.
// A picture under "backdrops" in art/manifest.json replaces the one with the same name.
const W = 320;
const H = 180;

// The same numbers every time, so that a scene always looks the same.
function dice(seed) {
  let a = seed;
  return () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
}

function sky(g, colours) {
  // Bands with a ragged edge, in place of a smooth gradient.
  const band = H / colours.length;
  const roll = dice(7);
  colours.forEach((c, i) => {
    g.fillStyle = c;
    g.fillRect(0, Math.floor(i * band), W, Math.ceil(band) + 1);
    if (i) for (let x = 0; x < W; x += 2) if (roll() > 0.5) g.fillRect(x, Math.floor(i * band) - 2 - Math.floor(roll() * 4) * 2, 2, 2);
  });
}

function stars(g, n) {
  const roll = dice(31);
  for (let i = 0; i < n; i++) {
    g.fillStyle = roll() > 0.8 ? '#cfc8e8' : '#5f5980';
    g.fillRect(Math.floor(roll() * W), Math.floor(roll() * H * 0.5), 1, 1);
  }
}

function disc(g, x, y, r, colour) {
  g.fillStyle = colour;
  for (let dy = -r; dy <= r; dy++) {
    const w = Math.floor(Math.sqrt(r * r - dy * dy));
    g.fillRect(x - w, y + dy, w * 2, 1);
  }
}

// A line of peaks. points: [x, y] from left to right. A lit edge runs along the slopes that face the light.
function ridge(g, points, colour, edge, seed) {
  const roll = dice(seed);
  let jag = 0;
  for (let x = 0; x < W; x++) {
    const i = Math.max(0, points.findIndex((p) => p[0] > x) - 1);
    const [x1, y1] = points[i];
    const [x2, y2] = points[i + 1];
    if (x % 3 === 0) jag = Math.floor(roll() * 4);
    const y = Math.round(y1 + ((y2 - y1) * (x - x1)) / (x2 - x1)) + jag;
    g.fillStyle = colour;
    g.fillRect(x, y, 1, H - y);
    if (edge && y2 < y1) {
      g.fillStyle = edge;
      g.fillRect(x, y, 1, 2);
    }
  }
}

// A temple hall: tiers of curved roofs over dark walls, with lit windows.
function hall(g, x, base, width, tiers, wall, roof, light) {
  let y = base;
  let w = width;
  for (let t = 0; t < tiers; t++) {
    const high = Math.round(w * 0.2) + 5;
    g.fillStyle = wall;
    g.fillRect(x - w / 2, y - high, w, high);
    g.fillStyle = light;
    for (let i = -w / 2 + 5; i < w / 2 - 6; i += 9) g.fillRect(x + i, y - high + 5, 4, high - 8);
    y -= high;
    g.fillStyle = roof;
    for (let i = 0; i < 9; i++) {
      const half = w / 2 + 9 - i * 1.6 - Math.sqrt(i) * 2;
      g.fillRect(Math.round(x - half), y - i, Math.round(half * 2), 1);
    }
    // Eaves that turn up at the ends.
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) g.fillRect(Math.round(x + s * (w / 2 + 8 + i)) - 1, y - i - 1, 2, 2);
    y -= 8;
    w = Math.round(w * 0.66);
  }
  g.fillRect(x - 1, y - 6, 2, 7);
}

const flame = (g, x, y, h, t, seed) => {
  for (const [colour, size] of [['#8f2417', 1], ['#d9541e', 0.7], ['#f6a53a', 0.42], ['#ffe39a', 0.18]]) {
    g.fillStyle = colour;
    const tall = h * size * (0.82 + 0.18 * Math.sin(t * 5 + seed * 2.3));
    for (let i = 0; i < tall; i++) {
      const w = Math.max(1, Math.round((1 - i / tall) * h * 0.3 * size + Math.sin(i * 0.5 + seed) * 1.2));
      g.fillRect(Math.round(x + Math.sin(t * 4 + i * 0.22 + seed) * (i / 9)) - w, Math.round(y - i), w * 2, 1);
    }
  }
};

// Specks carried across the picture: rise is how fast they climb.
function motes(g, t, n, colours, rise, drift) {
  const roll = dice(97);
  for (let i = 0; i < n; i++) {
    const x = roll() * W;
    const y = roll() * H;
    const speed = 0.5 + roll();
    g.fillStyle = colours[i % colours.length];
    g.fillRect(Math.floor((((x + t * drift * speed + Math.sin(t + i) * 4) % W) + W) % W), Math.floor((((y - t * rise * speed) % H) + H) % H), i % 5 ? 1 : 2, 1);
  }
}

// Each has a part that stays still, and a part drawn again as time passes.
const SCENES = {
  monastery_fire: {
    still(g) {
      sky(g, ['#0b0913', '#140d18', '#22101a', '#3a151a', '#5d2019', '#8a3219']);
      stars(g, 60);
      ridge(g, [[0, 92], [60, 60], [110, 84], [190, 26], [262, 80], [321, 58]], '#120d18', '#3d1a1f', 5);
      hall(g, 76, 150, 74, 2, '#1a0f14', '#0a070c', '#f2933a');
      hall(g, 238, 150, 84, 2, '#1a0f14', '#0a070c', '#f2933a');
      hall(g, 158, 156, 104, 3, '#1f1116', '#0d080d', '#ffb74d');
    },
    moving(g, t) {
      [[42, 118, 26], [98, 112, 32], [206, 116, 30], [270, 114, 34], [126, 104, 26], [184, 106, 30], [158, 72, 22]].forEach(([x, y, h], i) => flame(g, x, y, h, t, i));
      g.fillStyle = '#07050a';
      g.fillRect(0, 154, W, 26);
      [[14, 160, 22], [64, 162, 16], [122, 163, 20], [196, 162, 18], [252, 163, 22], [306, 160, 20]].forEach(([x, y, h], i) => flame(g, x, y, h, t, i + 9));
      motes(g, t, 70, ['#ffb74d', '#d9541e', '#ffe39a'], 22, 9);
    },
  },
  mountain: {
    still(g) {
      sky(g, ['#0d0c17', '#141322', '#1d1a30', '#2a2440', '#3a3050', '#4a3a58']);
      stars(g, 90);
      disc(g, 150, 46, 13, '#d8d2e4');
      disc(g, 155, 43, 11, '#141322');
      ridge(g, [[0, 98], [50, 72], [96, 102], [150, 78], [240, 110], [321, 70]], '#231f38', null, 11);
      ridge(g, [[0, 150], [60, 128], [112, 92], [172, 62], [208, 84], [262, 104], [321, 134]], '#15121f', '#4b4366', 23);
      // The cave, with two eyes of light in it.
      disc(g, 160, 96, 13, '#050409');
      g.fillStyle = '#050409';
      g.fillRect(147, 96, 26, 16);
      disc(g, 155, 101, 1, '#f08a3c');
      disc(g, 165, 101, 1, '#f08a3c');
      // The path up to it.
      g.fillStyle = '#3a3350';
      for (let i = 0; i < 68; i++) g.fillRect(Math.round(157 + Math.sin(i / 8) * (5 + i / 4)), 112 + i, 4 + Math.floor(i / 7), 1);
      ridge(g, [[0, 142], [70, 160], [150, 176], [240, 172], [321, 148]], '#0a0810', null, 41);
    },
    moving(g, t) {
      // Black wind pouring out of the cave mouth.
      for (let i = 0; i < 26; i++) {
        const along = (i * 17 + t * 30) % 260;
        g.fillStyle = i % 3 ? '#0b0912' : '#5c4a8c';
        g.fillRect(Math.round(158 - along), Math.round(104 - along * 0.16 + Math.sin(along / 16 + i) * (3 + along / 22)), 9 + (i % 4) * 4, i % 3 ? 2 : 1);
      }
    },
  },
  dawn: {
    still(g) {
      sky(g, ['#2b2747', '#4a3558', '#7a4660', '#b0605c', '#df8d55', '#f4c06a']);
      disc(g, 160, 112, 25, '#f8d98c');
      disc(g, 160, 112, 20, '#fff1c4');
      ridge(g, [[0, 100], [56, 76], [120, 116], [200, 118], [262, 72], [321, 96]], '#6b4159', '#d98a63', 13);
      ridge(g, [[0, 118], [44, 128], [120, 146], [212, 142], [280, 112], [321, 124]], '#3a2742', '#a35c5c', 29);
      ridge(g, [[0, 156], [90, 168], [180, 160], [321, 146]], '#17111f', null, 43);
      hall(g, 48, 164, 34, 2, '#120d18', '#0c0911', '#17111f');
    },
    moving(g, t) {
      motes(g, t, 40, ['#fff1c4', '#f8d98c'], 5, 4);
    },
  },
};

// Draws a backdrop and keeps it moving. Returns a function that stops it.
export function paint(canvas, name, still) {
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  const scene = SCENES[name];
  if (!scene) {
    console.warn(`There is no backdrop called ${name}. See docs/ASSETS.md.`);
    return () => {};
  }
  const base = Object.assign(document.createElement('canvas'), { width: W, height: H });
  scene.still(base.getContext('2d'));
  const draw = (t) => {
    g.drawImage(base, 0, 0);
    scene.moving(g, t);
  };
  draw(1);
  if (still) return () => {};
  const from = performance.now();
  const timer = setInterval(() => draw(1 + (performance.now() - from) / 1000), 90);
  return () => clearInterval(timer);
}
