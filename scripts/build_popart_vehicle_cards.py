#!/usr/bin/env python3
"""
Project Love Fighter v3.11 — Uniform Pop-Art Vehicle Preview Card Generator

Produces 23 identical 800x450 (16:9) Comic / Pop-Art WebP preview cards in
public/assets/vehicles/<id>.webp (NO text burned in!):
  - Uses the 21 unique uploaded PNGs from Drive
  - Uses fresh Blender EEVEE 3/4 transparent renders for the 2 GLBs missing unique PNGs:
      * renault_logan (Drive's Renault Logan 2004.png was a byte-identical copy of Fairheaven LT '80.png)
      * jaguar_xe_2020 (no own PNG in Drive)
  - Fits a quadratic vignette background model to outer border pixels + Sobel gradient
    barrier flood-fill for clean subject cutouts (with special mask for Porsche GT3 RS 'HD' corner mark)
  - Applies consistent Pop-Art grading (vibrant saturation, gentle cel-posterize blended with
    original detail so decals remain sharp, dark comic ink outer contour + crisp subtle inner lines)
  - Centers every vehicle uniformly on a dark midnight-navy + warm amber halftone studio backdrop.
"""

import os
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter
from scipy import ndimage

SRC_DIR = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/e1e6baef-6149-4765-ae72-0aa57d30b9ed/scratch/drive_vehicles"
RENDERED_FALLBACK_DIR = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/e1e6baef-6149-4765-ae72-0aa57d30b9ed/scratch/missing_png_renders"
OUT_DIR = "/home/antigravity/project-love-fighter/public/assets/vehicles"
SCRATCH_DIR = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/e1e6baef-6149-4765-ae72-0aa57d30b9ed/scratch"

CARD_W, CARD_H = 800, 450

VEHICLE_PNG_MAP = [
    ("suzuki_carry",          os.path.join(SRC_DIR, "Suzuki Carry Minivan.png"),          "auto"),
    ("renault_logan",         os.path.join(RENDERED_FALLBACK_DIR, "renault_logan.png"),   "rgba"),
    ("hyundai_pony",          os.path.join(SRC_DIR, "Hyundai Pony Sedan.png"),            "auto"),
    ("vw_beetle",             os.path.join(SRC_DIR, "VW Beetle.png"),                     "auto"),
    ("fiat_punto_gt",         os.path.join(SRC_DIR, "Fiat Punto GT.png"),                 "auto"),
    ("vw_golf_gti",           os.path.join(SRC_DIR, "Volkswagen Golf GTI.png"),           "auto"),
    ("mini_jcw",              os.path.join(SRC_DIR, "Mini John Cooper.png"),              "auto"),
    ("bmw_315_da2",           os.path.join(SRC_DIR, "BMW 31 DA2.png"),                    "auto"),
    ("fairheaven_lt80",       os.path.join(SRC_DIR, "Fairheaven LT '80.png"),             "auto"),
    ("mercedes_lp608",        os.path.join(SRC_DIR, "Mercedes Benz LP 608.png"),          "auto"),
    ("toyota_land_cruiser",   os.path.join(SRC_DIR, "Toyota Land Cruiser.png"),           "auto"),
    ("honda_integra",         os.path.join(SRC_DIR, "Honda Integra.png"),                 "auto"),
    ("bmw_e36_m3",            os.path.join(SRC_DIR, "BMW E36 M3.png"),                    "auto"),
    ("jaguar_xe_2020",        os.path.join(RENDERED_FALLBACK_DIR, "jaguar_xe_2020.png"),  "rgba"),
    ("mustang_fastback",      os.path.join(SRC_DIR, "Mustang Fastback.png"),              "auto"),
    ("mazda_rx7_fd",          os.path.join(SRC_DIR, "Mazda RX-7 FD.png"),                 "auto"),
    ("hotrod",                os.path.join(SRC_DIR, "Hotrod.png"),                        "auto"),
    ("bmw_e38_cyber",         os.path.join(SRC_DIR, "BMW e38 Cyberbody.png"),             "auto"),
    ("jaguar_project_xe",     os.path.join(SRC_DIR, "Jaguar Project XE.png"),             "auto"),
    ("jaguar_xe_sv_p8",       os.path.join(SRC_DIR, "Jaguar XE SV Project 8.png"),        "auto"),
    ("porsche_gt3_rs",        os.path.join(SRC_DIR, "Porsche GT3 RS.png"),                "auto"),
    ("lamborghini_diablo_sv", os.path.join(SRC_DIR, "Lamborghini Diablo SV Coupe.png"),   "auto"),
    ("hoonicorn_v2",          os.path.join(SRC_DIR, "Hoonicorn V2.png"),                  "auto"),
]

