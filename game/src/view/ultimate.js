// Draws the button for a hero's heavenly favour: a carved plaque with a crest and a scene of its own for each hero.
// Everything is pixels, drawn here at half size. While the bar fills the scene is dark, and once full it comes alive.

const BLACK = '#07060d';

// The left half of each crest. The right half mirrors it.
const CRESTS = {
  // An opera mask of the Monkey King, with his fillet and pheasant feathers.
  monkey_king: {
    colours: { o: BLACK, R: '#e8432e', r: '#c22a22', f: '#f2a63a', F: '#b5641d', p: '#ffe2b0', y: '#fff0a0', Y: '#e0a11f', k: '#1a0a0c', e: '#ffef6a', w: '#ffffff', P: '#cf7f4e', m: '#fff0d2' },
    rows: [
      'oo............',
      'oRo...........',
      'oRRo..........',
      '.oRRo.........',
      '.oRrRo....oooo',
      '..oRrRo.ooFfff',
      '...oRroFFfffff',
      '....ooFfffffff',
      '...ooyyyyyyyyy',
      '.ooFoYYYYYYYwr',
      'oppoFoooooooYY',
      'opPoFffppppffp',
      'opPofppprrrppp',
      'oppofprroooorp',
      '.oofpprokeeorp',
      '..ofpprokeworp',
      '..oFpprroooorp',
      '..oFfprrrrrrpp',
      '...oFfpprrrmmm',
      '...oFfppmmmmmm',
      '....oFpmmmmmko',
      '....oFfmmmmmmm',
      '.....oFmokkkkk',
      '.....oFfmokwrr',
      '......oFfmoooo',
      '.......oFfmmmm',
      '........ooFfff',
      '..........oooo',
    ],
  },
  // Guanyin's lotus, open under a flaming pearl.
  tripitaka: {
    colours: { o: BLACK, y: '#fff6c8', Y: '#ffc94a', a: '#e8872a', w: '#ffffff', p: '#ffd3dc', P: '#f08aa4', d: '#b84a6c', g: '#5fae7a', G: '#2f6e54' },
    rows: [
      '.............o',
      '............oa',
      '...........oaY',
      '..........oaYy',
      '..........oYyw',
      '..........oYyw',
      '..........oaYy',
      '...........ooa',
      '.............o',
      '...........ooo',
      '.....oo...oPpp',
      '....oPpo.oPppw',
      '....oPppooPppw',
      '.oo.oPppPoPppw',
      'oPpooPpppoPppp',
      'oPpppoPppPoPpp',
      '.oPppPoPppoPpp',
      '.oPpppPoPpPoPp',
      '..oPpppPoppoPp',
      '..odPpppPoPPop',
      '...oddPPPPoddP',
      '.ooggoodddoodd',
      'oGgggggooooooo',
      '.oGGgggggggggg',
      '..ooGGGGGGGGGG',
      '....oooooooooo',
    ],
  },
  // A boar in the helm of a marshal of heaven.
  pigsy: {
    colours: { o: BLACK, y: '#ffe08a', Y: '#d8962a', r: '#c4295c', p: '#ffb3c4', P: '#e07c98', d: '#a8486c', e: '#fff27a', w: '#ffffff', k: '#2a0a1c', s: '#cfd6ea', S: '#8089ac' },
    rows: [
      '.............o',
      '............or',
      '...........orr',
      '............or',
      '..........ooYy',
      '........ooSSsY',
      '.......oSSssYy',
      '......oSSsssYy',
      '.oo...oSSsssYy',
      'oPPooooYYYYYYy',
      'oPdPPoyyyyyyyy',
      '.oPddPoooooooo',
      '.oPPdPPppppppp',
      '..oPPPpooopppp',
      '...oPpokeeoppp',
      '...oPppooooppd',
      '...oPppppppddd',
      '...oPPpppoPPPP',
      '..oooPppoPppPP',
      '.owwoPppoPpkkP',
      '.oww.oPpoPpkkP',
      '.owwooPppoPPPP',
      '..owwwoPppoooo',
      '...oowwoPkkkkk',
      '.....oooPPpppp',
      '........oooooo',
    ],
  },
  // The dragon of the West Sea, antlers and all.
  white_dragon_horse: {
    colours: { o: BLACK, w: '#ffffff', b: '#cfeeff', B: '#86c3e6', d: '#3f7fae', a: '#ffe3a0', A: '#c9973f', e: '#ffd23c', k: '#0a1a30', m: '#3fd0d8', M: '#1d8aa8', r: '#e8505a' },
    rows: [
      '..oo...oo.....',
      '.oao..oao.....',
      '.oaao.oao.....',
      '..oaaooao.....',
      '...oaaaAo.....',
      '....oaaAo...oo',
      '.oo..oaAo.oobb',
      'oMmoooaAoobbww',
      'oMmmmooobbwwww',
      '.oMmmmoBbwwwww',
      'ooMMmoBbbbwwww',
      'oMmmmoBooobbww',
      '.oMmmoBokeeobw',
      '..ooMoBboooobw',
      '.oMmmoBBbbbbww',
      'oMmmMooBBbbwww',
      '.ooMMo.oBbbwww',
      '...oo..oBbbbww',
      '.oo....oBbokbb',
      'oaao..oBbbokbb',
      'oaoaoooBbbbbbb',
      '.o.oaaaooooooo',
      '....oooowkwkkw',
      '.......oBorrrr',
      '........oBBbbb',
      '.........ooooo',
    ],
  },
  // A skull from the river, crowned with jade.
  sandy: {
    colours: { o: BLACK, w: '#fff8e0', b: '#ead7a4', B: '#b89a62', d: '#7a6040', j: '#8cf0c0', J: '#2fa87c', D: '#14604c', e: '#7dffcf', k: '#081a18', y: '#ffe08a', Y: '#c98f2e' },
    rows: [
      '.............o',
      '............oj',
      '...........ojj',
      '....oo....ojJJ',
      '...ojjo...oJJD',
      '...oJJo..oooJD',
      '..ooDDooooYYyy',
      '.oYYyyyyyyyyjj',
      '.oYYYYYYYYYyJJ',
      '..oooooooooooo',
      '..oBbbbwwwwwww',
      '.oBbbbwwwwwwww',
      '.oBbbbbwwwwwww',
      '.oBbooooobwwww',
      '.oBokkkkkobwww',
      '.oBokkeekobwww',
      '.oBokkkkkobbww',
      '.oBbooooobbbok',
      '..oBbbbbbbbokk',
      '...ooBbbbbbbbb',
      '.....oBowowowo',
      '.....oBowowowo',
      '.....oBBoooooo',
      '......oBbbbbbb',
      '.......ooBBBBB',
      '.........ooooo',
    ],
  },
};

