import base64
import glob
import os
from PIL import Image, ImageDraw, ImageFont

ART_DIR = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/e1e6baef-6149-4765-ae72-0aa57d30b9ed"
ROOT = "/home/antigravity/project-love-fighter"
OUT_DIR = os.path.join(ROOT, "public", "portraits")
OUT_JS = os.path.join(ROOT, "src", "assets", "gangPortraits.js")
CONTACT_PATH = os.path.join(ART_DIR, "gang_contact_sheet.jpg")

IDS = [
    "kneipenschlaeger",
    "tuersteher",
    "fluchtfahrer",
    "harley_quinn",
    "john_cena",
    "john_wick",
    "cyber_arnie",
    "beatrix",
    "lara_croft",
    "chuck_norris",
    "ba_baracus",
    "rambo",
    "bud_spencer",
    "wednesday",
    "heisenberg_jr",
    "wade",
    "furiosa",
]

os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(os.path.dirname(OUT_JS), exist_ok=True)

entries = []
thumbs = []

for gid in IDS:
    matches = sorted(glob.glob(os.path.join(ART_DIR, f"gang_{gid}_*.jpg")) + glob.glob(os.path.join(ART_DIR, f"gang_{gid}_*.png")))
    if not matches:
        raise FileNotFoundError(f"Missing generated portrait for gang_{gid} in {ART_DIR}")
    src = matches[-1]
    img = Image.open(src).convert("RGB").resize((384, 384), Image.Resampling.LANCZOS)
    out_jpg = os.path.join(OUT_DIR, f"gang_{gid}.jpg")
    img.save(out_jpg, format="JPEG", quality=82, optimize=True)
    with open(out_jpg, "rb") as f:
        b64 = base64.b64encode(f.read()).decode("ascii")
    entries.append(f"  {gid}: 'data:image/jpeg;base64,{b64}',")
    thumbs.append((gid, img.resize((192, 192), Image.Resampling.LANCZOS)))
    print(f"Packed gang_{gid}.jpg ({os.path.getsize(out_jpg):,} bytes)")

with open(OUT_JS, "w", encoding="utf-8") as f:
    f.write("// Auto-generated Retro Pop-Art Gang Member Portraits (384x384 JPEG Data URIs)\n")
    f.write("export const GANG_PORTRAITS = {\n")
    f.write("\n".join(entries))
    f.write("\n};\n")

# Build 5x4 contact sheet for visual QA
cols, rows = 5, 4
cell_w, cell_h = 200, 224
sheet = Image.new("RGB", (cols * cell_w, rows * cell_h), (15, 23, 42))
draw = ImageDraw.Draw(sheet)
for idx, (gid, th) in enumerate(thumbs):
    cx = (idx % cols) * cell_w + 4
    cy = (idx // cols) * cell_h + 4
    sheet.paste(th, (cx, cy))
    draw.text((cx + 6, cy + 196), gid, fill=(254, 240, 138))
sheet.save(CONTACT_PATH, format="JPEG", quality=85)
print(f"\nWrote {OUT_JS} ({len(entries)} portraits) and contact sheet {CONTACT_PATH}")
