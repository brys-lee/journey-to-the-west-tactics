"""Pack the moving pictures into a few big sheets, so that the game downloads a handful of files and not hundreds.

    python art/source/pack.py

Run it after any picture of a character, an effect, a tile or a prop changes. export.py runs it by itself.
The single pictures stay as they are, and are still the ones to edit. Nothing is lost: each frame is cut to the part
that is drawn, and art/packed.json says where it lies on its sheet and where it belongs in its frame.
"""
import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image

ART = Path(__file__).resolve().parent.parent
WIDTH = 2048  # every phone can draw sheets this size
GAP = 1  # clear pixels between frames, so that none shows the edge of the next


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()[:12]


def wanted(manifest):
    """Which pictures go on which sheet: { sheet: { file: frame size } }."""
    out = {"scene": {}, "effects": {}}
    for group in ("tiles", "props"):
        for a in manifest.get(group, {}).values():
            out["scene"][a["file"]] = a["size"]
    for name, a in manifest.get("units", {}).items():
        if a.get("file") and a.get("size"):
            out["scene"][a["file"]] = a["size"]
        sheets = a.get("sheets")
        if sheets:
            every = [*sheets["views"].values(), *(f for m in sheets["moves"].values() for f in m.values())]
            out[name] = {file: sheets["size"] for file in every}
    strips = [*manifest.get("effects", {}).values(), *manifest.get("projectiles", {}).values()]
    strips += [s[k] for s in manifest.get("statuses", {}).values() for k in ("normal", "boss")]
    out["effects"] = {s["file"]: s["size"] for s in strips}
    return {k: v for k, v in out.items() if v}


def frames(file, size):
    """The drawn part of each frame: its pixels, and where they start in the frame."""
    im = Image.open(ART / file).convert("RGBA")
    w, h = size
    for y in range(0, im.height - h + 1, h):
        for x in range(0, im.width - w + 1, w):
            frame = im.crop((x, y, x + w, y + h))
            box = frame.getchannel("A").getbbox() or (0, 0, 1, 1)
            yield frame.crop(box), box[0], box[1]


def save_small(im, path):
    """With a palette when that loses nothing, which is much smaller."""
    pixels = np.asarray(im).copy()
    pixels[pixels[..., 3] == 0] = 0
    colours, which = np.unique(pixels.reshape(-1, 4), axis=0, return_inverse=True)
    im = Image.fromarray(pixels, "RGBA")
    if len(colours) <= 256:
        im = Image.fromarray(which.reshape(pixels.shape[:2]).astype(np.uint8), "P")
        im.putpalette(colours[:, :3].tobytes())
        im.info["transparency"] = colours[:, 3].tobytes()
    im.save(path, optimize=True)


def pack(name, files):
    """Lays the frames out in rows, tallest first. Frames that look the same share a place."""
    cuts = {file: [] for file in files}
    places = {}
    for file, size in files.items():
        for part, dx, dy in frames(file, size):
            look = (part.size, part.tobytes())
            places.setdefault(look, part)
            cuts[file].append((look, dx, dy))
    x = y = tall = 0
    at = {}
    for look, part in sorted(places.items(), key=lambda p: (-p[1].height, -p[1].width)):
        if x + part.width > WIDTH:
            x, y, tall = 0, y + tall + GAP, 0
        at[look] = (x, y)
        x += part.width + GAP
        tall = max(tall, part.height)
    sheet = Image.new("RGBA", (WIDTH, y + tall))
    for look, spot in at.items():
        sheet.paste(places[look], spot)
    path = ART / "packed" / f"{name}.png"
    save_small(sheet, path)
    print(f"{name}: {len(files)} files, {sheet.width} x {sheet.height}, {path.stat().st_size // 1024} KB")
    return {file: {"from": digest(ART / file), "sheet": name, "size": list(files[file]),
                   "frames": [[*at[look], *look[0], dx, dy] for look, dx, dy in cut]} for file, cut in cuts.items()}


def main():
    manifest = json.loads((ART / "manifest.json").read_text())
    folder = ART / "packed"
    folder.mkdir(exist_ok=True)
    for old in folder.glob("*.png"):
        old.unlink()
    files = {}
    for name, some in wanted(manifest).items():
        files.update(pack(name, some))
    sheets = {p.stem: digest(p) for p in sorted(folder.glob("*.png"))}
    lines = ",\n".join(f"  {json.dumps(f)}: {json.dumps(e, separators=(',', ':'))}" for f, e in files.items())
    (ART / "packed.json").write_text(f'{{"sheets": {json.dumps(sheets)},\n"files": {{\n{lines}\n}}}}\n')


if __name__ == "__main__":
    main()
