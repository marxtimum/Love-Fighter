#!/usr/bin/env python3
"""
Project Love Fighter v4.0 — 2D Pop-Art / Cartoon Top-Down Vehicle Illustrator
Generates all 47 bold 2D Pop-Art top-down vehicle sprites (22 models x paintVariants)
into `public/assets/vehicles/topdown/<id>_v<idx>.webp` + a visual QA contact sheet.

Calibration:
  - World scale in 2D mode: 1 tile = 10 m = 140 px -> 1 m = 14 px.
  - Each sprite covers `(targetLength + 2*PAD_M) x (targetWidth + 2*PAD_M)` meters,
    facing +X (right), baked at 3x HiDPI (`42 px/m`) via 4x supersampling (`168 px/m`).
  - Style: Bold black comic outer outlines, crisp drawn black interior ink lines
    (hood, windshield, A/B/C pillars, roof, trunk/bed/spoiler), flat saturated cel-shading
    (zero 3D Cycles gradients), and crisp white diagonal comic window glare streaks.
"""

import colorsys
import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "assets" / "vehicles" / "topdown"
CONTACT_PATH = Path(
    "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/"
    "351d65ac-fbe7-44a7-bfc4-cd400fc2114b/scratch/topdown_popart_contact_sheet.png"
)

PAD_M = 0.24
OUT_PX_PER_M = 42       # 3x retina of 14 px/m
SS = 4                  # 4x supersampling -> 168 px/m internal draw canvas
PPM = OUT_PX_PER_M * SS

INK = (9, 13, 22, 255)
GLASS_DARK = (15, 38, 66, 255)
GLASS_MID = (26, 72, 118, 255)
GLARE_WHITE = (255, 255, 255, 245)
GLARE_CYAN = (125, 211, 252, 235)
TIRE_DARK = (18, 22, 31, 255)
RIM_LIGHT = (226, 232, 240, 255)
HEADLIGHT = (254, 240, 138, 255)
TAILLIGHT = (239, 68, 68, 255)
TAIL_CORE = (254, 202, 202, 255)

# Exact 22 active vehicles & 47 paint variants matching src/core/vehicleRegistry.js
VEHICLES = [
    ("suzuki_carry", 3.48, 1.56, "#475569", ["#f1f5f9", "#60a5fa", "#facc15"]),
    ("renault_logan", 4.25, 1.76, "#334155", ["#cbd5e1", "#b91c1c", "#2563eb"]),
    ("hyundai_pony", 3.98, 1.66, "#cbd5e1", ["#2563eb", "#eab308", "#15803d"]),
    ("vw_beetle", 4.08, 1.58, "#1e293b", ["#f5efe6"]),
    ("fiat_punto_gt", 3.78, 1.66, "#111827", ["#dc2626", "#facc15", "#1e293b"]),
    ("vw_golf_gti", 3.82, 1.66, "#111827", ["#dc2626", "#f8fafc", "#16a34a"]),
    ("mini_jcw", 3.74, 1.72, "#f8fafc", ["#dc2626", "#166534", "#f1f5f9"]),
    ("bmw_315_da2", 3.45, 1.48, "#111827", ["#7f1d1d", "#1e293b", "#1e3a8a"]),
    ("fairheaven_lt80", 4.85, 1.88, "#e2e8f0", ["#881337", "#1d4ed8", "#d6c3a5"]),
    ("mercedes_lp608", 5.80, 2.18, "#334155", ["#ea580c", "#15803d", "#2563eb"]),
    ("toyota_land_cruiser", 4.88, 1.98, "#1e293b", ["#e2e8f0"]),
    ("honda_integra", 4.52, 1.76, "#dc2626", ["#f8fafc", "#dc2626", "#1e293b"]),
    ("bmw_e36_m3", 4.46, 1.78, "#0f172a", ["#2563eb", "#facc15", "#6d28d9"]),
    ("mustang_fastback", 4.72, 1.88, "#111827", ["#475569", "#14532d"]),
    ("mazda_rx7_fd", 4.32, 1.78, "#111827", ["#eab308", "#dc2626", "#2563eb"]),
    ("hotrod", 4.18, 1.96, "#f59e0b", ["#b91c1c"]),
    ("bmw_e38_cyber", 4.92, 2.02, "#a3e635", ["#e2e8f0"]),
    ("jaguar_project_xe", 4.71, 1.96, "#facc15", ["#1e293b"]),
    ("jaguar_xe_sv_p8", 4.71, 1.96, "#111827", ["#ea580c"]),
    ("porsche_gt3_rs", 4.57, 1.98, "#dc2626", ["#f8fafc"]),
    ("lamborghini_diablo_sv", 4.48, 2.04, "#111827", ["#facc15"]),
    ("hoonicorn_v2", 4.76, 2.04, "#f43f5e", ["#111827"]),
]


def hex_to_rgb(h: str):
    s = h.lstrip("#")
    return tuple(int(s[i : i + 2], 16) for i in (0, 2, 4))