# Per-car threshold tweak for white-on-light or dark-on-dark studio screenshots
BG_THRESH_OVERRIDE = {
    "porsche_gt3_rs": (26.0, 20.0),
    "jaguar_xe_sv_p8": (20.0, 16.0),
    "fairheaven_lt80": (22.0, 15.0),
    "vw_beetle": (28.0, 18.0),
    "bmw_e38_cyber": (24.0, 16.0),
    "suzuki_carry": (24.0, 16.0),
    "hyundai_pony": (24.0, 16.0),
    "mini_jcw": (24.0, 18.0),
}

def extract_cutout_rgba(im_pil, vid, mode="auto"):
    rgba = im_pil.convert("RGBA")
    arr = np.array(rgba, dtype=np.float32)
    h, w = arr.shape[:2]

    # Direct alpha channel if rendered transparent or already has real transparency
    if mode == "rgba" or np.mean(arr[:, :, 3] < 200) > 0.10:
        out = rgba
        a = arr[:, :, 3]
        ys, xs = np.where(a > 24)
        if len(xs) > 0:
            x0, x1 = max(0, xs.min() - 4), min(w, xs.max() + 5)
            y0, y1 = max(0, ys.min() - 4), min(h, ys.max() + 5)
            return out.crop((x0, y0, x1, y1))
        return out

    rgb = arr[:, :, :3]
    # Remove tiny 'HD' watermark in bottom-right corner of Porsche GT3 RS.png
    if vid == "porsche_gt3_rs":
        bg_sample = np.median(rgb[-40:, -120:-50].reshape(-1, 3), axis=0)
        rgb[h - 30:, w - 50:] = bg_sample

    # Fit smooth 2D quadratic background surface B(x, y) to 14px outer border frame
    b = 14
    mask_border = np.zeros((h, w), dtype=bool)
    mask_border[:b, :] = True
    mask_border[-b:, :] = True
    mask_border[:, :b] = True
    mask_border[:, -b:] = True
    # Avoid bottom center in case a shadow touches the edge
    mask_border[-b:, int(w * 0.2):int(w * 0.8)] = False

    ys_b, xs_b = np.where(mask_border)
    xn = (xs_b / float(w)) * 2.0 - 1.0
    yn = (ys_b / float(h)) * 2.0 - 1.0
    A = np.stack([np.ones_like(xn), xn, yn, xn * xn, xn * yn, yn * yn], axis=1)
    yy, xx = np.mgrid[0:h, 0:w]
    xxn = (xx / float(w)) * 2.0 - 1.0
    yyn = (yy / float(h)) * 2.0 - 1.0
    A_full = np.stack([
        np.ones_like(xxn), xxn, yyn, xxn * xxn, xxn * yyn, yyn * yyn
    ], axis=-1)

    bg_est = np.zeros_like(rgb)
    for ch in range(3):
        vals = rgb[ys_b, xs_b, ch]
        coef, *_ = np.linalg.lstsq(A, vals, rcond=None)
        bg_est[:, :, ch] = np.clip(A_full @ coef, 0, 255)

    # Color distance from fitted studio background
    diff = np.linalg.norm(rgb - bg_est, axis=2)

    # Sobel edge magnitude acts as a barrier so flood-fill doesn't bleed into white hoods/roofs
    gray = 0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2]
    gx = ndimage.sobel(gray, axis=1)
    gy = ndimage.sobel(gray, axis=0)
    grad = np.hypot(gx, gy) / 4.0

    # Check if background is bright studio white vs dark studio grey
    bg_luma = float(np.median(0.299 * bg_est[mask_border, 0] + 0.587 * bg_est[mask_border, 1] + 0.114 * bg_est[mask_border, 2]))
    c_thr, g_thr = BG_THRESH_OVERRIDE.get(vid, (25.0, 17.0))

    # Candidate background pixels: close to smooth studio background AND low edge gradient
    bg_cand = (diff < c_thr) & (grad < g_thr)

    chroma = np.max(rgb, axis=2) - np.min(rgb, axis=2)
    if vid == "mini_jcw":
        # Fake PNG checkerboard background: pure achromatic tiles of RGB(204,204,204) and RGB(255,255,255)
        is_chk_white = (chroma <= 4.0) & (gray >= 246.0)
        is_chk_grey = (chroma <= 4.0) & (gray >= 196.0) & (gray <= 212.0)
        bg_cand = is_chk_white | is_chk_grey
    elif vid in {"vw_golf_gti", "hyundai_pony", "mustang_fastback", "jaguar_project_xe", "lamborghini_diablo_sv"}:
        # Smooth achromatic grey studio corners rising to a bright neutral spotlight dome
        border_chroma_p90 = float(np.percentile(chroma[mask_border], 90))
        min_border_luma = float(np.percentile(gray[mask_border], 5))
        if border_chroma_p90 <= 10.0:
            neutral_grad_thr = 11.5 if vid in {"vw_golf_gti", "lamborghini_diablo_sv"} else 13.5
            neutral_studio = (chroma <= 9.5) & (gray >= min_border_luma - 22.0) & (grad < neutral_grad_thr)
            bg_cand = bg_cand | neutral_studio

    # Also drop soft diffuse floor shadows (same hue/low saturation, strictly darker than background on light studios)
    if bg_luma > 140 and vid != "mini_jcw":
        luma = gray
        soft_shadow = (luma < bg_luma - 8) & (luma > bg_luma - 62) & (chroma < 18) & (grad < 12) & (yy > int(h * 0.62))
        bg_cand = bg_cand | soft_shadow
    elif bg_luma < 45:
        luma = gray
        soft_shadow = (luma < 14) & (diff < 22) & (grad < 10)
        bg_cand = bg_cand | soft_shadow

    # Flood-fill background strictly from border pixels
    labeled, _ = ndimage.label(bg_cand)
    border_labels = np.unique(np.concatenate([
        labeled[0, :], labeled[-1, :], labeled[:, 0], labeled[:, -1]
    ]))
    border_labels = border_labels[border_labels != 0]
    bg_mask = np.isin(labeled, border_labels)

    fg_mask = ~bg_mask
    # Keep largest connected foreground component + close tiny interior pinholes
    fg_labeled, num_fg = ndimage.label(fg_mask)
    if num_fg > 0:
        sizes = ndimage.sum(fg_mask, fg_labeled, range(1, num_fg + 1))
        keep_lbl = int(np.argmax(sizes)) + 1
        fg_mask = fg_labeled == keep_lbl
    fg_mask = ndimage.binary_fill_holes(fg_mask)
    # Remove 1px stray dust whiskers and smooth edge slightly
    fg_mask = ndimage.binary_opening(fg_mask, iterations=1)
    fg_alpha = ndimage.gaussian_filter(fg_mask.astype(np.float32), sigma=0.95)
    fg_alpha = np.clip((fg_alpha - 0.18) / 0.64, 0.0, 1.0)

    out_arr = np.zeros((h, w, 4), dtype=np.uint8)
    out_arr[:, :, :3] = np.clip(rgb, 0, 255).astype(np.uint8)
    out_arr[:, :, 3] = (fg_alpha * 255.0).astype(np.uint8)

    # Trim tight bounding box to solid car alpha > 80 (excludes faint bottom shadow tails)
    ys, xs = np.where(fg_alpha > 0.35)
    if len(xs) == 0:
        return rgba
    x0, x1 = max(0, xs.min() - 6), min(w, xs.max() + 7)
    y0, y1 = max(0, ys.min() - 6), min(h, ys.max() + 7)
    return Image.fromarray(out_arr, mode="RGBA").crop((x0, y0, x1, y1))

