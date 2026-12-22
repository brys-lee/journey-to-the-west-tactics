// Cuts a portrait out of its plain background, so that the scene shows around the character and not a dark square.
const NEAR = 4; // how far a colour may be from the background's and still count as background
const SOLID = 26; // and how far before an edge pixel is fully the character's

// Clears the background of RGBA pixels in place. False if there is no plain background to clear.
export function clearGround(data, width, height) {
  const count = width * height;
  const corners = [0, width - 1];
  if (corners.some((i) => data[i * 4 + 3] < 255)) return false; // already cut out
  // Hair or a plume may reach one top corner, so the background is the colour that more of the top edges share.
  const off = (i, c) => Math.max(Math.abs(data[i * 4] - c[0]), Math.abs(data[i * 4 + 1] - c[1]), Math.abs(data[i * 4 + 2] - c[2]));
  const rim = [];
  for (let x = 0; x < width; x++) rim.push(x);
  for (let y = 1; y < height / 2; y++) rim.push(y * width, y * width + width - 1);
  const colour = (i) => [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]];
  const shared = (c) => rim.filter((i) => off(i, c) <= NEAR).length;
  const [ground, size] = corners.map(colour).map((c) => [c, shared(c)]).sort((a, b) => b[1] - a[1])[0];
  if (size < rim.length / 4) return false; // a painted scene, not a plain background

  const around = (i) => {
    const x = i % width;
    return [x > 0 && i - 1, x < width - 1 && i + 1, i >= width && i - width, i < count - width && i + width].filter((n) => n !== false);
  };
  // Spreads in from the top and upper sides only, because dark clothes can be the background's colour too.
  const clear = new Uint8Array(count);
  const patch = rim.filter((i) => off(i, ground) <= NEAR);
  for (const i of patch) clear[i] = 1;
  for (let k = 0; k < patch.length; k++) {
    for (const n of around(patch[k])) {
      if (clear[n] || off(n, ground) > NEAR) continue;
      clear[n] = 1;
      patch.push(n);
    }
  }
  for (let i = 0; i < count; i++) {
    if (clear[i]) data[i * 4 + 3] = 0;
    else if (around(i).some((n) => clear[n])) data[i * 4 + 3] = Math.round(255 * Math.min(1, off(i, ground) / SOLID));
  }
  return true;
}

// A canvas of the picture without its background.
export function cutOut(img) {
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const pixels = g.getImageData(0, 0, canvas.width, canvas.height);
  if (clearGround(pixels.data, canvas.width, canvas.height)) g.putImageData(pixels, 0, 0);
  return canvas;
}