def popart_palette(hex_color: str):
    """Produces flat saturated Pop-Art cel-shading triplets: (base, highlight, shadow)."""
    r, g, b = [c / 255.0 for c in hex_to_rgb(hex_color)]
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    # Boost saturation for non-neutral colors so they pop in 2D comic view
    if s > 0.12:
        s = min(0.96, s * 1.18 + 0.08)
        l = max(0.18, min(0.86, l))
    base = tuple(int(round(x * 255)) for x in colorsys.hls_to_rgb(h, l, s)) + (255,)
    hi_l = min(0.96, l + (0.15 if l < 0.78 else 0.07))
    sh_l = max(0.08, l - (0.16 if l > 0.24 else 0.08))
    hi = tuple(int(round(x * 255)) for x in colorsys.hls_to_rgb(h, hi_l, max(0.0, s * 0.9))) + (255,)
    sh = tuple(int(round(x * 255)) for x in colorsys.hls_to_rgb(h, sh_l, min(1.0, s * 1.05))) + (255,)
    return base, hi, sh


class CanvasM:
    """Meter-space Pop-Art vector drawing helper centered at (0,0), +X forward, +Y right."""

    def __init__(self, length_m: float, width_m: float):
        self.L = length_m
        self.W = width_m
        self.total_w_m = length_m + 2 * PAD_M
        self.total_h_m = width_m + 2 * PAD_M
        self.pw = max(16, int(round(self.total_w_m * PPM)))
        self.ph = max(16, int(round(self.total_h_m * PPM)))
        self.cx = self.pw * 0.5
        self.cy = self.ph * 0.5
        self.img = Image.new("RGBA", (self.pw, self.ph), (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.img)

    def pt(self, xm: float, ym: float):
        return (self.cx + xm * PPM, self.cy + ym * PPM)

    def pts(self, coords):
        return [self.pt(x, y) for x, y in coords]

    def px(self, m: float) -> int:
        return max(1, int(round(m * PPM)))

    def box(self, x0: float, y0: float, x1: float, y1: float):
        p0 = self.pt(min(x0, x1), min(y0, y1))
        p1 = self.pt(max(x0, x1), max(y0, y1))
        return [p0[0], p0[1], p1[0], p1[1]]

    def rrect(self, x0, y0, x1, y1, r_m, fill=None, outline=INK, lw_m=0.095):
        self.d.rounded_rectangle(
            self.box(x0, y0, x1, y1),
            radius=self.px(r_m),
            fill=fill,
            outline=outline,
            width=self.px(lw_m) if outline else 0,
        )

    def poly(self, coords, fill=None, outline=INK, lw_m=0.095):
        p = self.pts(coords)
        if fill is not None:
            self.d.polygon(p, fill=fill)
        if outline is not None:
            lw = self.px(lw_m)
            self.d.line(p + [p[0]], fill=outline, width=lw, joint="curve")
            r = max(1, lw // 2)
            for vx, vy in p:
                self.d.ellipse([vx - r, vy - r, vx + r, vy + r], fill=outline)

    def line(self, coords, color=INK, lw_m=0.085):
        p = self.pts(coords)
        lw = self.px(lw_m)
        self.d.line(p, fill=color, width=lw, joint="curve")

    def circle(self, xm, ym, rm, fill=None, outline=INK, lw_m=0.085):
        self.d.ellipse(
            self.box(xm - rm, ym - rm, xm + rm, ym + rm),
            fill=fill,
            outline=outline,
            width=self.px(lw_m) if outline else 0,
        )

    def finalize_webp(self, out_path: Path):
        out_w = max(8, int(round(self.total_w_m * OUT_PX_PER_M)))
        out_h = max(8, int(round(self.total_h_m * OUT_PX_PER_M)))
        small = self.img.resize((out_w, out_h), Image.Resampling.LANCZOS)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        small.save(out_path, "WEBP", quality=95, method=6)
        return small


def make_hull_polygon(vid: str, hl: float, hw: float):
    """Returns distinct outer silhouette polygon in meters for each vehicle archetype."""
    if vid == "vw_beetle":
        # Classic curvy Beetle silhouette: rounded narrower nose & tail, flared arches
        pts = []
        steps = 36
        for i in range(steps):
            a = (i / steps) * math.tau
            ca, sa = math.cos(a), math.sin(a)
            x = hl * (0.94 * ca + 0.06 * math.cos(3 * a))
            arch = 1.0 + 0.10 * (ca * ca) - 0.18 * max(0.0, ca) ** 3
            y = hw * 0.94 * sa * arch
            pts.append((x, y))
        return pts
    if vid == "bmw_315_da2":
        # Narrow vintage 1929 body tub (fenders & running boards drawn separately!)
        return [
            (-hl * 0.90, -hw * 0.64),
            (hl * 0.25, -hw * 0.62),
            (hl * 0.88, -hw * 0.44),
            (hl * 0.94, 0.0),
            (hl * 0.88, hw * 0.44),
            (hl * 0.25, hw * 0.62),
            (-hl * 0.90, hw * 0.64),
        ]
    if vid == "hotrod":
        # Tapered open-wheel hotrod body: wide rear cab, narrow open V8 nose
        return [
            (-hl * 0.92, -hw * 0.78),
            (-hl * 0.08, -hw * 0.74),
            (hl * 0.18, -hw * 0.46),
            (hl * 0.88, -hw * 0.36),
            (hl * 0.95, 0.0),
            (hl * 0.88, hw * 0.36),
            (hl * 0.18, hw * 0.46),
            (-hl * 0.08, hw * 0.74),
            (-hl * 0.92, hw * 0.78),
        ]
    if vid == "lamborghini_diablo_sv":
        # Sharp wide Italian V12 wedge
        return [
            (-hl * 0.96, -hw * 0.94),
            (-hl * 0.22, -hw * 0.98),
            (hl * 0.42, -hw * 0.90),
            (hl * 0.92, -hw * 0.68),
            (hl * 0.99, -hw * 0.34),
            (hl * 0.99, hw * 0.34),
            (hl * 0.92, hw * 0.68),
            (hl * 0.42, hw * 0.90),
            (-hl * 0.22, hw * 0.98),
            (-hl * 0.96, hw * 0.94),
        ]
    if vid in ("porsche_gt3_rs", "mazda_rx7_fd"):
        # Curvy sports coupe with muscular rear haunches & rounded nose
        return [
            (-hl * 0.94, -hw * 0.84),
            (-hl * 0.52, -hw * 0.98),
            (-hl * 0.05, -hw * 0.90),
            (hl * 0.52, -hw * 0.92),
            (hl * 0.88, -hw * 0.72),
            (hl * 0.98, -hw * 0.32),
            (hl * 0.98, hw * 0.32),
            (hl * 0.88, hw * 0.72),
            (hl * 0.52, hw * 0.92),
            (-hl * 0.05, hw * 0.90),
            (-hl * 0.52, hw * 0.98),
            (-hl * 0.94, hw * 0.84),
        ]
    if vid in ("hoonicorn_v2", "mustang_fastback", "bmw_e38_cyber", "jaguar_project_xe", "jaguar_xe_sv_p8"):
        # Aggressive widebody muscle / track sedan
        flare = 0.99 if vid in ("hoonicorn_v2", "bmw_e38_cyber") else 0.95
        return [
            (-hl * 0.96, -hw * 0.88),
            (-hl * 0.56, -hw * flare),
            (-hl * 0.10, -hw * 0.90),
            (hl * 0.48, -hw * flare),
            (hl * 0.92, -hw * 0.82),
            (hl * 0.98, -hw * 0.48),
            (hl * 0.98, hw * 0.48),
            (hl * 0.92, hw * 0.82),
            (hl * 0.48, hw * flare),
            (-hl * 0.10, hw * 0.90),
            (-hl * 0.56, hw * flare),
            (-hl * 0.96, hw * 0.88),
        ]
    if vid in ("suzuki_carry", "mercedes_lp608", "toyota_land_cruiser", "fairheaven_lt80"):
        # Boxy van / truck / SUV / US cruiser
        chamfer = 0.10 if vid == "mercedes_lp608" else 0.16
        return [
            (-hl * 0.97, -hw * 0.86),
            (-hl * (0.97 - chamfer * 0.4), -hw * 0.95),
            (hl * (0.97 - chamfer), -hw * 0.95),
            (hl * 0.98, -hw * 0.72),
            (hl * 0.98, hw * 0.72),
            (hl * (0.97 - chamfer), hw * 0.95),
            (-hl * (0.97 - chamfer * 0.4), hw * 0.95),
            (-hl * 0.97, hw * 0.86),
        ]
    # Compact & sporty hatchbacks / sedans
    return [
        (-hl * 0.95, -hw * 0.82),
        (-hl * 0.84, -hw * 0.94),
        (hl * 0.76, -hw * 0.94),
        (hl * 0.94, -hw * 0.72),
        (hl * 0.98, -hw * 0.36),
        (hl * 0.98, hw * 0.36),
        (hl * 0.94, hw * 0.72),
        (hl * 0.76, hw * 0.94),
        (-hl * 0.84, hw * 0.94),
        (-hl * 0.95, hw * 0.82),
    ]


def draw_glass_with_comic_glare(c: CanvasM, poly_pts, dual_streak=True):
    """Draws cel-shaded dark comic glass with bold white diagonal Pop-Art glare streaks."""
    c.poly(poly_pts, fill=GLASS_DARK, outline=INK, lw_m=0.085)
    xs = [p[0] for p in poly_pts]
    ys = [p[1] for p in poly_pts]
    x0, x1 = min(xs), max(xs)
    y0, y1 = min(ys), max(ys)
    dx = x1 - x0
    dy = y1 - y0
    if dx < 0.18 or dy < 0.25:
        return
    # Inner lighter cel-band on upper glass half
    inner = [
        (x0 + dx * 0.12, y0 + dy * 0.10),
        (x1 - dx * 0.12, y0 + dy * 0.12),
        (x1 - dx * 0.16, y0 + dy * 0.44),
        (x0 + dx * 0.16, y0 + dy * 0.42),
    ]
    c.poly(inner, fill=GLASS_MID, outline=None)
    # Crisp white diagonal comic glare slash
    s1 = [
        (x0 + dx * 0.20, y0 + dy * 0.14),
        (x0 + dx * 0.42, y0 + dy * 0.14),
        (x0 + dx * 0.72, y1 - dy * 0.16),
        (x0 + dx * 0.50, y1 - dy * 0.16),
    ]
    c.poly(s1, fill=GLARE_WHITE, outline=None)
    if dual_streak:
        s2 = [
            (x0 + dx * 0.52, y0 + dy * 0.15),
            (x0 + dx * 0.63, y0 + dy * 0.15),
            (x0 + dx * 0.86, y1 - dy * 0.22),
            (x0 + dx * 0.75, y1 - dy * 0.22),
        ]
        c.poly(s2, fill=GLARE_CYAN, outline=None)
    # Re-stroke crisp black glass frame over glare edges
    c.poly(poly_pts, fill=None, outline=INK, lw_m=0.085)


def draw_wheels(c: CanvasM, vid: str, hl: float, hw: float, rim_color=RIM_LIGHT):
    if vid == "hotrod":
        # Open-wheel hotrod: fat rear slicks, skinny front tires outside narrow nose
        specs = [
            (-hl * 0.58, -hw * 0.86, 0.42, 0.24),
            (-hl * 0.58, hw * 0.86, 0.42, 0.24),
            (hl * 0.66, -hw * 0.66, 0.34, 0.16),
            (hl * 0.66, hw * 0.66, 0.34, 0.16),
        ]
    elif vid == "mercedes_lp608":
        specs = [
            (-hl * 0.55, -hw * 0.94, 0.46, 0.20),
            (-hl * 0.55, hw * 0.94, 0.46, 0.20),
            (hl * 0.58, -hw * 0.94, 0.44, 0.19),
            (hl * 0.58, hw * 0.94, 0.44, 0.19),
        ]
    else:
        fx = hl * (0.60 if vid != "suzuki_carry" else 0.56)
        rx = -hl * 0.58
        wy = hw * 0.93
        wl = 0.36 if hl > 2.1 else 0.31
        ww = 0.16
        specs = [
            (rx, -wy, wl, ww),
            (rx, wy, wl, ww),
            (fx, -wy, wl, ww),
            (fx, wy, wl, ww),
        ]
    for wx, wy, wl, ww in specs:
        c.rrect(wx - wl, wy - ww, wx + wl, wy + ww, 0.07, fill=TIRE_DARK, outline=INK, lw_m=0.085)
        ry = wy - ww * 0.35 if wy < 0 else wy + ww * 0.35
        c.rrect(wx - wl * 0.55, ry - 0.035, wx + wl * 0.55, ry + 0.035, 0.02, fill=rim_color, outline=None)


def build_single_sprite(vid: str, length_m: float, width_m: float, accent_hex: str, paint_hex: str, out_path: Path):
    c = CanvasM(length_m, width_m)
    hl = length_m * 0.5
    hw = width_m * 0.5
    base, hi, sh = popart_palette(paint_hex)
    acc_base, acc_hi, _ = popart_palette(accent_hex)

    # 1. Protruding Cartoon Tires
    rim_col = (250, 204, 21, 255) if vid in ("lamborghini_diablo_sv", "jaguar_project_xe", "hotrod") else RIM_LIGHT
    draw_wheels(c, vid, hl, hw, rim_col)

    # 2. Special Under-Body Elements (1929 swooping fenders & running boards for BMW 3/15 DA2)
    if vid == "bmw_315_da2":
        fender_col = (17, 24, 39, 255)
        for sgn in (-1, 1):
            c.rrect(-hl * 0.92, sgn * hw * 0.56, hl * 0.92, sgn * hw * 0.95, 0.14, fill=fender_col, outline=INK, lw_m=0.095)
            # Vintage spare tire at rear
        c.rrect(-hl * 1.00, -hw * 0.34, -hl * 0.84, hw * 0.34, 0.09, fill=TIRE_DARK, outline=INK, lw_m=0.09)

    # 3. Main Hull with Flat Cel-Shading (Base + Hard Upper Highlight Band + Hard Lower Shadow Band)
    if vid == "mercedes_lp608":
        # Distinct 2-part truck silhouette: Ribbed Kipper Dump Bed (-X) + Rounded Cab (+X)
        bed_x0, bed_x1 = -hl * 0.96, hl * 0.26
        cab_x0, cab_x1 = hl * 0.30, hl * 0.97
        # Steel Dump Bed
        bed_col = (71, 85, 105, 255)
        bed_hi = (148, 163, 184, 255)
        bed_sh = (30, 41, 59, 255)
        c.rrect(bed_x0, -hw * 0.95, bed_x1, hw * 0.95, 0.12, fill=bed_col, outline=INK, lw_m=0.13)
        c.rrect(bed_x0 + 0.16, -hw * 0.80, bed_x1 - 0.16, hw * 0.80, 0.07, fill=bed_sh, outline=INK, lw_m=0.08)
        c.rrect(bed_x0 + 0.22, -hw * 0.72, bed_x1 - 0.22, -hw * 0.25, 0.04, fill=bed_col, outline=None)
        # Ribbed dump-bed cross-beams
        for rx in (-0.75, -0.45, -0.15, 0.12):
            xm = hl * rx
            c.rrect(xm - 0.07, -hw * 0.92, xm + 0.07, hw * 0.92, 0.02, fill=bed_hi, outline=INK, lw_m=0.065)
        # Cab-over-engine Rounded Front Cab
        c.rrect(cab_x0, -hw * 0.92, cab_x1, hw * 0.92, 0.24, fill=base, outline=INK, lw_m=0.13)
        c.rrect(cab_x0 + 0.10, -hw * 0.86, cab_x1 - 0.12, -hw * 0.45, 0.10, fill=hi, outline=None)
        c.rrect(cab_x0 + 0.10, hw * 0.45, cab_x1 - 0.12, hw * 0.86, 0.10, fill=sh, outline=None)
        c.rrect(cab_x0, -hw * 0.92, cab_x1, hw * 0.92, 0.24, fill=None, outline=INK, lw_m=0.13)
        # Wide truck windshield & cab roof
        ws = [
            (hl * 0.64, -hw * 0.76),
            (hl * 0.88, -hw * 0.68),
            (hl * 0.88, hw * 0.68),
            (hl * 0.64, hw * 0.76),
        ]
        draw_glass_with_comic_glare(c, ws)
        c.rrect(hl * 0.35, -hw * 0.74, hl * 0.62, hw * 0.74, 0.10, fill=base, outline=INK, lw_m=0.085)
        # Roof hatch
        c.rrect(hl * 0.43, -hw * 0.28, hl * 0.55, hw * 0.28, 0.04, fill=hi, outline=INK, lw_m=0.065)
    else:
        hull = make_hull_polygon(vid, hl, hw)
        c.poly(hull, fill=base, outline=None)

        # Flat Cel-Shading Bands (Clipped via shrunk upper/lower strips, then re-outlined!)
        band_x0 = -hl * 0.84
        band_x1 = hl * 0.84
        band_y = hw * (0.54 if vid == "bmw_315_da2" else 0.80)
        c.poly(
            [
                (band_x0, -band_y),
                (band_x1, -band_y * 0.82),
                (band_x1, -band_y * 0.42),
                (band_x0, -band_y * 0.46),
            ],
            fill=hi,
            outline=None,
        )
        c.poly(
            [
                (band_x0, band_y * 0.46),
                (band_x1, band_y * 0.42),
                (band_x1, band_y * 0.82),
                (band_x0, band_y),
            ],
            fill=sh,
            outline=None,
        )

        # Model-Specific Pop-Art Liveries, Stripes & Mechanical Details BEFORE Cabin
        if vid == "vw_beetle":
            # Herbie #53 red/white/blue Pop-Art racing stripe + #53 circle disc on hood
            c.rrect(-hl * 0.88, -0.15, hl * 0.88, -0.05, 0.02, fill=(220, 38, 38, 255), outline=INK, lw_m=0.045)
            c.rrect(-hl * 0.88, 0.03, hl * 0.88, 0.16, 0.02, fill=(37, 99, 235, 255), outline=INK, lw_m=0.045)
            c.circle(hl * 0.54, 0.0, 0.28, fill=(255, 255, 255, 255), outline=INK, lw_m=0.07)
            # Crisp curved Beetle hood & fender seams
            c.line([(hl * 0.22, -hw * 0.52), (hl * 0.84, -hw * 0.30)], INK, 0.075)
            c.line([(hl * 0.22, hw * 0.52), (hl * 0.84, hw * 0.30)], INK, 0.075)
        elif vid == "mini_jcw":
            # Iconic Twin Bonnet Stripes
            stripe_col = (248, 250, 252, 255) if paint_hex != "#f1f5f9" else (220, 38, 38, 255)
            for sgn in (-1, 1):
                c.poly(
                    [
                        (hl * 0.30, sgn * 0.20),
                        (hl * 0.90, sgn * 0.34),
                        (hl * 0.90, sgn * 0.50),
                        (hl * 0.30, sgn * 0.36),
                    ],
                    fill=stripe_col,
                    outline=INK,
                    lw_m=0.055,
                )
        elif vid == "mustang_fastback":
            # Twin golden/white Shelby racing stripes + black hood scoop
            st_col = (245, 158, 11, 255) if paint_hex == "#475569" else (248, 250, 252, 255)
            for sgn in (-1, 1):
                c.rrect(-hl * 0.94, sgn * 0.08, hl * 0.94, sgn * 0.28, 0.02, fill=st_col, outline=INK, lw_m=0.05)
            c.rrect(hl * 0.38, -0.24, hl * 0.72, 0.24, 0.06, fill=(24, 24, 27, 255), outline=INK, lw_m=0.075)
        elif vid == "vw_golf_gti":
            # Iconic red GTI radiator frame & black hood crease
            c.rrect(hl * 0.88, -hw * 0.76, hl * 0.97, hw * 0.76, 0.03, fill=(220, 38, 38, 255), outline=INK, lw_m=0.065)
            c.rrect(hl * 0.38, -hw * 0.54, hl * 0.82, hw * 0.54, 0.05, fill=None, outline=INK, lw_m=0.065)
        elif vid == "bmw_e36_m3":
            # M-Motorsport tricolor corner stripes on front left hood
            c.poly([(hl * 0.45, -hw * 0.88), (hl * 0.62, -hw * 0.88), (hl * 0.46, -hw * 0.42), (hl * 0.30, -hw * 0.42)], fill=(56, 189, 248, 255), outline=INK, lw_m=0.045)
            c.poly([(hl * 0.62, -hw * 0.88), (hl * 0.77, -hw * 0.88), (hl * 0.61, -hw * 0.42), (hl * 0.46, -hw * 0.42)], fill=(239, 68, 68, 255), outline=INK, lw_m=0.045)
        elif vid == "bmw_e38_cyber":
            # Cyberpunk neon-lime widebody trim & hood vents
            lime = (163, 230, 53, 255)
            for sgn in (-1, 1):
                c.rrect(-hl * 0.85, sgn * hw * 0.78, hl * 0.85, sgn * hw * 0.92, 0.03, fill=lime, outline=INK, lw_m=0.055)
            c.rrect(hl * 0.44, -0.34, hl * 0.76, 0.34, 0.05, fill=(15, 23, 42, 255), outline=INK, lw_m=0.07)
        elif vid == "hotrod":
            # Exposed Chrome & Gold V8 Engine Block + Side Headers in open engine bay!
            c.rrect(hl * 0.20, -hw * 0.30, hl * 0.78, hw * 0.30, 0.05, fill=(30, 41, 59, 255), outline=INK, lw_m=0.075)
            c.rrect(hl * 0.30, -0.20, hl * 0.68, 0.20, 0.04, fill=(245, 158, 11, 255), outline=INK, lw_m=0.07)
            c.rrect(hl * 0.38, -0.11, hl * 0.60, 0.11, 0.03, fill=(241, 245, 249, 255), outline=INK, lw_m=0.06)
            for sgn in (-1, 1):
                for hx in (0.34, 0.48, 0.62):
                    c.rrect(hl * hx - 0.05, sgn * 0.22, hl * hx + 0.05, sgn * 0.44, 0.02, fill=(226, 232, 240, 255), outline=INK, lw_m=0.05)
        elif vid == "hoonicorn_v2":
            # Iconic Twin Red/Pink Turbos + Gold Intercooler Pipes sticking right out of the hood!
            c.rrect(hl * 0.34, -0.44, hl * 0.80, 0.44, 0.07, fill=(30, 41, 59, 255), outline=INK, lw_m=0.08)
            for sgn in (-1, 1):
                c.circle(hl * 0.58, sgn * 0.22, 0.16, fill=(244, 63, 94, 255), outline=INK, lw_m=0.075)
                c.circle(hl * 0.58, sgn * 0.22, 0.07, fill=(248, 250, 252, 255), outline=INK, lw_m=0.05)
        elif vid in ("porsche_gt3_rs", "lamborghini_diablo_sv", "jaguar_project_xe", "jaguar_xe_sv_p8"):
            # Carbon NACA hood vents
            for sgn in (-1, 1):
                c.poly(
                    [
                        (hl * 0.44, sgn * 0.14),
                        (hl * 0.72, sgn * 0.22),
                        (hl * 0.72, sgn * 0.38),
                        (hl * 0.44, sgn * 0.30),
                    ],
                    fill=(17, 24, 39, 255),
                    outline=INK,
                    lw_m=0.06,
                )

        # Bold Outer Comic Ink Outline of Hull + Interior Hood/Trunk Panel Seams
        c.poly(hull, fill=None, outline=INK, lw_m=0.14)

        # Side Mirrors with Black Outlines
        mx = hl * (0.20 if vid != "suzuki_carry" else 0.46)
        my = hw * (0.64 if vid == "bmw_315_da2" else 0.94)
        mirror_col = acc_base if vid in ("mini_jcw", "hoonicorn_v2", "porsche_gt3_rs") else base
        for sgn in (-1, 1):
            c.rrect(mx - 0.11, sgn * my, mx + 0.11, sgn * (my + 0.16), 0.05, fill=mirror_col, outline=INK, lw_m=0.07)

        # 4. Cabin, Windshield, Roof, Rear Glass & Drawn A/B/C Pillars
        if vid == "suzuki_carry":
            ws_x0, ws_x1 = hl * 0.42, hl * 0.80
            rf_x0, rf_x1 = -hl * 0.78, hl * 0.42
            rw_x0, rw_x1 = -hl * 0.90, -hl * 0.78
            cab_w = hw * 0.80
        elif vid == "toyota_land_cruiser":
            ws_x0, ws_x1 = hl * 0.18, hl * 0.46
            rf_x0, rf_x1 = -hl * 0.74, hl * 0.18
            rw_x0, rw_x1 = -hl * 0.88, -hl * 0.74
            cab_w = hw * 0.78
        elif vid in ("lamborghini_diablo_sv", "porsche_gt3_rs", "mazda_rx7_fd"):
            ws_x0, ws_x1 = hl * 0.06, hl * 0.44
            rf_x0, rf_x1 = -hl * 0.36, hl * 0.06
            rw_x0, rw_x1 = -hl * 0.72, -hl * 0.36
            cab_w = hw * 0.70
        elif vid == "hotrod":
            ws_x0, ws_x1 = -hl * 0.02, hl * 0.16
            rf_x0, rf_x1 = -hl * 0.68, -hl * 0.02
            rw_x0, rw_x1 = -hl * 0.80, -hl * 0.68
            cab_w = hw * 0.62
        elif vid == "bmw_315_da2":
            ws_x0, ws_x1 = hl * 0.05, hl * 0.22
            rf_x0, rf_x1 = -hl * 0.68, hl * 0.05
            rw_x0, rw_x1 = -hl * 0.80, -hl * 0.68
            cab_w = hw * 0.54
        else:
            ws_x0, ws_x1 = hl * 0.10, hl * 0.40
            rf_x0, rf_x1 = -hl * 0.44, hl * 0.10
            rw_x0, rw_x1 = -hl * 0.72, -hl * 0.44
            cab_w = hw * 0.74

        # Hood panel seam lines leading from A-pillars to headlights
        c.line([(ws_x1, -cab_w * 0.92), (hl * 0.90, -cab_w * 0.74)], INK, 0.075)
        c.line([(ws_x1, cab_w * 0.92), (hl * 0.90, cab_w * 0.74)], INK, 0.075)

        # Side glass strip + A/B/C pillars
        c.poly(
            [
                (rw_x0, -cab_w * 0.92),
                (ws_x1, -cab_w * 0.96),
                (ws_x1, cab_w * 0.96),
                (rw_x0, cab_w * 0.92),
            ],
            fill=GLASS_DARK,
            outline=INK,
            lw_m=0.085,
        )

        # Front Windshield with Crisp White Comic Glare Streaks
        ws_poly = [
            (ws_x0, -cab_w * 0.82),
            (ws_x1, -cab_w * 0.94),
            (ws_x1, cab_w * 0.94),
            (ws_x0, cab_w * 0.82),
        ]
        draw_glass_with_comic_glare(c, ws_poly, dual_streak=True)

        # Rear Window with Comic Glare Streak (or mid-engine louvers for Diablo SV)
        rw_poly = [
            (rw_x0, -cab_w * 0.82),
            (rw_x1, -cab_w * 0.76),
            (rw_x1, cab_w * 0.76),
            (rw_x0, cab_w * 0.82),
        ]
        if vid == "lamborghini_diablo_sv":
            c.poly(rw_poly, fill=(17, 24, 39, 255), outline=INK, lw_m=0.08)
            for lx in (-0.64, -0.54, -0.44):
                c.line([(hl * lx, -cab_w * 0.68), (hl * lx, cab_w * 0.68)], (100, 116, 139, 255), 0.055)
        else:
            draw_glass_with_comic_glare(c, rw_poly, dual_streak=False)

        # Roof Panel with Flat Cel-Highlight & Drawn Pillar Seams
        if vid == "mini_jcw":
            roof_col = (248, 250, 252, 255) if paint_hex != "#f1f5f9" else (17, 24, 39, 255)
            roof_hi = (255, 255, 255, 255) if paint_hex != "#f1f5f9" else (51, 65, 85, 255)
        elif vid in ("bmw_e38_cyber", "jaguar_project_xe", "bmw_315_da2"):
            roof_col = (20, 26, 38, 255)
            roof_hi = (51, 65, 85, 255)
        else:
            roof_col = base
            roof_hi = hi

        roof_r = 0.24 if vid == "vw_beetle" else 0.12
        c.rrect(rf_x0, -cab_w * 0.78, rf_x1, cab_w * 0.78, roof_r, fill=roof_col, outline=INK, lw_m=0.09)
        c.rrect(rf_x0 + 0.10, -cab_w * 0.66, rf_x1 - 0.10, -cab_w * 0.22, roof_r * 0.5, fill=roof_hi, outline=None)
        c.rrect(rf_x0, -cab_w * 0.78, rf_x1, cab_w * 0.78, roof_r, fill=None, outline=INK, lw_m=0.09)

        # Drawn B-pillars separating front & rear side windows
        b_px = (rf_x0 + rf_x1) * 0.5
        c.line([(b_px, -cab_w * 0.94), (b_px, -cab_w * 0.78)], INK, 0.08)
        c.line([(b_px, cab_w * 0.78), (b_px, cab_w * 0.94)], INK, 0.08)

        # Roof racks for Land Cruiser & Suzuki Carry
        if vid in ("toyota_land_cruiser", "suzuki_carry"):
            for rx in (-0.56, -0.26, 0.04):
                xm = hl * rx
                c.rrect(xm - 0.04, -cab_w * 0.70, xm + 0.04, cab_w * 0.70, 0.02, fill=(51, 65, 85, 255), outline=INK, lw_m=0.05)
        if vid == "toyota_land_cruiser":
            # Rear gate spare tire
            c.rrect(-hl * 1.01, -0.32, -hl * 0.88, 0.32, 0.07, fill=TIRE_DARK, outline=INK, lw_m=0.085)

        # 5. Rear Spoilers / Swan-Neck GT Wings for Sport & Supercars
        if vid in ("porsche_gt3_rs", "lamborghini_diablo_sv", "jaguar_project_xe", "jaguar_xe_sv_p8", "hoonicorn_v2", "mazda_rx7_fd", "honda_integra"):
            wing_col = (
                (220, 38, 38, 255)
                if vid in ("lamborghini_diablo_sv", "porsche_gt3_rs")
                else (base if vid in ("mazda_rx7_fd", "honda_integra") else (17, 24, 39, 255))
            )
            wy = hw * (0.92 if vid in ("porsche_gt3_rs", "lamborghini_diablo_sv", "hoonicorn_v2") else 0.80)
            wx0, wx1 = -hl * 0.96, -hl * 0.76
            # Wing struts
            for sgn in (-1, 1):
                c.rrect(wx0 + 0.04, sgn * wy * 0.45 - 0.05, wx1 + 0.08, sgn * wy * 0.45 + 0.05, 0.02, fill=(15, 23, 42, 255), outline=INK, lw_m=0.05)
            # Wing blade + endplates
            c.rrect(wx0, -wy, wx1, wy, 0.06, fill=wing_col, outline=INK, lw_m=0.09)
            for sgn in (-1, 1):
                c.rrect(wx0 - 0.03, sgn * wy - 0.05, wx1 + 0.03, sgn * wy + 0.05, 0.02, fill=(15, 23, 42, 255), outline=INK, lw_m=0.06)

    # 6. Universal Front Headlights (+X) & Bright Red Taillights (-X) with Black Ink Outlines
    hy = hw * (0.40 if vid in ("bmw_315_da2", "hotrod") else 0.66)
    ty = hw * (0.62 if vid in ("bmw_315_da2", "hotrod") else 0.68)
    for sgn in (-1, 1):
        # Warm yellow Pop-Art headlights
        c.rrect(hl * 0.87, sgn * hy - 0.14, hl * 0.98, sgn * hy + 0.14, 0.05, fill=HEADLIGHT, outline=INK, lw_m=0.07)
        # Bright crimson Pop-Art taillights
        c.rrect(-hl * 0.98, sgn * ty - 0.16, -hl * 0.88, sgn * ty + 0.16, 0.05, fill=TAILLIGHT, outline=INK, lw_m=0.07)
        c.rrect(-hl * 0.96, sgn * ty - 0.07, -hl * 0.91, sgn * ty + 0.07, 0.02, fill=TAIL_CORE, outline=None)

    return c.finalize_webp(out_path)


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    # Remove any stale files (e.g., removed jaguar_xe_2020)
    for old in OUT_DIR.glob("*.webp"):
        old.unlink()

    rendered = []
    for vid, length_m, width_m, accent_hex, variants in VEHICLES:
        for idx, paint_hex in enumerate(variants):
            out_file = OUT_DIR / f"{vid}_v{idx}.webp"
            im = build_single_sprite(vid, length_m, width_m, accent_hex, paint_hex, out_file)
            rendered.append((f"{vid}_v{idx}", im, length_m, width_m, paint_hex))

    assert len(VEHICLES) == 22, f"Expected 22 active vehicles, got {len(VEHICLES)}"
    assert len(rendered) == 47, f"Expected 47 top-down sprites, got {len(rendered)}"

    # Build a crisp dark-asphalt QA contact sheet of all 47 sprites to inspect visually
    cols = 6
    rows = math.ceil(len(rendered) / cols)
    cell_w, cell_h = 300, 155
    sheet = Image.new("RGBA", (cols * cell_w, rows * cell_h), (30, 41, 59, 255))
    sd = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 13)
    except Exception:
        font = ImageFont.load_default()

    for i, (label, im, lm, wm, phex) in enumerate(rendered):
        col = i % cols
        row = i // cols
        x0 = col * cell_w
        y0 = row * cell_h
        sd.rounded_rectangle([x0 + 6, y0 + 6, x0 + cell_w - 6, y0 + cell_h - 6], radius=10, fill=(51, 65, 85, 255), outline=INK, width=2)
        px = x0 + (cell_w - im.width) // 2
        py = y0 + 14 + (104 - im.height) // 2
        sheet.alpha_composite(im, (px, py))
        sd.text((x0 + 14, y0 + cell_h - 28), f"{label} ({lm:.2f}x{wm:.2f}m)", fill=(248, 250, 252, 255), font=font)

    CONTACT_PATH.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(CONTACT_PATH, "PNG")
    print(f"[build_popart_topdown_vehicles] Generated {len(rendered)} Pop-Art .webp sprites across {len(VEHICLES)} models -> {OUT_DIR}")
    print(f"[build_popart_topdown_vehicles] QA contact sheet saved -> {CONTACT_PATH}")


if __name__ == "__main__":
    main()
