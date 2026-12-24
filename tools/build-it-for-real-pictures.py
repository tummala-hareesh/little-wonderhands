#!/usr/bin/env python3
"""Bring pictures into the Build it for Real pages.

    python3 tools/build-it-for-real-pictures.py          (needs Pillow; build time only)

Put them in tools/build-it-for-real/incoming/ai/ or tools/build-it-for-real/incoming/photo/ (local only, never committed), named by the spot they
fill: shape-friends-box-truck-main.png, shape-friends-box-truck-1.jpg ... Each becomes a small 4:3 copy in
build-it-for-real/pictures/. The copies carry no hidden details: phone photos often hold the place they were taken, and this
repository is public. The originals are never changed.
"""
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
SIZE = (1200, 900)
TYPES = {".png", ".jpg", ".jpeg", ".webp"}


def convert(src: Path, dest: Path) -> None:
    with Image.open(src) as im:
        im = ImageOps.exif_transpose(im).convert("RGB")
        im = ImageOps.fit(im, SIZE, Image.LANCZOS)
    clean = Image.new("RGB", im.size)  # a fresh picture: only the pixels are carried over
    clean.paste(im)
    dest.parent.mkdir(parents=True, exist_ok=True)
    clean.save(dest, "WEBP", quality=80, method=6)


def main(incoming: Path = ROOT / "tools/build-it-for-real/incoming", out: Path = ROOT / "build-it-for-real/pictures") -> int:
    known = set(subprocess.run(["node", "-e", "require('./tools/build-it-for-real.js').games().forEach(g=>g.projects.forEach(p=>"
        "['main',...p.steps.keys()].forEach(s=>console.log(p.key+'-'+(s==='main'?s:s+1)))))"],
        cwd=ROOT, check=True, capture_output=True, text=True).stdout.split())
    done = bad = 0
    for kind in ("ai", "photo"):
        for src in sorted((incoming / kind).glob("*")):
            if src.name.startswith("."):
                continue
            if src.suffix.lower() not in TYPES or src.stem not in known:
                print(f"skipped {kind}/{src.name}: " + ("not a .png, .jpg or .webp" if src.suffix.lower() not in TYPES else "no spot has that name"))
                bad += 1
                continue
            convert(src, out / f"{src.stem}.{kind}.webp")
            done += 1
    print(f"{done} pictures ready, {bad} skipped. Now run: node tools/build-it-for-real.js")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(*(Path(a) for a in sys.argv[1:3])))