def make_popart_backdrop():
    # Dark midnight-navy radial studio glow matching Project Love Fighter UI (#0b1220 -> #1d2d47)
    yy, xx = np.mgrid[0:CARD_H, 0:CARD_W].astype(np.float32)
    nx = (xx - CARD_W * 0.5) / (CARD_W * 0.52)
    ny = (yy - CARD_H * 0.44) / (CARD_H * 0.62)
    r = np.hypot(nx, ny)
    glow = np.clip(1.0 - r * 0.85, 0.0, 1.0) ** 1.4

    # Base navy gradient
    bg = np.zeros((CARD_H, CARD_W, 3), dtype=np.float32)
    c_edge = np.array([10, 16, 28], dtype=np.float32)
    c_mid  = np.array([30, 48, 76], dtype=np.float32)
    for ch in range(3):
        bg[:, :, ch] = c_edge[ch] + (c_mid[ch] - c_edge[ch]) * glow

    # Warm amber/orange Pop-Art rim glow behind the car
    r_amb = np.hypot((xx - CARD_W * 0.52) / 310.0, (yy - CARD_H * 0.58) / 185.0)
    amb_g = np.clip(1.0 - r_amb, 0.0, 1.0) ** 2.1 * 0.34
    c_amb = np.array([249, 154, 28], dtype=np.float32)
    bg = bg * (1.0 - amb_g[:, :, None]) + c_amb[None, None, :] * amb_g[:, :, None]

    # Subtle diagonal Ben-Day halftone dot pattern
    dot_step = 18.0
    gx = (xx % dot_step) - dot_step * 0.5
    gy = ((yy + (xx // dot_step) * (dot_step * 0.5)) % dot_step) - dot_step * 0.5
    d_dot = np.hypot(gx, gy)
    dot_strength = np.clip(1.0 - (yy / (CARD_H * 0.92)), 0.0, 1.0) * 0.62
    dot_rad = 1.6 + 2.1 * dot_strength
    dot_mask = np.clip(dot_rad - d_dot, 0.0, 1.0) * (0.06 + 0.08 * dot_strength)
    c_dot = np.array([251, 191, 36], dtype=np.float32)
    bg = bg * (1.0 - dot_mask[:, :, None]) + c_dot[None, None, :] * dot_mask[:, :, None]

    # Sleek dark comic floor strip below horizon y = 368
    floor_y = 368
    bg[floor_y:, :, :] = bg[floor_y:, :, :] * 0.52 + np.array([12, 18, 30], dtype=np.float32) * 0.48
    img = Image.fromarray(np.clip(bg, 0, 255).astype(np.uint8), mode="RGB").convert("RGBA")

    draw = ImageDraw.Draw(img)
    # Subtle warm gold horizon rule
    draw.rectangle((0, floor_y, CARD_W, floor_y + 2), fill=(245, 158, 11, 120))
    # Subtle dark inner vignette border to tie all 23 cards together
    draw.rectangle((0, 0, CARD_W - 1, CARD_H - 1), outline=(9, 13, 22, 230), width=4)
    return img

def stylize_popart_car(cutout_rgba):
    arr = np.array(cutout_rgba, dtype=np.uint8)
    alpha = arr[:, :, 3]
    rgb_img = Image.fromarray(arr[:, :, :3], mode="RGB")

    # Gentle edge-preserving smoothing + punchy Pop-Art saturation & contrast
    smooth = rgb_img.filter(ImageFilter.MedianFilter(size=3))
    rgb_sat = ImageEnhance.Color(smooth).enhance(1.30)
    rgb_con = ImageEnhance.Contrast(rgb_sat).enhance(1.14)
    rgb_brt = ImageEnhance.Brightness(rgb_con).enhance(1.05)

    # Blend 48% cel-posterized shading with 52% crisp original detail (keeps badges/liveries readable!)
    src_f = np.array(rgb_brt, dtype=np.float32)
    levels = 11.0
    post_f = np.round(src_f / (255.0 / levels)) * (255.0 / levels)
    blended = np.clip(src_f * 0.54 + post_f * 0.46, 0, 255)

    # Subtle internal dark comic ink lines from Sobel gradient
    gray = 0.299 * blended[:, :, 0] + 0.587 * blended[:, :, 1] + 0.114 * blended[:, :, 2]
    gx = ndimage.sobel(gray, axis=1)
    gy = ndimage.sobel(gray, axis=0)
    gmag = np.hypot(gx, gy) / 4.0
    ink_strength = np.clip((gmag - 18.0) / 34.0, 0.0, 0.62)
    ink_col = np.array([10, 14, 24], dtype=np.float32)
    blended = blended * (1.0 - ink_strength[:, :, None]) + ink_col[None, None, :] * ink_strength[:, :, None]

    out = np.zeros_like(arr)
    out[:, :, :3] = np.clip(blended, 0, 255).astype(np.uint8)
    out[:, :, 3] = alpha
    return Image.fromarray(out, mode="RGBA")

def compose_card(vid, src_path, mode, base_bg):
    im = Image.open(src_path)
    cutout = extract_cutout_rgba(im, vid, mode=mode)
    styled = stylize_popart_car(cutout)

    # Uniform scale into safe center frame (keeps top corner free for UI tags & zero bumper cropping!)
    max_w, max_h = 610, 286
    cw, ch = styled.size
    sc = min(max_w / max(1, cw), max_h / max(1, ch))
    nw = max(1, int(round(cw * sc)))
    nh = max(1, int(round(ch * sc)))
    resized = styled.resize((nw, nh), Image.Resampling.LANCZOS)

    # Center horizontally, tires resting cleanly on floor band y_bottom = 392
    x_pos = (CARD_W - nw) // 2
    y_pos = 390 - nh
    if y_pos < 64:
        y_pos = 64

    card = base_bg.copy()

    # Grounded soft elliptical tire contact shadow
    shadow_layer = Image.new("RGBA", (CARD_W, CARD_H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow_layer)
    sh_rx = int(nw * 0.46)
    sh_ry = max(14, int(nh * 0.085))
    sh_cy = min(CARD_H - 22, y_pos + nh - int(sh_ry * 0.45))
    sd.ellipse((CARD_W // 2 - sh_rx, sh_cy - sh_ry, CARD_W // 2 + sh_rx, sh_cy + sh_ry), fill=(5, 8, 16, 175))
    shadow_layer = shadow_layer.filter(ImageFilter.GaussianBlur(radius=9))
    card = Image.alpha_composite(card, shadow_layer)

    # Outer dark comic contour outline (3.5px #090d16) around the vehicle silhouette
    a_np = np.array(resized.split()[3], dtype=np.uint8) > 100
    dilated = ndimage.binary_dilation(a_np, iterations=4)
    outline_np = np.zeros((nh, nw, 4), dtype=np.uint8)
    outline_np[:, :, 0] = 9
    outline_np[:, :, 1] = 13
    outline_np[:, :, 2] = 22
    outline_np[:, :, 3] = (ndimage.gaussian_filter(dilated.astype(np.float32), sigma=0.7) * 245).astype(np.uint8)
    outline_img = Image.fromarray(outline_np, mode="RGBA")
    card.alpha_composite(outline_img, (x_pos, y_pos))

    # Crisp vehicle layer
    card.alpha_composite(resized, (x_pos, y_pos))

    # Save crisp 800x450 WebP card
    out_path = os.path.join(OUT_DIR, f"{vid}.webp")
    card.convert("RGB").save(out_path, format="WEBP", quality=90, method=6)
    return out_path, os.path.getsize(out_path) / 1024.0, (cw, ch), (nw, nh)

def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    only = None
    if "--only" in sys.argv:
        idx = sys.argv.index("--only")
        if idx + 1 < len(sys.argv):
            only = {s.strip() for s in sys.argv[idx + 1].split(",") if s.strip()}

    base_bg = make_popart_backdrop()
    for vid, src_path, mode in VEHICLE_PNG_MAP:
        if only and vid not in only:
            continue
        if not os.path.exists(src_path):
            print(f"SKIP missing: {vid} -> {src_path}")
            continue
        out_path, kb, crop_sz, fit_sz = compose_card(vid, src_path, mode, base_bg)
        print(f"OK card {vid:22s} | crop={str(crop_sz):11s} -> fit={str(fit_sz):10s} | {kb:5.1f} KB")

    # Build 23-card contact sheet for visual QA
    cols = 5
    cards = [vid for vid, _, _ in VEHICLE_PNG_MAP if os.path.exists(os.path.join(OUT_DIR, f"{vid}.webp"))]
    rows = (len(cards) + cols - 1) // cols
    tw, th = 320, 180
    sheet = Image.new("RGB", (cols * tw, rows * (th + 22)), (12, 16, 24))
    dr = ImageDraw.Draw(sheet)
    for i, vid in enumerate(cards):
        im = Image.open(os.path.join(OUT_DIR, f"{vid}.webp")).resize((tw, th), Image.Resampling.LANCZOS)
        x = (i % cols) * tw
        y = (i // cols) * (th + 22)
        sheet.paste(im, (x, y + 22))
        dr.text((x + 6, y + 4), vid, fill=(253, 224, 71))
    sheet_path = os.path.join(SCRATCH_DIR, "popart_cards_verify_sheet.png")
    sheet.save(sheet_path)
    print(f"SAVED contact sheet: {sheet_path} ({len(cards)} cards)")

if __name__ == "__main__":
    main()
