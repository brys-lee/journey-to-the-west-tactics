// Turns the drawing of a map into rows of { c, r } hexes, which is how the rules see it. See hex.js.
// Each hex in a drawing is a letter for its ground and a number for its height, and blank space is nothing at all.
// spot: the hex at a place in the drawing: how many hex columns in (two letters each), and the line, counting from 0.
export function layout(drawing) {
  const places = drawing.flatMap((line, row) => (line.match(/../g) ?? []).flatMap((cell, col) => (cell.trim() ? [{ cell, col, row }] : [])));
  const firstC = Math.min(...places.map((p) => (p.row + p.col) / 2));
  const firstR = Math.min(...places.map((p) => (p.row - p.col) / 2));
  const spot = (col, row) => ({ c: (row + col) / 2 - firstC, r: (row - col) / 2 - firstR });
  const across = Math.max(...places.map((p) => spot(p.col, p.row).c)) + 1;
  const down = Math.max(...places.map((p) => spot(p.col, p.row).r)) + 1;
  const layer = (blank, letter) => {
    const out = Array.from({ length: down }, () => Array(across).fill(blank));
    for (const p of places) out[spot(p.col, p.row).r][spot(p.col, p.row).c] = p.cell[letter];
    return out.map((l) => l.join(''));
  };
  return { map: layer(' ', 0), heights: layer('0', 1), spot };
}