const SKIES = {
  monkey_king: ['#12060f', '#4a0f1c', '#a32a1c'],
  tripitaka: ['#2a1206', '#8a4312', '#e59a35'],
  pigsy: ['#120a26', '#4a1c56', '#a83a72'],
  white_dragon_horse: ['#061426', '#12456e', '#3f93bd'],
  sandy: ['#04161a', '#0d4844', '#2a8f74'],
};

// The same "random" numbers every time, so the scene doesn't jump about.
const noise = (n) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};

const SCENES = {
  // Storm clouds, and lightning that leaps from place to place.
  monkey_king(dot, w, h, t) {
    for (let x = 0; x < w; x++) {
      const deep = 5 + Math.round(2.5 * Math.sin(x / 5 + t * 0.5) + 2 * Math.sin(x / 2.7 - t * 0.3));
      for (let y = 0; y < deep; y++) dot(x, y, y > deep - 3 ? '#7a3038' : '#3a1420');
      const low = 5 + Math.round(2 * Math.sin(x / 6 - t * 0.6) + 1.5 * Math.sin(x / 2.3 + t * 0.4));
      for (let y = h - low; y < h; y++) dot(x, y, y < h - low + 2 ? '#ff9350' : '#cf4527');
    }
    for (let b = 0; b < 3; b++) {
      const beat = Math.floor(t * 1.5 + b * 0.37);
      const age = (t * 1.5 + b * 0.37) % 1;
      if (age > 0.7) continue;
      let x = Math.round(w * (0.3 + 0.68 * noise(beat * 3 + b)));
      for (let y = 4; y < h - 4; y++) {
        x += Math.round((noise(beat * 31 + b * 7 + Math.floor(y / 3)) - 0.5) * 3.4);
        dot(x, y, age < 0.35 ? '#ffffff' : '#ffe27a');
        dot(x + 1, y, age < 0.35 ? '#ffe27a' : '#ff9350');
      }
    }
  },
  // Rays turning behind the lotus, and petals drifting down.
  tripitaka(dot, w, h, t, cx, cy) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const turn = Math.atan2(y - cy, x - cx) / (Math.PI * 2) * 18 + t * 0.35;
        if (turn - Math.floor(turn) < 0.42) dot(x, y, Math.hypot(x - cx, y - cy) < 46 ? '#ffd98066' : '#ffc45a38');
      }
    }
    for (let i = 0; i < 12; i++) {
      const y = Math.floor((noise(i) * h + t * (3 + 3 * noise(i + 40))) % h);
      const x = Math.round(noise(i + 9) * w + 3 * Math.sin(t + i));
      dot(x, y, '#fff'); dot(x + 1, y, '#ffb3c4'); dot(x + 1, y + 1, '#f08aa4');
    }
  },
  // The river of stars, and a rain of spears.
  pigsy(dot, w, h, t) {
    for (let i = 0; i < 46; i++) {
      const x = Math.floor((noise(i) * w + t * 2) % w);
      dot(x, Math.round(h * 0.55 - x * 0.12 + (noise(i + 60) - 0.5) * 18), noise(i + 5) > 0.5 ? '#ffd9ea' : '#c9628f');
    }
    for (let i = 0; i < 11; i++) {
      const fall = (noise(i + 20) + t * (0.55 + noise(i) * 0.35)) % 1;
      const y0 = Math.round(fall * (h + 26)) - 22;
      const x0 = Math.round((i + noise(i + 3)) * (w / 11)) + 12;
      for (let k = 0; k < 18; k++) {
        const x = x0 - Math.floor(k / 3);
        dot(x, y0 + k, k > 13 ? '#ffffff' : k > 11 ? '#ffe08a' : '#ff9cc0');
        if (k === 14 || k === 15) { dot(x - 1, y0 + k, '#e8eeff'); dot(x + 1, y0 + k, '#a9b4dc'); }
      }
    }
  },
  // Three rows of breaking waves.
  white_dragon_horse(dot, w, h, t) {
    const rows = [['#2a74a4', '#7cc4e6', 0.42, 9, 1], ['#1d5f92', '#aee6ff', 0.6, 7, -1.4], ['#134a78', '#ffffff', 0.78, 6, 2]];
    rows.forEach(([body, foam, at, size, speed], n) => {
      for (let x = 0; x < w; x++) {
        const p = ((x + t * speed * 5 + n * 13) / 22) % 1;
        const q = p < 0 ? p + 1 : p;
        // A slow climb, then a curling fall.
        const top = Math.round(h * at - size * (q < 0.75 ? (q / 0.75) ** 2 : (1 - q) / 0.25));
        for (let y = top; y < h; y++) dot(x, y, y < top + 2 ? foam : (x + y * 2 + n) % 9 === 0 ? '#4c9ccb' : body);
        if (q > 0.6 && q < 0.8) dot(x + 2, top - 2 - Math.round(noise(x + Math.floor(t * 4)) * 3), '#ffffff');
      }
    });
  },
  // Hanging jade silk, with beads that sway.
  sandy(dot, w, h, t) {
    const folds = ['#0f5a4c', '#17755f', '#2fa87c', '#57cf9d', '#2fa87c', '#17755f'];
    for (let x = 0; x < w; x++) {
      const hem = h - 5 + Math.round(2 * Math.sin(x / 5 + t));
      for (let y = 0; y < hem; y++) dot(x, y, folds[(Math.floor(x / 2 + Math.sin(y / 9 + t * 1.3) * 1.6) % 6 + 6) % 6]);
      dot(x, hem, '#ffe08a');
      dot(x, hem + 1, '#c98f2e');
    }
    for (let i = 0; i * 11 < w; i++) {
      for (let y = 2; y < h - 12; y += 4) {
        const x = i * 11 + 4 + Math.round(1.5 * Math.sin(t * 1.4 + i + y / 12));
        dot(x, y, '#fff8e0'); dot(x + 1, y, '#ead7a4'); dot(x, y + 1, '#ead7a4'); dot(x + 1, y + 1, '#8a7048');
      }
    }
  },
};

