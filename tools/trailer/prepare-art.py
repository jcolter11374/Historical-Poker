"""Copies the paintings the trailer uses out of the original art folder, sized for a 1080p video.

    python3 tools/trailer/prepare-art.py /path/to/original/art

The originals are 2752 px wide (the game's own copies in public/art are 1600 to 1920, too
soft once the camera pushes in). Writes tools/trailer/public/art/<name>.jpg, 2200 px wide.
"""
import sys, os
from PIL import Image

NAMES = """title-screen montage-opening-1-ashcombe montage-opening-2-cheat montage-opening-3-deadwood
montage-opening-4-letters montage-opening-5-stranger montage-opening-6-today
painted-deck-title north-road-title gaming-house-title riverboat-title camp-title last-hand-title
back-room-title desert-classic-title cercle-title boardwalk-title boom-title big-o-title
last-table-title""".split()

src = sys.argv[1]
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'public', 'art')
os.makedirs(out, exist_ok=True)
for n in NAMES:
    im = Image.open(os.path.join(src, n + '.jpg')).convert('RGB')
    w = 2200
    im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    im.save(os.path.join(out, n + '.jpg'), quality=84, optimize=True)
    print(n, im.size)