const REACH = 7; // how far the crest rises over the plaque
const sprites = {};

// Doubles a picture without making it blocky: a corner takes its neighbours' colour where they agree (Scale2x).
function double(rows) {
  const at = (x, y) => rows[y]?.[x] ?? '.';
  return rows.flatMap((row, y) => {
    const out = [[], []];
    [...row].forEach((c, x) => {
      const [up, left, right, down] = [at(x, y - 1), at(x - 1, y), at(x + 1, y), at(x, y + 1)];
      out[0].push(left === up && left !== down && up !== right ? up : c, up === right && up !== left && right !== down ? right : c);
      out[1].push(down === left && down !== right && left !== up ? left : c, right === down && right !== up && down !== left ? right : c);
    });
    return out.map((r) => r.join(''));
  });
}

function crest(id) {
  if (sprites[id]) return sprites[id];
  const { colours, rows } = CRESTS[id];
  const big = double(rows.map((row) => row + [...row].reverse().join('')));
  const c = Object.assign(document.createElement('canvas'), { width: big[0].length, height: big.length });
  const g = c.getContext('2d');
  big.forEach((row, y) => [...row].forEach((k, x) => {
    if (!colours[k]) return;
    g.fillStyle = colours[k];
    g.fillRect(x, y, 1, 1);
  }));
  sprites[id] = c;
  return c;
}

// How far in from the side the plaque begins on each row: notched corners, and a point halfway down.
function inset(y, h) {
  const edge = Math.min(y, h - 1 - y);
  if (edge < 2) return 7;
  if (edge < 4) return 5;
  return Math.max(0, 4 - Math.round((edge - 4) / 3));
}

// share: how full the bar is, from 0 to 1. t: seconds, for the moving parts. theme: the hero's colours.
function draw(canvas, id, theme, share, awake, t) {
  const w = canvas.width;
  const h = canvas.height - REACH;
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, w, canvas.height);
  g.save();
  g.translate(0, REACH);
  // Only inside the plaque from here on.
  g.beginPath();
  for (let y = 1; y < h - 1; y++) g.rect(inset(y, h) + 1, y, w - 2 * inset(y, h) - 2, 1);
  g.save();
  g.clip();
  const dot = (x, y, colour) => {
    g.fillStyle = colour;
    g.fillRect(x, y, 1, 1);
  };
  // Three colours of sky, with a chequered row or two where they meet.
  for (let y = 0; y < h; y++) {
    const at = Math.min(2.99, (y / h) * 3);
    const band = Math.floor(at);
    g.fillStyle = SKIES[id][band];
    g.fillRect(0, y, w, 1);
    const step = at - band > 0.86 ? 2 : at - band > 0.7 ? 4 : 0;
    if (step && band < 2) for (let x = (y * (step / 2)) % step; x < w; x += step) dot(x, y, SKIES[id][band + 1]);
  }
  const cx = 33;
  SCENES[id](dot, w, h, t, cx, h / 2);
  // A dark side for the words to stand on.
  const shade = g.createLinearGradient(44, 0, w, 0);
  shade.addColorStop(0, 'rgb(7 6 13 / 0)');
  shade.addColorStop(0.16, 'rgb(7 6 13 / .5)');
  shade.addColorStop(0.8, 'rgb(7 6 13 / .46)');
  shade.addColorStop(1, 'rgb(7 6 13 / .2)');
  g.fillStyle = shade;
  g.fillRect(0, 0, w, h);
  if (awake) {
    // A gleam that sweeps across now and then.
    const at = ((t * 0.45) % 1.6) * (w + 30) - 15;
    g.fillStyle = 'rgb(255 255 255 / .28)';
    for (let y = 0; y < h; y++) g.fillRect(Math.round(at - y * 0.6), y, 5, 1);
  } else {
    g.fillStyle = 'rgb(16 12 24 / .5)';
    g.fillRect(0, 0, w, h);
  }
  g.restore();

  // The frame: black, then the hero's metal, lit from above.
  const rim = awake && Math.sin(t * 4) > 0.2 ? '#ffffff' : theme.light;
  for (let y = 0; y < h; y++) {
    const i = inset(y, h);
    const next = Math.max(inset(Math.max(0, y - 1), h), inset(Math.min(h - 1, y + 1), h), i + 1);
    const wide = Math.max(3, next - i + 1);
    for (const side of [0, 1]) {
      for (let k = 0; k < wide; k++) dot(side ? w - 1 - i - k : i + k, y, k === 0 || k === wide - 1 ? BLACK : y < h / 2 ? rim : theme.edge);
    }
    if (y < 4 || y > h - 5) {
      const line = Math.min(y, h - 1 - y);
      if (line === 3) continue;
      g.fillStyle = line === 0 || line === 2 ? BLACK : y < h / 2 ? rim : theme.edge;
      if (line < 3) g.fillRect(i + 2, y, w - 2 * i - 4, 1);
    }
  }
  // Studs along the top and bottom.
  for (let x = 72; x < w - 12; x += 12) {
    for (const y of [0, h - 3]) {
      dot(x, y, BLACK); dot(x + 1, y, theme.light); dot(x + 2, y, BLACK);
      dot(x, y + 1, theme.light); dot(x + 1, y + 1, '#ffffff'); dot(x + 2, y + 1, theme.edge);
      dot(x, y + 2, BLACK); dot(x + 1, y + 2, theme.edge); dot(x + 2, y + 2, BLACK);
    }
  }
  // How far the bar has to go.
  if (!awake) {
    const from = 64;
    const long = w - from - 12;
    const full = Math.round(long * share);
    g.fillStyle = theme.edge;
    g.fillRect(from - 2, h - 13, long + 4, 8);
    g.fillStyle = BLACK;
    g.fillRect(from - 1, h - 12, long + 2, 6);
    ['#fff3b8', '#f5bd3c', '#f5bd3c', '#b9791c'].forEach((colour, i) => {
      g.fillStyle = colour;
      g.fillRect(from, h - 11 + i, full, 1);
    });
  }
  g.restore();

  // The crest stands in front of the frame.
  const bob = awake ? Math.round(Math.sin(t * 3)) : 0;
  const y = Math.round(canvas.height / 2 - crest(id).height / 2) + bob;
  g.save();
  if (awake) {
    const glow = g.createRadialGradient(cx, y + 26, 8, cx, y + 26, 40);
    glow.addColorStop(0, `${theme.light}cc`);
    glow.addColorStop(1, `${theme.light}00`);
    g.fillStyle = glow;
    g.fillRect(cx - 40, y - 14, 80, 80);
  } else g.filter = 'saturate(.55) brightness(.72)';
  g.drawImage(crest(id), cx - 28, y);
  g.restore();
}

// Keeps a canvas painted for as long as it is on the page.
export function paintUltimate(canvas, id, theme, share, awake) {
  const size = () => {
    const { width, height } = canvas.getBoundingClientRect();
    canvas.width = Math.max(90, Math.round(width / 2));
    canvas.height = Math.max(40, Math.round(height / 2));
  };
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || !awake;
  const paint = () => {
    if (!canvas.isConnected) {
      clearInterval(timer);
      return;
    }
    size();
    draw(canvas, id, theme, share, awake, still ? 1.2 : performance.now() / 1000);
  };
  // It moves in steps, like the characters do. A still one is only drawn again if it changes size.
  const timer = setInterval(() => {
    if (!still || !canvas.isConnected || Math.abs(canvas.width * 2 - canvas.getBoundingClientRect().width) > 2) paint();
  }, still ? 400 : 90);
  requestAnimationFrame(paint);
}
