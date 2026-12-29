#!/usr/bin/env python3
"""
Project Love Fighter v3.8 (Etappe 2: Phase 3 + Phase 4)
Subagent A — Blender 4.0 SimplePoly Urban Kit & Monumental Landmarks Builder

Builds 14 deterministic, Y-up (export_yup=True) 3D GLB assets with ground datum cleanly at y = 0:
  1) 11 SimplePoly Urban 3D Props -> public/assets/models/simplepoly_urban/
     - sp_park_bench.glb        (~1.85m x 0.68m x 0.86m, y: 0.00..+0.86m)
     - sp_trash_bin.glb         (~0.52m x 0.52m x 0.92m, y: 0.00..+0.92m)
     - sp_park_lamp.glb         (~0.56m x 0.56m x 3.80m, y: 0.00..+3.80m)
     - sp_flowerbed_round.glb   (~2.60m x 2.60m, y: -0.95..+0.95m, battered octagonal stone foundation skirt)
     - sp_flowerbed_rect.glb    (~3.20m x 1.37m, y: -0.95..+0.85m, battered rectangular stone foundation skirt)
     - sp_pergola_gazebo.glb    (~4.60m x 3.80m, y: -0.95..+3.30m, 4 corner 0.56x0.56m stone foundation piers)
     - sp_picket_fence.glb      (~2.40m x 0.18m x 0.92m, y: 0.00..+0.92m)
     - sp_trimmed_hedge.glb     (~2.40m x 0.62m x 0.88m, y: 0.00..+0.88m)
     - sp_drinking_fountain.glb (~0.75m x 0.75m, y: -0.80..+1.08m, granite pedestal foundation skirt)
     - sp_park_bollard.glb      (~0.28m x 0.28m x 0.88m, y: 0.00..+0.88m)
     - sp_bus_shelter.glb       (~3.60m x 1.55m, y: -0.80..+2.55m, concrete/stone platform foundation slab)
  2) Monumental Heidelberger Schloss -> public/assets/models/landmarks/heidelberger_schloss.glb
     (~22m x 15m x 19m, grounded flush at z = 0 with ZERO floating green lawn baseplate!)
  3) Monumental Allianz Arena -> public/assets/models/landmarks/allianz_arena.glb
     (~26m x 19m x 12.5m, 3D quilted diamond/lozenge ETFE cushions, inner pitch & concourse portals!)
  4) Christiane's Heidelberg Half-Timbered House -> public/assets/models/special_buildings/christiane.glb
     (With crisp 3D cobalt-blue & white enameled 'Ladenburger Str. 80' house plaque, sandstone doorstep & flower tubs!)
"""

import math
import os
import struct
import sys
import urllib.request
import json
import zlib
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

ROOT = "/home/antigravity/project-love-fighter/public/assets/models"
SIMPLEPOLY_OUT = os.path.join(ROOT, "simplepoly_urban")
LANDMARK_OUT = os.path.join(ROOT, "landmarks")
SPECIAL_OUT = os.path.join(ROOT, "special_buildings")

for _d in (SIMPLEPOLY_OUT, LANDMARK_OUT, SPECIAL_OUT):
    os.makedirs(_d, exist_ok=True)

BOLD_TTF_PATH = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"


# ==============================================================================
# OPTIONAL SKETCHFAB API PROBE (NEVER LOGS OR PRINTS TOKEN)
# ==============================================================================

def probe_sketchfab_api():
    """Briefly checks Sketchfab v3 search endpoint if SKETCHFAB_API_TOKEN is set.
    Never logs or prints the token. Procedural Blender generation remains authoritative
    for 100% deterministic visual consistency.
    """
    tok = os.environ.get("SKETCHFAB_API_TOKEN", "")
    url = "https://api.sketchfab.com/v3/search?type=models&downloadable=true&q=low+poly+park+bench"
    req = urllib.request.Request(url)
    if tok:
        req.add_header("Authorization", f"Token {tok}")
    try:
        with urllib.request.urlopen(req, timeout=5) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
            results = payload.get("results", [])
            cc = [r for r in results if (r.get("license") or {}).get("slug", "") in ("cc0", "by")]
            print(f"[Sketchfab Probe] HTTP {resp.status}: {len(results)} downloadable, {len(cc)} CC0/CC-BY. Using deterministic Blender SimplePoly builder.")
    except Exception as exc:
        code = getattr(exc, "code", "N/A")
        print(f"[Sketchfab Probe] Auth/quota status ({type(exc).__name__} {code}). Using deterministic Blender SimplePoly builder.")


# ==============================================================================
# COLOR, PNG TEXTURE PACKER & MATERIAL HELPERS
# ==============================================================================

def _srgb_to_lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_to_rgba(hex_col, alpha=1.0):
    h = hex_col.lstrip("#")
    r = _srgb_to_lin(int(h[0:2], 16) / 255.0)
    g = _srgb_to_lin(int(h[2:4], 16) / 255.0)
    b = _srgb_to_lin(int(h[4:6], 16) / 255.0)
    return (r, g, b, alpha)


def make_png_bytes(width, height, rgba_bytes):
    """Encodes top-to-bottom RGBA8 buffer into valid PNG bytes in pure Python (zero temp files)."""
    def chunk(tag, data):
        crc = zlib.crc32(tag + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)

    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)  # Filter type 0 (None)
        raw.extend(rgba_bytes[y * stride : (y + 1) * stride])
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", ihdr)
        + chunk(b"IDAT", zlib.compress(bytes(raw), 9))
        + chunk(b"IEND", b"")
    )


def build_cobalt_enamel_png(width=512, height=256):
    """Generates a glossy cobalt-blue porcelain-enamel plaque texture with subtle bevel vignette
    and crisp white enameled inner pinstripe border, packed into the GLB via bpy.data.images.
    """
    buf = bytearray(width * height * 4)
    mx_b = 18
    my_b = 18
    t_b = 7
    rad_c = 20

    for y in range(height):
        ny = (y / max(1, height - 1)) * 2.0 - 1.0
        for x in range(width):
            nx = (x / max(1, width - 1)) * 2.0 - 1.0
            # Subtle domed porcelain-enamel highlight toward upper-center
            dist2 = nx * nx * 0.65 + (ny + 0.22) * (ny + 0.22) * 0.85
            sheen = max(0.0, 1.0 - dist2 * 0.55)
            r = int(14 + 24 * sheen)
            g = int(52 + 44 * sheen)
            b = int(132 + 56 * sheen)

            # Outer bevel darkening
            if x < 6 or x >= width - 6 or y < 6 or y >= height - 6:
                r = int(r * 0.62)
                g = int(g * 0.62)
                b = int(b * 0.68)

            # Crisp white porcelain-enamel inner border rule with scooped corners
            in_outer = (mx_b <= x < width - mx_b) and (my_b <= y < height - my_b)
            in_inner = (mx_b + t_b <= x < width - mx_b - t_b) and (my_b + t_b <= y < height - my_b - t_b)
            if in_outer and not in_inner:
                # Corner scoop check for authentic German Hausnummernschild look
                cx_d = min(x - mx_b, (width - 1 - mx_b) - x)
                cy_d = min(y - my_b, (height - 1 - my_b) - y)
                if cx_d * cx_d + cy_d * cy_d >= rad_c * rad_c * 0.35:
                    r, g, b = 246, 250, 255

            idx = (y * width + x) * 4
            buf[idx] = max(0, min(255, r))
            buf[idx + 1] = max(0, min(255, g))
            buf[idx + 2] = max(0, min(255, b))
            buf[idx + 3] = 255
    return make_png_bytes(width, height, buf)


def make_textured_enamel_mat(name, png_bytes, width, height, roughness=0.16, coat=0.85):
    mat = bpy.data.materials.get(name)
    if mat:
        return mat
    img = bpy.data.images.new(f"{name}_img", width=width, height=height, alpha=True)
    img.pack(data=png_bytes, data_len=len(png_bytes))
    img.source = "FILE"

    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    tex_node = nt.nodes.new("ShaderNodeTexImage")
    tex_node.image = img
    tex_node.interpolation = "Smart"
    nt.links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = 0.08
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.62
    if coat > 0.0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    return mat


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = "METRIC"


def make_mat(
    name,
    hex_col,
    roughness=0.80,
    metallic=0.0,
    alpha=1.0,
    emission_hex=None,
    emission_strength=0.0,
    coat=0.0,
    double_sided=False,
):
    mat = bpy.data.materials.get(name)
    if mat:
        return mat
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_to_rgba(hex_col, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.52 if roughness < 0.35 else 0.22
    if coat > 0.0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    if alpha < 0.999:
        bsdf.inputs["Alpha"].default_value = alpha
        if hasattr(mat, "blend_method"):
            mat.blend_method = "BLEND"
    if emission_hex and emission_strength > 0.0:
        ec = hex_to_rgba(emission_hex, 1.0)
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = ec
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    if double_sided:
        mat.use_backface_culling = False
    return mat


def dir_basis(normal_dir):
    """Returns (origin_rot_z, outward_vec, right_vec) for front/back/left/right.
    'front' faces Blender -Y (Three.js +Z).
    """
    if normal_dir == "front":
        return 0.0, Vector((0, -1, 0)), Vector((1, 0, 0))
    if normal_dir == "back":
        return math.pi, Vector((0, 1, 0)), Vector((-1, 0, 0))
    if normal_dir == "right":
        return math.pi * 0.5, Vector((1, 0, 0)), Vector((0, 1, 0))
    if normal_dir == "left":
        return -math.pi * 0.5, Vector((-1, 0, 0)), Vector((0, -1, 0))
    return 0.0, Vector((0, -1, 0)), Vector((1, 0, 0))


# ==============================================================================
# SCENE BUILDER (BMESH + SELECTIVE SMOOTHING + PACKED TEXTURE & 3D FONT SUPPORT)
# ==============================================================================

class Builder:
    def __init__(self, asset_name):
        clear_scene()
        self.asset_name = asset_name
        self.mat_map = {}
        self.groups_bm = {}
        self.group_mats = {}
        self.group_mat_idx = {}
        self.pivots = {}
        self.extra_objects = []
        self.active_group = "body"
        self._init_group("body")

    def _init_group(self, gname, pivot=(0.0, 0.0, 0.0)):
        if gname not in self.groups_bm:
            self.groups_bm[gname] = bmesh.new()
            self.group_mats[gname] = []
            self.group_mat_idx[gname] = {}
            self.pivots[gname] = Vector(pivot)

    def set_group(self, gname, pivot=(0.0, 0.0, 0.0)):
        self._init_group(gname, pivot=pivot)
        self.active_group = gname

    def mat(
        self,
        key,
        hex_col,
        roughness=0.80,
        metallic=0.0,
        alpha=1.0,
        emission_hex=None,
        emission_strength=0.0,
        coat=0.0,
        double_sided=False,
    ):
        if key not in self.mat_map:
            self.mat_map[key] = make_mat(
                f"{self.asset_name}_{key}",
                hex_col,
                roughness=roughness,
                metallic=metallic,
                alpha=alpha,
                emission_hex=emission_hex,
                emission_strength=emission_strength,
                coat=coat,
                double_sided=double_sided,
            )
        return key

    def _get_mat_idx(self, gname, mat_key):
        d = self.group_mat_idx[gname]
        if mat_key not in d:
            d[mat_key] = len(self.group_mats[gname])
            self.group_mats[gname].append(mat_key)
        return d[mat_key]

    def _append_bm(self, temp_bm, mat_key, matrix=None, smooth=False):
        gname = self.active_group
        bm = self.groups_bm[gname]
        mi = self._get_mat_idx(gname, mat_key)
        if matrix is not None:
            bmesh.ops.transform(temp_bm, matrix=matrix, verts=temp_bm.verts)
        piv = self.pivots[gname]
        if piv.length_squared > 1e-12:
            bmesh.ops.translate(temp_bm, vec=-piv, verts=temp_bm.verts)

        vmap = {}
        for v in temp_bm.verts:
            vmap[v] = bm.verts.new(v.co)
        for f in temp_bm.faces:
            try:
                nf = bm.faces.new([vmap[v] for v in f.verts])
                nf.material_index = mi
                nf.smooth = smooth
            except ValueError:
                pass
        temp_bm.free()

    def _xform(self, cx, cy, cz, rot=(0.0, 0.0, 0.0)):
        return Matrix.Translation((cx, cy, cz)) @ Euler(rot, "XYZ").to_matrix().to_4x4()

    # ---------- PRIMITIVES ----------

    def box(self, cx, cy, cz, sx, sy, sz, mat_key, rot=(0, 0, 0), bevel=0.0, segs=1, smooth=False):
        tb = bmesh.new()
        bmesh.ops.create_cube(tb, size=1.0)
        bmesh.ops.scale(tb, vec=(sx, sy, sz), verts=tb.verts)
        if bevel > 0.0:
            max_b = min(sx, sy, sz) * 0.42
            bmesh.ops.bevel(
                tb,
                geom=list(tb.edges),
                offset=min(bevel, max_b),
                segments=segs,
                profile=0.5,
                affect="EDGES",
                clamp_overlap=True,
            )
        self._append_bm(tb, mat_key, self._xform(cx, cy, cz, rot), smooth=smooth)

    def cyl(self, cx, cy, cz, r1, r2, h, mat_key, verts=16, rot=(0, 0, 0), cap=True, smooth=True):
        tb = bmesh.new()
        bmesh.ops.create_cone(
            tb,
            cap_ends=cap,
            cap_tris=False,
            segments=verts,
            radius1=r1,
            radius2=r2,
            depth=h,
        )
        self._append_bm(tb, mat_key, self._xform(cx, cy, cz, rot), smooth=smooth)

    def cone(self, cx, cy, cz, r, h, mat_key, verts=16, rot=(0, 0, 0), smooth=True):
        self.cyl(cx, cy, cz, r, 0.001, h, mat_key, verts=verts, rot=rot, cap=True, smooth=smooth)

    def sphere(self, cx, cy, cz, rx, ry, rz, mat_key, u=16, v=10, half=False, rot=(0, 0, 0), smooth=True):
        tb = bmesh.new()
        bmesh.ops.create_uvsphere(tb, u_segments=u, v_segments=v, radius=1.0)
        if half:
            to_del = [vt for vt in tb.verts if vt.co.z < -0.001]
            if to_del:
                bmesh.ops.delete(tb, geom=to_del, context="VERTS")
            bedges = [e for e in tb.edges if e.is_boundary]
            if bedges:
                bmesh.ops.contextual_create(tb, geom=bedges)
        bmesh.ops.scale(tb, vec=(rx, ry, rz), verts=tb.verts)
        self._append_bm(tb, mat_key, self._xform(cx, cy, cz, rot), smooth=smooth)

    def ico_foliage(self, cx, cy, cz, rx, ry, rz, mat_key, subdiv=2, rot=(0, 0, 0)):
        """Crisp faceted SimplePoly low-poly foliage puff (flat-shaded icosphere)."""
        tb = bmesh.new()
        bmesh.ops.create_icosphere(tb, subdivisions=subdiv, radius=1.0)
        bmesh.ops.scale(tb, vec=(rx, ry, rz), verts=tb.verts)
        self._append_bm(tb, mat_key, self._xform(cx, cy, cz, rot), smooth=False)

    def prism(self, pts_2d, z0, z1, mat_key, cx=0, cy=0, cz=0, rot=(0, 0, 0), smooth=False):
        tb = bmesh.new()
        bot = [tb.verts.new((px, py, z0)) for (px, py) in pts_2d]
        top = [tb.verts.new((px, py, z1)) for (px, py) in pts_2d]
        n = len(pts_2d)
        try:
            tb.faces.new(list(reversed(bot)))
            tb.faces.new(top)
        except ValueError:
            pass
        for i in range(n):
            j = (i + 1) % n
            try:
                tb.faces.new([bot[i], bot[j], top[j], top[i]])
            except ValueError:
                pass
        bmesh.ops.recalc_face_normals(tb, faces=tb.faces)
        self._append_bm(tb, mat_key, self._xform(cx, cy, cz, rot), smooth=smooth)

    def lathe(self, profile_rz, mat_key, verts=20, cx=0, cy=0, cz=0, rot=(0, 0, 0), cap_ends=True, smooth=True):
        tb = bmesh.new()
        rings = []
        for r, z in profile_rz:
            rr = max(r, 0.002)
            ring = []
            for i in range(verts):
                ang = (2.0 * math.pi * i) / verts
                ring.append(tb.verts.new((rr * math.cos(ang), rr * math.sin(ang), z)))
            rings.append(ring)
        for k in range(len(rings) - 1):
            r0, r1 = rings[k], rings[k + 1]
            for i in range(verts):
                j = (i + 1) % verts
                try:
                    tb.faces.new([r0[i], r0[j], r1[j], r1[i]])
                except ValueError:
                    pass
        if cap_ends and len(rings) >= 2:
            try:
                tb.faces.new(list(reversed(rings[0])))
            except ValueError:
                pass
            try:
                tb.faces.new(rings[-1])
            except ValueError:
                pass
        bmesh.ops.recalc_face_normals(tb, faces=tb.faces)
        self._append_bm(tb, mat_key, self._xform(cx, cy, cz, rot), smooth=smooth)

    def tube(self, points, radii, mat_key, segs=10, closed=False, cap=True, smooth=True):
        pts = [Vector(p) for p in points]
        n = len(pts)
        if n < 2:
            return
        if isinstance(radii, (int, float)):
            rads = [float(radii)] * n
        else:
            rads = list(radii)

        tb = bmesh.new()
        t0 = (pts[1] - pts[0]).normalized()
        up = Vector((0, 0, 1)) if abs(t0.z) < 0.92 else Vector((1, 0, 0))
        normal = t0.cross(up).normalized()
        binorm = t0.cross(normal).normalized()
        tang_prev = t0

        rings = []
        for i in range(n):
            if i == 0:
                tang = (pts[1] - pts[0]).normalized()
            elif i == n - 1:
                tang = (pts[-1] - pts[-2]).normalized()
            else:
                tang = (pts[i] - pts[i - 1]).normalized() + (pts[i + 1] - pts[i]).normalized()
                if tang.length < 1e-6:
                    tang = tang_prev
                else:
                    tang.normalize()
            axis = tang_prev.cross(tang)
            if axis.length > 1e-6:
                ang = tang_prev.angle(tang)
                rm = Matrix.Rotation(ang, 3, axis.normalized())
                normal = (rm @ normal).normalized()
                binorm = tang.cross(normal).normalized()
            tang_prev = tang

            r = rads[i]
            ring = []
            for s in range(segs):
                a = 2.0 * math.pi * s / segs
                p = pts[i] + (normal * math.cos(a) + binorm * math.sin(a)) * r
                ring.append(tb.verts.new(p))
            rings.append(ring)

        count = n if closed else n - 1
        for k in range(count):
            r0 = rings[k]
            r1 = rings[(k + 1) % n]
            for s in range(segs):
                sn = (s + 1) % segs
                try:
                    tb.faces.new([r0[s], r0[sn], r1[sn], r1[s]])
                except ValueError:
                    pass
        if not closed and cap:
            try:
                tb.faces.new(list(reversed(rings[0])))
                tb.faces.new(rings[-1])
            except ValueError:
                pass
        bmesh.ops.recalc_face_normals(tb, faces=tb.faces)
        self._append_bm(tb, mat_key, None, smooth=smooth)

    def torus(self, cx, cy, cz, major_r, minor_r, mat_key, major_seg=22, minor_seg=8, rot=(0, 0, 0), arc=2.0 * math.pi, smooth=True):
        closed = abs(arc - 2.0 * math.pi) < 1e-4
        n = major_seg if closed else major_seg + 1
        m = self._xform(cx, cy, cz, rot)
        pts = []
        for i in range(n):
            a = (arc * i) / major_seg
            pts.append(m @ Vector((major_r * math.cos(a), major_r * math.sin(a), 0.0)))
        self.tube(pts, minor_r, mat_key, segs=minor_seg, closed=closed, cap=not closed, smooth=smooth)

    def text_3d(
        self,
        text_str,
        cx,
        cy,
        cz,
        max_w,
        max_h,
        depth,
        mat_key,
        normal_dir="front",
        res_u=3,
    ):
        """Creates crisp extruded 3D vector typography (DejaVu Sans Bold) facing normal_dir."""
        curve = bpy.data.curves.new(name="tmp_plf_font", type="FONT")
        if os.path.exists(BOLD_TTF_PATH):
            curve.font = bpy.data.fonts.load(BOLD_TTF_PATH, check_existing=True)
        curve.body = text_str
        curve.align_x = "CENTER"
        curve.align_y = "CENTER"
        curve.resolution_u = res_u
        curve.extrude = depth * 0.5

        tmp_obj = bpy.data.objects.new("tmp_plf_font_obj", curve)
        bpy.context.collection.objects.link(tmp_obj)
        bpy.context.view_layer.update()
        dg = bpy.context.evaluated_depsgraph_get()
        eval_obj = tmp_obj.evaluated_get(dg)
        tmp_mesh = bpy.data.meshes.new_from_object(eval_obj)

        tb = bmesh.new()
        tb.from_mesh(tmp_mesh)

        bpy.data.objects.remove(tmp_obj, do_unlink=True)
        bpy.data.meshes.remove(tmp_mesh)
        bpy.data.curves.remove(curve)

        if len(tb.verts) == 0:
            tb.free()
            return

        xs = [v.co.x for v in tb.verts]
        ys = [v.co.y for v in tb.verts]
        zs = [v.co.z for v in tb.verts]
        mn = Vector((min(xs), min(ys), min(zs)))
        mx = Vector((max(xs), max(ys), max(zs)))
        ctr = (mn + mx) * 0.5
        bmesh.ops.translate(tb, vec=-ctr, verts=tb.verts)

        span_x = max(1e-4, mx.x - mn.x)
        span_y = max(1e-4, mx.y - mn.y)
        sc = min(max_w / span_x, max_h / span_y)
        bmesh.ops.scale(tb, vec=(sc, sc, 1.0), verts=tb.verts)

        rz, _, _ = dir_basis(normal_dir)
        xf = self._xform(cx, cy, cz, (math.pi * 0.5, 0.0, rz))
        self._append_bm(tb, mat_key, xf, smooth=False)

    def textured_child_quad(self, obj_name, cx, cy, cz, w, h, normal_dir, bpy_mat):
        """Creates a dedicated child mesh quad with explicit [0..1] UVs and packed texture material
        so the main architectural body mesh keeps clean procedural world-scale UVs in Three.js.
        """
        rz, out_v, right_v = dir_basis(normal_dir)
        up_v = Vector((0.0, 0.0, 1.0))
        c = Vector((cx, cy, cz))
        hw, hh = w * 0.5, h * 0.5

        p0 = c - right_v * hw - up_v * hh
        p1 = c + right_v * hw - up_v * hh
        p2 = c + right_v * hw + up_v * hh
        p3 = c - right_v * hw + up_v * hh

        tb = bmesh.new()
        uv_layer = tb.loops.layers.uv.new("UVMap")
        v0 = tb.verts.new(p0)
        v1 = tb.verts.new(p1)
        v2 = tb.verts.new(p2)
        v3 = tb.verts.new(p3)
        face = tb.faces.new([v0, v1, v2, v3])
        uvs = [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]
        for loop, uv in zip(face.loops, uvs):
            loop[uv_layer].uv = uv

        mesh = bpy.data.meshes.new(f"{self.asset_name}_{obj_name}_mesh")
        tb.normal_update()
        tb.to_mesh(mesh)
        tb.free()
        mesh.materials.append(bpy_mat)
        obj = bpy.data.objects.new(obj_name, mesh)
        bpy.context.collection.objects.link(obj)
        self.extra_objects.append(obj)

    # ---------- ARCHITECTURAL COMPONENTS ----------

    def gable_roof(self, cx, cy, z_eave, w, d, h, mat_key, overhang=0.35, thick=0.14, along_x=True, ridge_mat=None):
        hw = w * 0.5 + overhang
        hd = d * 0.5 + overhang
        if along_x:
            slope_len = math.hypot(hd, h)
            ang = math.atan2(h, hd)
            for sgn in (-1, 1):
                sy_c = cy + sgn * hd * 0.5
                sz_c = z_eave + h * 0.5 + thick * 0.45
                self.box(cx, sy_c, sz_c, hw * 2.0, slope_len, thick, mat_key, rot=(sgn * -ang, 0, 0), bevel=0.02)
            self.cyl(cx, cy, z_eave + h + thick * 0.65, thick * 0.9, thick * 0.9, hw * 2.02, ridge_mat or mat_key, verts=10, rot=(0, math.pi * 0.5, 0))
        else:
            slope_len = math.hypot(hw, h)
            ang = math.atan2(h, hw)
            for sgn in (-1, 1):
                sx_c = cx + sgn * hw * 0.5
                sz_c = z_eave + h * 0.5 + thick * 0.45
                self.box(sx_c, cy, sz_c, slope_len, hd * 2.0, thick, mat_key, rot=(0, sgn * ang, 0), bevel=0.02)
            self.cyl(cx, cy, z_eave + h + thick * 0.65, thick * 0.9, thick * 0.9, hd * 2.02, ridge_mat or mat_key, verts=10, rot=(math.pi * 0.5, 0, 0))

    def gable_wall_fill(self, cx, cy, z_eave, w, d, h, mat_key, along_x=True):
        hw, hd = w * 0.5, d * 0.5
        if along_x:
            tri = [(-hd, 0.0), (hd, 0.0), (0.0, h)]
            for sgn in (-1, 1):
                self.prism(tri, -0.14, 0.14, mat_key, cx=cx + sgn * (hw - 0.14), cy=cy, cz=z_eave, rot=(math.pi * 0.5, 0, math.pi * 0.5))
        else:
            tri = [(-hw, 0.0), (hw, 0.0), (0.0, h)]
            for sgn in (-1, 1):
                self.prism(tri, -0.14, 0.14, mat_key, cx=cx, cy=cy + sgn * (hd - 0.14), cz=z_eave, rot=(math.pi * 0.5, 0, 0))

    def hip_roof(self, cx, cy, z_eave, w, d, h, mat_key, overhang=0.35, ridge_ratio=0.45, ridge_mat=None):
        hw = w * 0.5 + overhang
        hd = d * 0.5 + overhang
        if hw >= hd:
            rx = hw * ridge_ratio
            v_pts = [
                (-hw, -hd, 0), (hw, -hd, 0), (hw, hd, 0), (-hw, hd, 0),
                (-rx, 0, h), (rx, 0, h),
            ]
            faces = [(0, 1, 5, 4), (2, 3, 4, 5), (1, 2, 5), (3, 0, 4), (3, 2, 1, 0)]
            ridge_len = rx * 2.0 + 0.1
            r_rot = (0, math.pi * 0.5, 0)
        else:
            ry = hd * ridge_ratio
            v_pts = [
                (-hw, -hd, 0), (hw, -hd, 0), (hw, hd, 0), (-hw, hd, 0),
                (0, -ry, h), (0, ry, h),
            ]
            faces = [(0, 1, 4), (2, 3, 5), (1, 2, 5, 4), (3, 0, 4, 5), (3, 2, 1, 0)]
            ridge_len = ry * 2.0 + 0.1
            r_rot = (math.pi * 0.5, 0, 0)
        tb = bmesh.new()
        vs = [tb.verts.new(p) for p in v_pts]
        for fi in faces:
            tb.faces.new([vs[i] for i in fi])
        bmesh.ops.recalc_face_normals(tb, faces=tb.faces)
        self._append_bm(tb, mat_key, self._xform(cx, cy, z_eave))
        self.cyl(cx, cy, z_eave + h + 0.05, 0.11, 0.11, ridge_len, ridge_mat or mat_key, verts=8, rot=r_rot)

    def window_3d(
        self,
        wx,
        wy,
        wz,
        w,
        h,
        normal_dir,
        frame_mat,
        glass_mat,
        shutter_mat=None,
        sill_mat=None,
        flower_mat=None,
        leaf_mat=None,
        flower_box=False,
        mullions=True,
        arched=False,
        pediment=False,
    ):
        rz, out_v, right_v = dir_basis(normal_dir)
        base = Vector((wx, wy, wz))

        def place(ox, oy, oz, sx, sy, sz, mk, bev=0.0, rot_local=(0, 0, 0)):
            p = base + right_v * ox + out_v * oy + Vector((0, 0, oz))
            self.box(p.x, p.y, p.z, sx, sy, sz, mk, rot=(rot_local[0], rot_local[1], rz + rot_local[2]), bevel=bev)

        place(0.0, 0.03, 0.0, w - 0.10, 0.04, h - 0.10, glass_mat)
        ft = 0.085
        fd = 0.14
        place(0.0, 0.055, h * 0.5 - ft * 0.4, w + 0.04, fd, ft, frame_mat)
        place(0.0, 0.055, -h * 0.5 + ft * 0.4, w + 0.04, fd, ft, frame_mat)
        place(-w * 0.5 + ft * 0.4, 0.055, 0.0, ft, fd, h, frame_mat)
        place(w * 0.5 - ft * 0.4, 0.055, 0.0, ft, fd, h, frame_mat)

        if arched:
            p = base + out_v * 0.06 + Vector((0, 0, h * 0.48))
            self.torus(p.x, p.y, p.z, w * 0.44, 0.055, frame_mat, major_seg=10, minor_seg=5, rot=(math.pi * 0.5, 0, rz), arc=math.pi)
            pg = base + out_v * 0.03 + Vector((0, 0, h * 0.48))
            self.cyl(pg.x, pg.y, pg.z, w * 0.42, w * 0.42, 0.04, glass_mat, verts=10, rot=(math.pi * 0.5, 0, rz))

        if pediment:
            # Renaissance triangular stone pediment above window lintel
            z_ped = h * 0.5 + (w * 0.42 if arched else 0.08)
            place(0.0, 0.12, z_ped, w + 0.34, 0.22, 0.10, frame_mat, bev=0.015)
            tri_w = (w + 0.30) * 0.5
            tri_h = w * 0.32
            p_ped = base + out_v * 0.11 + Vector((0, 0, z_ped + 0.04))
            self.prism(
                [(-tri_w, 0.0), (tri_w, 0.0), (0.0, tri_h)],
                -0.10,
                0.10,
                frame_mat,
                cx=p_ped.x,
                cy=p_ped.y,
                cz=p_ped.z,
                rot=(math.pi * 0.5, 0, rz),
            )

        if mullions:
            place(0.0, 0.06, 0.0, 0.045, 0.07, h - 0.08, frame_mat)
            place(0.0, 0.06, 0.05, w - 0.08, 0.07, 0.045, frame_mat)

        place(0.0, 0.11, -h * 0.5 - 0.04, w + 0.18, 0.24, 0.09, sill_mat or frame_mat)

        if shutter_mat:
            sw = w * 0.42
            sh = h - 0.02
            for sgn in (-1, 1):
                sx = sgn * (w * 0.5 + sw * 0.5 + 0.05)
                place(sx, 0.085, 0.0, sw, 0.055, sh, shutter_mat, rot_local=(0, 0, sgn * -0.14))
                for k in range(3):
                    sz = -sh * 0.30 + k * (sh * 0.30)
                    place(sx, 0.115, sz, sw * 0.80, 0.03, 0.055, shutter_mat, rot_local=(0.35, 0, sgn * -0.14))

        if flower_box and leaf_mat and flower_mat:
            place(0.0, 0.17, -h * 0.5 - 0.12, w * 0.95, 0.20, 0.18, sill_mat or frame_mat)
            for k in (-1, 1):
                px = k * (w * 0.25)
                pl = base + right_v * px + out_v * 0.18 + Vector((0, 0, -h * 0.5 + 0.02))
                self.sphere(pl.x, pl.y, pl.z, 0.21, 0.15, 0.15, leaf_mat, u=6, v=4)
                pf = pl + out_v * 0.06 + Vector((0.03 * k, 0.0, 0.08))
                self.sphere(pf.x, pf.y, pf.z, 0.085, 0.085, 0.075, flower_mat, u=5, v=4)

    def door_3d(
        self,
        dx,
        dy,
        dz,
        w,
        h,
        normal_dir,
        frame_mat,
        door_mat,
        step_mat=None,
        awning_mat=None,
        brass_mat=None,
        double=False,
        steps=2,
        arched=False,
    ):
        rz, out_v, right_v = dir_basis(normal_dir)
        base = Vector((dx, dy, dz))

        def place(ox, oy, oz, sx, sy, sz, mk, bev=0.0, rot_local=(0, 0, 0)):
            p = base + right_v * ox + out_v * oy + Vector((0, 0, oz))
            self.box(p.x, p.y, p.z, sx, sy, sz, mk, rot=(rot_local[0], rot_local[1], rz + rot_local[2]), bevel=bev)

        sm = step_mat or frame_mat
        for i in range(steps):
            sw = w + 0.55 + (steps - 1 - i) * 0.30
            sd = 0.45 + (steps - 1 - i) * 0.34
            sh = 0.16
            place(0.0, sd * 0.5 + 0.02, sh * (i + 0.5), sw, sd, sh, sm)

        step_top = steps * 0.16
        ft = 0.14
        place(-w * 0.5 - ft * 0.35, 0.08, step_top + h * 0.5, ft, 0.22, h + ft * 0.5, frame_mat)
        place(w * 0.5 + ft * 0.35, 0.08, step_top + h * 0.5, ft, 0.22, h + ft * 0.5, frame_mat)
        place(0.0, 0.10, step_top + h + ft * 0.35, w + ft * 1.9, 0.26, ft, frame_mat)

        place(0.0, 0.025, step_top + h * 0.5, w, 0.06, h, door_mat)
        if double:
            place(0.0, 0.06, step_top + h * 0.5, 0.04, 0.04, h - 0.05, frame_mat)
            for sgn in (-1, 1):
                place(sgn * w * 0.24, 0.06, step_top + h * 0.65, w * 0.30, 0.04, h * 0.34, door_mat)
                place(sgn * w * 0.24, 0.06, step_top + h * 0.24, w * 0.30, 0.04, h * 0.30, door_mat)
                if brass_mat:
                    pk = base + right_v * (sgn * 0.11) + out_v * 0.11 + Vector((0, 0, step_top + h * 0.45))
                    self.sphere(pk.x, pk.y, pk.z, 0.045, 0.045, 0.045, brass_mat, u=6, v=4)
        else:
            place(0.0, 0.06, step_top + h * 0.66, w * 0.62, 0.04, h * 0.32, door_mat)
            place(0.0, 0.06, step_top + h * 0.24, w * 0.62, 0.04, h * 0.28, door_mat)
            if brass_mat:
                pk = base + right_v * (w * 0.32) + out_v * 0.11 + Vector((0, 0, step_top + h * 0.45))
                self.sphere(pk.x, pk.y, pk.z, 0.048, 0.048, 0.048, brass_mat, u=6, v=4)

        if arched:
            pa = base + out_v * 0.08 + Vector((0, 0, step_top + h))
            self.torus(pa.x, pa.y, pa.z, w * 0.48, 0.08, frame_mat, major_seg=10, minor_seg=5, rot=(math.pi * 0.5, 0, rz), arc=math.pi)

        if awning_mat:
            place(0.0, 0.52, step_top + h + 0.38, w + 0.65, 1.05, 0.10, awning_mat, rot_local=(0.30, 0, 0))
            for sgn in (-1, 1):
                place(sgn * (w * 0.48 + 0.18), 0.32, step_top + h + 0.14, 0.08, 0.55, 0.08, frame_mat, rot_local=(-0.48, 0, 0))

    def balcony_3d(self, bx, by, bz, w, d, normal_dir, slab_mat, rail_mat, leaf_mat=None, flower_mat=None):
        rz, out_v, right_v = dir_basis(normal_dir)
        base = Vector((bx, by, bz))

        def place(ox, oy, oz, sx, sy, sz, mk, bev=0.0):
            p = base + right_v * ox + out_v * oy + Vector((0, 0, oz))
            self.box(p.x, p.y, p.z, sx, sy, sz, mk, rot=(0, 0, rz), bevel=bev)

        place(0.0, d * 0.5, 0.0, w, d, 0.18, slab_mat)
        rh = 0.88
        place(0.0, d - 0.05, rh, w, 0.09, 0.08, rail_mat)
        for sgn in (-1, 1):
            place(sgn * (w * 0.5 - 0.05), d * 0.5, rh, 0.09, d, 0.08, rail_mat)
            place(sgn * (w * 0.5 - 0.05), d - 0.05, rh * 0.5, 0.10, 0.10, rh, rail_mat)
        nb = max(4, int(w * 2.0))
        for i in range(nb):
            ox = -w * 0.45 + (w * 0.90) * i / max(1, nb - 1)
            place(ox, d - 0.05, rh * 0.48, 0.055, 0.055, rh - 0.10, rail_mat)
        if leaf_mat and flower_mat:
            for k in range(-1, 2):
                px = k * (w * 0.28)
                pl = base + right_v * px + out_v * (d + 0.04) + Vector((0, 0, rh - 0.02))
                self.sphere(pl.x, pl.y, pl.z, 0.26, 0.18, 0.18, leaf_mat, u=6, v=4)
                pf = pl + out_v * 0.09 + Vector((0.04 * k, 0, 0.10))
                self.sphere(pf.x, pf.y, pf.z, 0.11, 0.10, 0.09, flower_mat, u=5, v=4)

    def chimney_3d(self, cx, cy, cz, w, d, h, mat_key, cap_mat):
        self.box(cx, cy, cz + h * 0.5, w, d, h, mat_key, bevel=0.03)
        self.box(cx, cy, cz + h + 0.08, w + 0.16, d + 0.16, 0.16, cap_mat, bevel=0.02)
        self.cyl(cx, cy, cz + h + 0.28, min(w, d) * 0.24, min(w, d) * 0.22, 0.28, cap_mat, verts=10)

    def timber_band(self, cx, cy, z0, z1, w, d, beam_mat, sides=("front", "back", "left", "right")):
        hz = z1 - z0
        zc = (z0 + z1) * 0.5
        hw, hd = w * 0.5, d * 0.5
        t = 0.11
        for s in sides:
            rz, out_v, right_v = dir_basis(s)
            dist = hd if s in ("front", "back") else hw
            span = w if s in ("front", "back") else d
            base = Vector((cx, cy, zc)) + out_v * (dist + 0.025)
            for zoff in (-hz * 0.48, hz * 0.48):
                p = base + Vector((0, 0, zoff))
                self.box(p.x, p.y, p.z, span + 0.05, t, t, beam_mat, rot=(0, 0, rz))
            n_studs = max(3, int(span / 1.8) + 1)
            for i in range(n_studs):
                ox = -span * 0.48 + span * 0.96 * i / (n_studs - 1)
                p = base + right_v * ox
                self.box(p.x, p.y, p.z, t, t, hz, beam_mat, rot=(0, 0, rz))
            for sgn in (-1, 1):
                p = base + right_v * (sgn * span * 0.34)
                self.box(p.x, p.y, p.z, t * 0.85, t * 0.9, hz * 1.10, beam_mat, rot=(0, sgn * 0.52, rz))

    def lowpoly_flower_cluster(self, cx, cy, cz, stem_mat, leaf_mat, petal_mat, center_mat=None, scale=1.0):
        """Crisp faceted SimplePoly flower stem + leaves + tulip/marigold blossom cluster."""
        for ox, oy, h_s, tilt_x, tilt_y in (
            (0.0, 0.0, 0.22 * scale, 0.05, -0.04),
            (0.07 * scale, -0.04 * scale, 0.18 * scale, -0.14, 0.10),
            (-0.06 * scale, 0.05 * scale, 0.17 * scale, 0.12, -0.12),
        ):
            self.cyl(cx + ox, cy + oy, cz + h_s * 0.5, 0.016 * scale, 0.013 * scale, h_s, stem_mat, verts=5, rot=(tilt_x, tilt_y, 0), smooth=False)
            bx = cx + ox - tilt_y * h_s * 0.5
            by = cy + oy + tilt_x * h_s * 0.5
            bz = cz + h_s + 0.025 * scale
            self.ico_foliage(bx, by, bz, 0.068 * scale, 0.068 * scale, 0.058 * scale, petal_mat, subdiv=1)
            if center_mat:
                self.ico_foliage(bx, by, bz + 0.04 * scale, 0.028 * scale, 0.028 * scale, 0.022 * scale, center_mat, subdiv=1)
        # Base leaf rosette
        for k in range(3):
            ang = k * (2.0 * math.pi / 3.0) + 0.3
            lx = cx + math.cos(ang) * 0.075 * scale
            ly = cy + math.sin(ang) * 0.075 * scale
            self.box(lx, ly, cz + 0.045 * scale, 0.11 * scale, 0.048 * scale, 0.022 * scale, leaf_mat, rot=(0.25, -0.28, ang), bevel=0.006)

    def battered_frustum(
        self,
        pts_bot_2d,
        pts_top_2d,
        z_bot,
        z_top,
        mat_key,
        cap_bot=True,
        cap_top=True,
        cx=0.0,
        cy=0.0,
        cz=0.0,
        rot=(0.0, 0.0, 0.0),
        smooth=False,
    ):
        """Creates a clean closed manifold battered polygonal foundation skirt frustum
        spanning z_bot .. z_top with outward normals and clean bottom/top caps.
        """
        tb = bmesh.new()
        bot = [tb.verts.new((px, py, z_bot)) for (px, py) in pts_bot_2d]
        top = [tb.verts.new((px, py, z_top)) for (px, py) in pts_top_2d]
        n = len(pts_bot_2d)
        if cap_bot:
            try:
                tb.faces.new(list(reversed(bot)))
            except ValueError:
                pass
        if cap_top:
            try:
                tb.faces.new(top)
            except ValueError:
                pass
        for i in range(n):
            j = (i + 1) % n
            try:
                tb.faces.new([bot[i], bot[j], top[j], top[i]])
            except ValueError:
                pass
        bmesh.ops.recalc_face_normals(tb, faces=tb.faces)
        self._append_bm(tb, mat_key, self._xform(cx, cy, cz, rot), smooth=smooth)

    def chamfered_rect_frustum(
        self,
        hx_bot,
        hy_bot,
        c_bot,
        hx_top,
        hy_top,
        c_top,
        z_bot,
        z_top,
        mat_key,
        cx=0.0,
        cy=0.0,
        cap_bot=True,
        cap_top=True,
        smooth=False,
    ):
        """Creates an 8-sided chamfered rectangular battered stone foundation skirt."""
        def _rect8(hx, hy, c):
            cc = max(0.001, min(c, hx * 0.45, hy * 0.45))
            return [
                (-hx + cc, -hy),
                (hx - cc, -hy),
                (hx, -hy + cc),
                (hx, hy - cc),
                (hx - cc, hy),
                (-hx + cc, hy),
                (-hx, hy - cc),
                (-hx, -hy + cc),
            ]

        self.battered_frustum(
            _rect8(hx_bot, hy_bot, c_bot),
            _rect8(hx_top, hy_top, c_top),
            z_bot,
            z_top,
            mat_key,
            cap_bot=cap_bot,
            cap_top=cap_top,
            cx=cx,
            cy=cy,
            smooth=smooth,
        )

    # ---------- EXPORT ----------

    def export(self, out_path, target_height=None, target_length_x=None, allow_underground_skirt=False):
        created = []
        for gname, bm in self.groups_bm.items():
            if len(bm.verts) == 0:
                bm.free()
                continue
            mesh = bpy.data.meshes.new(f"{self.asset_name}_{gname}")
            bm.normal_update()
            bm.to_mesh(mesh)
            bm.free()
            for mk in self.group_mats[gname]:
                mesh.materials.append(self.mat_map[mk])
            obj = bpy.data.objects.new(gname if gname != "body" else self.asset_name, mesh)
            obj.location = self.pivots[gname]
            bpy.context.collection.objects.link(obj)
            created.append(obj)

        created.extend(self.extra_objects)

        body_obj = next((o for o in created if o.name == self.asset_name), None)
        if body_obj:
            for o in created:
                if o is not body_obj:
                    loc = o.location.copy()
                    o.parent = body_obj
                    o.location = loc - body_obj.location

        bpy.context.view_layer.update()
        mesh_objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
        pts = [o.matrix_world @ Vector(c) for o in mesh_objs for c in o.bound_box]
        mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
        mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
        sz = mx - mn

        above_h = mx.z if allow_underground_skirt else sz.z
        scale = 1.0
        if target_height is not None and above_h > 1e-4:
            scale = target_height / above_h
        elif target_length_x is not None and sz.x > 1e-4:
            scale = target_length_x / sz.x

        cx = (mn.x + mx.x) * 0.5
        cy = (mn.y + mx.y) * 0.5
        z_datum = 0.0 if allow_underground_skirt else mn.z

        roots = [o for o in bpy.context.scene.objects if o.parent is None]
        for r in roots:
            r.location.x = (r.location.x - cx) * scale
            r.location.y = (r.location.y - cy) * scale
            r.location.z = (r.location.z - z_datum) * scale
            r.scale = (r.scale.x * scale, r.scale.y * scale, r.scale.z * scale)
        bpy.context.view_layer.update()

        bpy.ops.export_scene.gltf(
            filepath=out_path,
            export_format="GLB",
            export_yup=True,
            export_apply=True,
            export_texcoords=True,
            export_normals=True,
            export_materials="EXPORT",
            export_image_format="AUTO",
        )
        total_faces = sum(len(o.data.polygons) for o in mesh_objs)
        kb = os.path.getsize(out_path) / 1024.0
        final_sz = sz * scale
        final_min_y = (mn.z - z_datum) * scale
        final_max_y = (mx.z - z_datum) * scale
        print(
            f"  [OK] {os.path.basename(out_path):28s} | {kb:6.1f} KB | {total_faces:5d} faces | "
            f"{final_sz.x:.2f}x{final_sz.y:.2f}x{final_sz.z:.2f}m (y: {final_min_y:+.2f}..{final_max_y:+.2f}m)"
        )


# ==============================================================================
# PART 1: SIMPLEPOLY URBAN 3D ASSET KIT (11 GLBs)
# ==============================================================================

def build_sp_park_bench():
    """sp_park_bench.glb (~1.85m wide x 0.68m deep x 0.86m tall):
    Charcoal cast-iron side frames/armrests + 5 warm honey-oak wooden seat & backrest slats with subtle bevels.
    Front faces -Y.
    """
    b = Builder("sp_park_bench")
    iron = b.mat("iron_frame", "#2c333d", 0.38, metallic=0.72)
    oak_a = b.mat("wood_oak_a", "#cc8a46", 0.74)
    oak_b = b.mat("wood_oak_b", "#be7c3b", 0.76)
    bolt = b.mat("steel_bolt", "#596573", 0.30, metallic=0.82)

    # 2 sculpted charcoal cast-iron side frames + 1 central under-seat rib
    for sx in (-0.76, 0.76):
        # Flanged foot pads grounded at z = 0
        b.box(sx, -0.255, 0.015, 0.085, 0.12, 0.03, iron, bevel=0.006)
        b.box(sx, 0.235, 0.015, 0.085, 0.12, 0.03, iron, bevel=0.006)
        # Front vertical/angled leg & rear angled leg
        b.box(sx, -0.24, 0.215, 0.052, 0.058, 0.40, iron, rot=(-0.05, 0, 0), bevel=0.008)
        b.box(sx, 0.215, 0.215, 0.052, 0.058, 0.41, iron, rot=(0.14, 0, 0), bevel=0.008)
        # Under-seat horizontal cast-iron bearer + lower stretcher bar
        b.box(sx, -0.01, 0.415, 0.054, 0.54, 0.048, iron, bevel=0.008)
        b.box(sx, -0.01, 0.16, 0.038, 0.43, 0.034, iron, bevel=0.005)
        # Reclined backrest spine rising to z = 0.85m
        b.box(sx, 0.275, 0.635, 0.050, 0.052, 0.45, iron, rot=(-0.27, 0, 0), bevel=0.008)
        # Sculpted curved armrest loop (front post + sweeping top bar)
        b.box(sx, -0.265, 0.515, 0.046, 0.048, 0.21, iron, rot=(0.06, 0, 0), bevel=0.007)
        b.tube(
            [
                (sx, -0.28, 0.605),
                (sx, -0.15, 0.625),
                (sx, 0.04, 0.625),
                (sx, 0.235, 0.605),
            ],
            0.025,
            iron,
            segs=8,
            smooth=False,
        )

    # Central cast-iron support spine & cross-tie stretcher rod
    b.box(0.0, -0.01, 0.41, 0.045, 0.50, 0.042, iron, bevel=0.006)
    b.box(0.0, 0.275, 0.63, 0.042, 0.045, 0.44, iron, rot=(-0.27, 0, 0), bevel=0.006)
    b.cyl(0.0, 0.0, 0.24, 0.018, 0.018, 1.54, iron, verts=8, rot=(0, math.pi * 0.5, 0), smooth=False)

    # 5 warm honey-oak wooden seat slats (1.85m wide)
    seat_ys = [-0.255, -0.155, -0.055, 0.045, 0.145]
    seat_zs = [0.442, 0.448, 0.446, 0.442, 0.440]
    for idx, (sy, sz) in enumerate(zip(seat_ys, seat_zs)):
        mk = oak_a if idx % 2 == 0 else oak_b
        tilt = 0.08 if idx == 0 else (0.02 if idx == 1 else -0.02)
        b.box(0.0, sy, sz, 1.85, 0.080, 0.030, mk, rot=(tilt, 0, 0), bevel=0.008)
        for bx in (-0.76, 0.0, 0.76):
            b.cyl(bx, sy, sz + 0.017, 0.009, 0.009, 0.006, bolt, verts=6, smooth=False)

    # 5 warm honey-oak wooden backrest slats (1.85m wide, reclined cleanly to y ~ +0.36m, z = 0.86m)
    for idx in range(5):
        t = idx / 4.0
        by = 0.210 + t * 0.105
        bz = 0.512 + t * 0.305
        mk = oak_b if idx % 2 == 1 else oak_a
        b.box(0.0, by, bz, 1.85, 0.028, 0.066, mk, rot=(-0.27, 0, 0), bevel=0.008)
        for bx in (-0.76, 0.76):
            b.cyl(bx, by - 0.016, bz, 0.009, 0.009, 0.006, bolt, verts=6, rot=(math.pi * 0.5 - 0.27, 0, 0), smooth=False)

    b.export(os.path.join(SIMPLEPOLY_OUT, "sp_park_bench.glb"))


def build_sp_trash_bin():
    """sp_trash_bin.glb (~0.52m diameter x 0.92m tall):
    SimplePoly charcoal/forest-green ribbed cylindrical park litter bin with domed hood,
    side trash opening & brass band.
    """
    b = Builder("sp_trash_bin")
    charcoal = b.mat("iron_charcoal", "#2b323b", 0.38, metallic=0.68)
    fgreen = b.mat("metal_fgreen", "#245c3e", 0.46, metallic=0.28)
    liner = b.mat("iron_liner", "#1a1f24", 0.55, metallic=0.45)
    brass = b.mat("brass_band", "#e4ba44", 0.24, metallic=0.86)
    granite = b.mat("granite_base", "#d4cfc6", 0.84)

    # Chamfered granite & charcoal ground plinth (z = 0..0.065m)
    b.cyl(0, 0, 0.025, 0.245, 0.235, 0.05, granite, verts=12, smooth=False)
    b.cyl(0, 0, 0.065, 0.225, 0.220, 0.035, charcoal, verts=12, smooth=False)

    # Inner dark liner drum + forest-green cylinder body (z = 0.08..0.63m)
    b.cyl(0, 0, 0.355, 0.198, 0.205, 0.55, liner, verts=12, smooth=False)
    b.cyl(0, 0, 0.350, 0.208, 0.214, 0.52, fgreen, verts=12, smooth=False)

    # 12 crisp SimplePoly vertical ribs around the drum
    for i in range(12):
        ang = 2.0 * math.pi * i / 12.0
        rx = math.cos(ang) * 0.218
        ry = math.sin(ang) * 0.218
        b.box(rx, ry, 0.355, 0.034, 0.024, 0.51, charcoal if i % 2 == 0 else fgreen, rot=(0, 0, ang + math.pi * 0.5), bevel=0.005)

    # Lower & upper gleaming brass bands
    b.cyl(0, 0, 0.115, 0.229, 0.229, 0.030, brass, verts=16, smooth=False)
    b.cyl(0, 0, 0.618, 0.234, 0.234, 0.038, brass, verts=16, smooth=False)
    # Brass front emblem plaque facing -Y
    b.box(0.0, -0.232, 0.38, 0.11, 0.016, 0.11, brass, bevel=0.004)

    # Side support pillars at x = +-0.215m framing wide front/back trash drop openings (z = 0.635..0.78m)
    for sx in (-0.212, 0.212):
        b.box(sx, 0.0, 0.71, 0.044, 0.075, 0.16, charcoal, bevel=0.006)
    # Dark interior trash chute shadow core
    b.cyl(0, 0, 0.66, 0.15, 0.14, 0.08, liner, verts=10, smooth=False)

    # Sleek SimplePoly domed hood (0.52m diameter -> r = 0.26m, z = 0.775..0.895m) + brass finial at z = 0.92m
    b.lathe(
        [
            (0.260, 0.775),
            (0.260, 0.800),
            (0.225, 0.842),
            (0.145, 0.876),
            (0.045, 0.892),
        ],
        charcoal,
        verts=12,
        smooth=False,
    )
    b.cyl(0, 0, 0.785, 0.262, 0.262, 0.016, brass, verts=12, smooth=False)
    b.sphere(0, 0, 0.906, 0.028, 0.028, 0.016, brass, u=8, v=5, smooth=False)

    b.export(os.path.join(SIMPLEPOLY_OUT, "sp_trash_bin.glb"))


def build_sp_park_lamp():
    """sp_park_lamp.glb (~3.8m tall):
    Sleek tapered charcoal octagonal post, decorative base plinth, curved bracket/finial &
    warm-amber emissive hexagonal glass lantern head.
    """
    b = Builder("sp_park_lamp")
    iron = b.mat("iron_post", "#293039", 0.36, metallic=0.74)
    brass = b.mat("brass_trim", "#e6be4c", 0.25, metallic=0.86)
    granite = b.mat("granite_pad", "#d8d3c9", 0.84)
    amber_glow = b.mat(
        "lamp_glow_amber",
        "#ffd470",
        0.16,
        emission_hex="#ffae2b",
        emission_strength=1.45,
        coat=0.7,
    )
    bulb_core = b.mat(
        "bulb_glow_core",
        "#fff6d6",
        0.10,
        emission_hex="#ffe494",
        emission_strength=2.2,
    )

    # Octagonal pale-granite ground pad + decorative stepped cast-iron base plinth (z = 0..0.78m)
    b.cyl(0, 0, 0.035, 0.27, 0.255, 0.07, granite, verts=8, smooth=False)
    b.lathe(
        [
            (0.225, 0.07),
            (0.215, 0.16),
            (0.175, 0.24),
            (0.165, 0.56),
            (0.130, 0.66),
            (0.145, 0.71),
            (0.100, 0.78),
        ],
        iron,
        verts=8,
        smooth=False,
    )
    b.cyl(0, 0, 0.72, 0.148, 0.148, 0.03, brass, verts=8, smooth=False)

    # Sleek tapered charcoal octagonal post (z = 0.78..2.98m)
    b.cyl(0, 0, 1.88, 0.086, 0.056, 2.20, iron, verts=8, smooth=False)
    # Mid decorative cast-iron & brass collar ring
    b.cyl(0, 0, 1.95, 0.086, 0.086, 0.05, iron, verts=8, smooth=False)
    b.cyl(0, 0, 2.96, 0.092, 0.074, 0.08, brass, verts=8, smooth=False)

    # Curved ornamental scroll brackets cradling the hexagonal lantern base (z = 2.86..3.12m)
    for i in range(4):
        ang = i * math.pi * 0.5
        ca, sa = math.cos(ang), math.sin(ang)
        pts = [
            (ca * 0.062, sa * 0.062, 2.82),
            (ca * 0.165, sa * 0.165, 2.93),
            (ca * 0.185, sa * 0.185, 3.04),
            (ca * 0.135, sa * 0.135, 3.12),
        ]
        b.tube(pts, 0.016, iron, segs=6, smooth=False)

    # Hexagonal lantern base tray (z = 3.08..3.15m)
    b.cyl(0, 0, 3.115, 0.13, 0.17, 0.07, iron, verts=6, smooth=False)

    # Warm-amber emissive hexagonal glass lantern head (z = 3.15..3.54m) + bright inner bulb
    b.cyl(0, 0, 3.345, 0.152, 0.205, 0.39, amber_glow, verts=6, smooth=False)
    b.sphere(0, 0, 3.33, 0.065, 0.065, 0.095, bulb_core, u=8, v=6, smooth=False)

    # 6 crisp charcoal corner muntin ribs around the hexagonal glass cage
    for i in range(6):
        ang = 2.0 * math.pi * i / 6.0 + math.pi / 6.0
        p0 = Vector((math.cos(ang) * 0.158, math.sin(ang) * 0.158, 3.15))
        p1 = Vector((math.cos(ang) * 0.212, math.sin(ang) * 0.212, 3.54))
        b.tube([p0, p1], 0.012, iron, segs=5, smooth=False)

    # Hexagonal overhanging lantern roof hood + brass spire finial reaching z = 3.80m
    b.lathe(
        [
            (0.265, 3.54),
            (0.250, 3.58),
            (0.135, 3.66),
            (0.055, 3.70),
        ],
        iron,
        verts=6,
        smooth=False,
    )
    b.sphere(0, 0, 3.72, 0.036, 0.036, 0.032, brass, u=6, v=5, smooth=False)
    b.cone(0, 0, 3.765, 0.022, 0.07, brass, verts=6, smooth=False)

    b.export(os.path.join(SIMPLEPOLY_OUT, "sp_park_lamp.glb"))


def build_sp_flowerbed_round():
    """sp_flowerbed_round.glb (~2.6m diameter x 0.95m tall):
    Raised pale-granite octagonal stone curb ring (0.34m high), rich dark soil mound,
    sculpted low-poly emerald boxwood shrub center, and 14 colorful low-poly tulip/marigold
    flower clusters (red, gold, magenta, sky-blue).
    """
    b = Builder("sp_flowerbed_round")
    granite = b.mat("granite_curb", "#dcd7ce", 0.82)
    granite_cap = b.mat("granite_coping", "#eae6de", 0.78)
    soil = b.mat("soil_dark", "#4d3524", 0.90)
    shrub_a = b.mat("shrub_emerald", "#2d943e", 0.78)
    shrub_b = b.mat("shrub_bright", "#46b852", 0.76)
    stem = b.mat("leaf_stem", "#35883c", 0.78)
    fl_red = b.mat("blossom_red", "#ef3b42", 0.65)
    fl_gold = b.mat("blossom_gold", "#fbbf24", 0.65)
    fl_mag = b.mat("blossom_magenta", "#e13690", 0.65)
    fl_blue = b.mat("blossom_skyblue", "#38bdf8", 0.65)

    # Raised pale-granite octagonal curb ring (clean manifold 8-sided annulus -> zero corner Z-fighting!)
    def oct_ring(r_out, r_in, z0, z1, mat_key):
        tb = bmesh.new()
        ob, ot, ib, it = [], [], [], []
        for i in range(8):
            ang = 2.0 * math.pi * i / 8.0 + math.pi / 8.0
            # Scale by 1/cos(pi/8) so flat-to-flat outer span is exact 2 * r_out = 2.60m!
            sec = 1.0 / math.cos(math.pi / 8.0)
            ca, sa = math.cos(ang) * sec, math.sin(ang) * sec
            ob.append(tb.verts.new((ca * r_out, sa * r_out, z0)))
            ot.append(tb.verts.new((ca * r_out, sa * r_out, z1)))
            ib.append(tb.verts.new((ca * r_in, sa * r_in, z0)))
            it.append(tb.verts.new((ca * r_in, sa * r_in, z1)))
        for i in range(8):
            j = (i + 1) % 8
            tb.faces.new([ot[i], ot[j], it[j], it[i]])
            tb.faces.new([ib[i], ib[j], ob[j], ob[i]])
            tb.faces.new([ob[i], ob[j], ot[j], ot[i]])
            tb.faces.new([it[i], it[j], ib[j], ib[i]])
        bmesh.ops.recalc_face_normals(tb, faces=tb.faces)
        b._append_bm(tb, mat_key, None, smooth=False)

    # Deep hillside foundation skirt (z = -0.95 .. 0.00m, battered +0.04m outward at z = -0.95m)
    def oct_pts(r_flat):
        sec = 1.0 / math.cos(math.pi / 8.0)
        return [
            (
                math.cos(2.0 * math.pi * i / 8.0 + math.pi / 8.0) * sec * r_flat,
                math.sin(2.0 * math.pi * i / 8.0 + math.pi / 8.0) * sec * r_flat,
            )
            for i in range(8)
        ]

    b.battered_frustum(oct_pts(1.29), oct_pts(1.25), -0.95, 0.00, granite, cap_bot=True, cap_top=True, smooth=False)

    oct_ring(1.25, 1.02, 0.00, 0.28, granite)
    oct_ring(1.30, 0.99, 0.28, 0.34, granite_cap)

    # Rich dark soil mound inside the octagonal planter (crowning at z = 0.39m)
    b.cyl(0, 0, 0.16, 1.05, 1.03, 0.30, soil, verts=8, smooth=False)
    b.sphere(0, 0, 0.24, 1.01, 1.01, 0.16, soil, u=8, v=5, half=True, smooth=False)

    # Sculpted low-poly emerald boxwood shrub center (crowning cleanly at z = 0.95m)
    b.ico_foliage(0.0, 0.0, 0.64, 0.44, 0.44, 0.31, shrub_a, subdiv=2)
    for k in range(5):
        ang = 2.0 * math.pi * k / 5.0 + 0.2
        b.ico_foliage(
            math.cos(ang) * 0.26,
            math.sin(ang) * 0.26,
            0.54,
            0.26,
            0.25,
            0.22,
            shrub_b if k % 2 == 0 else shrub_a,
            subdiv=1,
            rot=(0.1, 0.15, ang),
        )

    # 14 colorful low-poly tulip/marigold flower clusters around the soil mound
    palette = [fl_red, fl_gold, fl_mag, fl_blue]
    # Outer ring of 9 clusters + inner ring of 5 clusters = 14 clusters
    idx_c = 0
    for i in range(9):
        ang = 2.0 * math.pi * i / 9.0 + 0.12
        rr = 0.76
        fx, fy = math.cos(ang) * rr, math.sin(ang) * rr
        col = palette[idx_c % 4]
        ctr = fl_gold if col != fl_gold else fl_red
        b.lowpoly_flower_cluster(fx, fy, 0.33, stem, shrub_b, col, center_mat=ctr, scale=1.00)
        idx_c += 1
    for i in range(5):
        ang = 2.0 * math.pi * i / 5.0 + 0.48
        rr = 0.53
        fx, fy = math.cos(ang) * rr, math.sin(ang) * rr
        col = palette[(idx_c + 1) % 4]
        ctr = fl_gold if col != fl_gold else fl_mag
        b.lowpoly_flower_cluster(fx, fy, 0.36, stem, shrub_b, col, center_mat=ctr, scale=0.95)
        idx_c += 1

    b.export(os.path.join(SIMPLEPOLY_OUT, "sp_flowerbed_round.glb"), allow_underground_skirt=True)


def build_sp_flowerbed_rect():
    """sp_flowerbed_rect.glb (~3.2m x 1.35m, above-ground 0.00..+0.85m + foundation skirt to -0.95m):
    Raised pale-granite curbed planter bed with low-poly manicured bushes & vibrant rows
    of red/yellow/pink blossoms, plus deep battered pale-granite hillside foundation skirt.
    """
    b = Builder("sp_flowerbed_rect")
    granite = b.mat("granite_wall", "#dcd7ce", 0.82)
    granite_cap = b.mat("granite_cap", "#ece8e0", 0.78)
    soil = b.mat("soil_bed", "#4d3524", 0.90)
    shrub_a = b.mat("hedge_emerald", "#2d943e", 0.78)
    shrub_b = b.mat("hedge_spring", "#48ba54", 0.76)
    stem = b.mat("leaf_stem", "#35883c", 0.78)
    fl_red = b.mat("blossom_red", "#ef3b42", 0.65)
    fl_yel = b.mat("blossom_yellow", "#fbbf24", 0.65)
    fl_pnk = b.mat("blossom_pink", "#f472b6", 0.65)

    # Deep hillside foundation skirt (z = -0.95 .. 0.00m, battered +0.04m outward from planter wall)
    b.chamfered_rect_frustum(
        hx_bot=1.60,
        hy_bot=0.685,
        c_bot=0.025,
        hx_top=1.56,
        hy_top=0.645,
        c_top=0.020,
        z_bot=-0.95,
        z_top=0.00,
        mat_key=granite,
        cap_bot=True,
        cap_top=True,
        smooth=False,
    )

    # Raised pale-granite curbed planter walls (outer coping 3.20m x 1.35m, height 0.34m)
    for sy in (-0.555, 0.555):
        b.box(0.0, sy, 0.14, 3.08, 0.18, 0.28, granite, bevel=0.02)
        b.box(0.0, sy, 0.31, 3.20, 0.24, 0.06, granite_cap, bevel=0.015)
    for sx in (-1.47, 1.47):
        b.box(sx, 0.0, 0.14, 0.18, 1.24, 0.28, granite, bevel=0.02)
        b.box(sx, 0.0, 0.31, 0.26, 1.35, 0.06, granite_cap, bevel=0.015)
    # 4 corner granite piers
    for sx in (-1.48, 1.48):
        for sy in (-0.56, 0.56):
            b.box(sx, sy, 0.175, 0.24, 0.23, 0.35, granite_cap, bevel=0.02)

    # Rich dark soil bed inside
    b.box(0.0, 0.0, 0.17, 2.86, 0.98, 0.30, soil, bevel=0.04)
    b.box(0.0, 0.0, 0.33, 2.68, 0.80, 0.06, soil, bevel=0.025)

    # 3 manicured low-poly emerald bushes along center spine (crowning at z = 0.85m)
    for idx, bx in enumerate((-0.96, 0.0, 0.96)):
        h_r = 0.26 if idx == 1 else 0.24
        b.ico_foliage(bx, 0.0, 0.59 if idx == 1 else 0.57, 0.38, 0.28, h_r, shrub_a, subdiv=2)
        b.ico_foliage(bx - 0.18, 0.05, 0.50, 0.22, 0.20, 0.18, shrub_b, subdiv=1)
        b.ico_foliage(bx + 0.18, -0.05, 0.50, 0.22, 0.20, 0.18, shrub_b, subdiv=1)

    # Vibrant front & back rows of red, yellow, and pink blossom clusters (14 clusters)
    colors = [fl_red, fl_yel, fl_pnk]
    xs = [-1.22, -0.82, -0.42, 0.0, 0.42, 0.82, 1.22]
    for r_idx, fy in enumerate((-0.30, 0.30)):
        for c_idx, fx in enumerate(xs):
            col = colors[(c_idx + r_idx) % 3]
            ctr = fl_yel if col != fl_yel else fl_red
            b.lowpoly_flower_cluster(fx, fy, 0.34, stem, shrub_b, col, center_mat=ctr, scale=0.95)

    b.export(os.path.join(SIMPLEPOLY_OUT, "sp_flowerbed_rect.glb"), allow_underground_skirt=True)


def build_sp_pergola_gazebo():
    """sp_pergola_gazebo.glb (~4.6m x 3.8m, above-ground 0.00..+3.30m + 4 corner piers to -0.95m):
    SimplePoly timber & charcoal-steel park pergola pavilion with 4 corner stone plinth bases
    (+ 0.56m x 0.56m deep stone foundation piers), warm cedar timber posts, overhanging
    rafters/trellis beams & climbing green foliage clusters on top.
    """
    b = Builder("sp_pergola_gazebo")
    granite = b.mat("granite_plinth", "#dad5cc", 0.84)
    steel = b.mat("steel_charcoal", "#2d3540", 0.36, metallic=0.74)
    cedar = b.mat("cedar_timber", "#b87236", 0.76)
    cedar_d = b.mat("cedar_beam", "#a05f2a", 0.78)
    vine_a = b.mat("leaf_vine_a", "#2f963f", 0.76)
    vine_b = b.mat("leaf_vine_b", "#4ab956", 0.74)
    blossom = b.mat("vine_blossom", "#f472b6", 0.66)

    px, py = 1.72, 1.32
    # 4 corner stone plinth bases grounded at z = 0 (+ deep -0.95m piers) + charcoal-steel post shoes + cedar posts
    for sx in (-px, px):
        for sy in (-py, py):
            # Sturdy pale-granite hillside foundation pier (0.56m x 0.56m, z = -0.95..0.00m)
            b.box(sx, sy, -0.475, 0.56, 0.56, 0.95, granite, bevel=0.025)
            # Chamfered pale-granite plinth (z = 0..0.38m)
            b.box(sx, sy, 0.19, 0.44, 0.44, 0.38, granite, bevel=0.03)
            b.box(sx, sy, 0.40, 0.36, 0.36, 0.05, granite, bevel=0.015)
            # Charcoal-steel anchor shoe (z = 0.42..0.58m)
            b.box(sx, sy, 0.50, 0.25, 0.25, 0.16, steel, bevel=0.012)
            # Warm cedar timber column (z = 0.44..2.80m)
            b.box(sx, sy, 1.62, 0.21, 0.21, 2.36, cedar, bevel=0.02)
            # Top charcoal-steel gusset collar
            b.box(sx, sy, 2.74, 0.24, 0.24, 0.12, steel, bevel=0.01)

            # Diagonal knee braces along X and Y
            sgn_x = -1.0 if sx > 0 else 1.0
            sgn_y = -1.0 if sy > 0 else 1.0
            b.box(sx + sgn_x * 0.32, sy, 2.48, 0.72, 0.11, 0.12, cedar_d, rot=(0, -sgn_x * 0.72, 0), bevel=0.015)
            b.box(sx, sy + sgn_y * 0.30, 2.48, 0.11, 0.68, 0.12, cedar_d, rot=(sgn_y * 0.72, 0, 0), bevel=0.015)

    # Twin main longitudinal cedar carrying beams along X (4.56m wide, y = +-1.32m, z = 2.86m)
    for sy in (-py, py):
        for off_y in (-0.115, 0.115):
            b.box(0.0, sy + off_y, 2.86, 4.44, 0.085, 0.22, cedar_d, bevel=0.018)
            # Sculpted SimplePoly chamfered beam end caps
            for sgn in (-1, 1):
                b.box(sgn * 2.21, sy + off_y, 2.89, 0.12, 0.082, 0.15, cedar_d, rot=(0, sgn * -0.35, 0), bevel=0.01)

    # 7 overhanging cross-rafters along Y (3.80m deep, z = 3.04m)
    for i in range(7):
        rx = -1.98 + i * 0.66
        b.box(rx, 0.0, 3.04, 0.105, 3.80, 0.16, cedar, bevel=0.015)
        b.box(rx, -py, 2.96, 0.13, 0.14, 0.06, steel, bevel=0.008)
        b.box(rx, py, 2.96, 0.13, 0.14, 0.06, steel, bevel=0.008)

    # 6 top trellis purlins along X (4.60m wide, z = 3.16m)
    for k in range(6):
        ry = -1.55 + k * 0.62
        b.box(0.0, ry, 3.16, 4.60, 0.065, 0.075, cedar_d, bevel=0.01)

    # Lush climbing low-poly green foliage clusters draped over the trellis roof (crowning at z = 3.30m)
    foliage_spots = [
        (-1.45, -0.95, 3.19, 0.42, 0.36, 0.11),
        (-0.85, -0.45, 3.20, 0.48, 0.40, 0.10),
        (-0.20, 0.15, 3.20, 0.52, 0.44, 0.10),
        (0.55, 0.65, 3.19, 0.46, 0.38, 0.11),
        (1.25, 0.95, 3.18, 0.44, 0.36, 0.11),
        (-1.25, 0.85, 3.18, 0.38, 0.34, 0.10),
        (1.10, -0.80, 3.18, 0.40, 0.35, 0.11),
    ]
    for idx, (fx, fy, fz, rx, ry, rz) in enumerate(foliage_spots):
        b.ico_foliage(fx, fy, fz, rx, ry, rz, vine_a if idx % 2 == 0 else vine_b, subdiv=1)
        b.ico_foliage(fx + 0.12, fy - 0.08, fz + 0.02, 0.09, 0.09, 0.07, blossom, subdiv=1)

    # Climbing vine clusters wrapping two opposite cedar corner posts
    for (vx, vy) in ((-px, -py), (px, py)):
        for k in range(5):
            ang = k * 1.15
            vz = 0.72 + k * 0.44
            b.ico_foliage(
                vx + math.cos(ang) * 0.14,
                vy + math.sin(ang) * 0.14,
                vz,
                0.17,
                0.16,
                0.15,
                vine_b if k % 2 == 0 else vine_a,
                subdiv=1,
            )

    b.export(os.path.join(SIMPLEPOLY_OUT, "sp_pergola_gazebo.glb"), allow_underground_skirt=True)


def build_sp_picket_fence():
    """sp_picket_fence.glb (~2.4m wide along X x 0.18m deep x 0.92m tall):
    Modular SimplePoly warm-wood garden fence span with 2 sturdy end posts (capped),
    2 horizontal rails, and pointed low-poly wooden pickets.
    """
    b = Builder("sp_picket_fence")
    post_w = b.mat("wood_post", "#b67236", 0.78)
    cap_w = b.mat("wood_cap", "#9e5e28", 0.76)
    picket_a = b.mat("wood_picket_a", "#cf8e4c", 0.76)
    picket_b = b.mat("wood_picket_b", "#c48241", 0.76)
    iron = b.mat("iron_nail", "#353d47", 0.40, metallic=0.72)

    # 2 sturdy end posts at x = +-1.11m (total width with post caps = 2.40m, depth = 0.18m, height = 0.92m)
    for sx in (-1.11, 1.11):
        b.box(sx, 0.015, 0.425, 0.14, 0.13, 0.85, post_w, bevel=0.014)
        # Collar trim + crisp 4-sided pyramidal post cap crowning cleanly at z = 0.92m!
        b.box(sx, 0.015, 0.858, 0.18, 0.15, 0.024, cap_w, bevel=0.005)
        b.cone(sx, 0.015, 0.895, 0.088 * math.sqrt(2.0), 0.050, cap_w, verts=4, rot=(0, 0, math.pi * 0.25), smooth=False)

    # 2 horizontal rails spanning cleanly from x = -1.18m to +1.18m
    for rz in (0.23, 0.67):
        b.box(0.0, 0.015, rz, 2.34, 0.056, 0.076, post_w, bevel=0.008)

    # 11 pointed low-poly wooden pickets mounted on front (-Y) side of rails
    n_pickets = 11
    for i in range(n_pickets):
        px = -0.92 + (1.84 * i) / (n_pickets - 1)
        mk = picket_a if i % 2 == 0 else picket_b
        # Picket shaft (z = 0.05..0.77m)
        b.box(px, -0.048, 0.41, 0.098, 0.030, 0.72, mk, bevel=0.006)
        # Crisp pointed triangular gable tip (z = 0.77..0.88m)
        b.prism(
            [(-0.049, 0.0), (0.049, 0.0), (0.0, 0.11)],
            -0.015,
            0.015,
            mk,
            cx=px,
            cy=-0.048,
            cz=0.77,
            rot=(math.pi * 0.5, 0, 0),
        )
        for rz in (0.23, 0.67):
            b.box(px, -0.068, rz, 0.014, 0.008, 0.014, iron)

    b.export(os.path.join(SIMPLEPOLY_OUT, "sp_picket_fence.glb"))


def build_sp_trimmed_hedge():
    """sp_trimmed_hedge.glb (~2.4m wide along X x 0.62m deep x 0.88m tall):
    Modular chamfered low-poly lush emerald boxwood hedge with subtle multi-tone leaf clusters
    & tiny white/pink blossoms.
    """
    b = Builder("sp_trimmed_hedge")
    soil = b.mat("soil_mulch", "#4e3625", 0.90)
    hedge_main = b.mat("hedge_emerald", "#2b8e3b", 0.78)
    hedge_light = b.mat("hedge_fresh", "#44b54f", 0.76)
    hedge_deep = b.mat("hedge_deep", "#21722e", 0.80)
    bl_white = b.mat("blossom_white", "#f8fafc", 0.65)
    bl_pink = b.mat("blossom_pink", "#f472b6", 0.65)

    # Subtle dark soil/root mulch base grounded cleanly at z = 0
    b.box(0.0, 0.0, 0.025, 2.28, 0.44, 0.05, soil, bevel=0.015)

    # Main chamfered low-poly boxwood hedge core (z = 0.02..0.85m, width = 2.40m)
    b.box(0.0, 0.0, 0.435, 2.40, 0.57, 0.83, hedge_main, bevel=0.11, segs=1, smooth=False)

    # Multi-tone faceted SimplePoly leaf clusters breaking up top & side silhouettes (~2.40m x 0.62m x 0.88m)
    puffs = [
        (-0.92, -0.10, 0.74, 0.28, 0.21, 0.14, hedge_light),
        (-0.46, 0.11, 0.75, 0.30, 0.20, 0.13, hedge_main),
        (0.02, -0.08, 0.75, 0.32, 0.22, 0.13, hedge_light),
        (0.50, 0.09, 0.74, 0.29, 0.21, 0.14, hedge_main),
        (0.94, -0.06, 0.74, 0.26, 0.20, 0.13, hedge_light),
        (-0.72, -0.20, 0.46, 0.22, 0.11, 0.20, hedge_light),
        (0.0, -0.21, 0.50, 0.26, 0.10, 0.22, hedge_deep),
        (0.72, -0.20, 0.45, 0.22, 0.11, 0.19, hedge_light),
        (-0.55, 0.20, 0.48, 0.24, 0.11, 0.20, hedge_deep),
        (0.55, 0.20, 0.48, 0.24, 0.11, 0.20, hedge_light),
    ]
    for px, py, pz, rx, ry, rz, mk in puffs:
        b.ico_foliage(px, py, pz, rx, ry, rz, mk, subdiv=1)

    # Tiny cheerful white & soft-pink blossom buds nestled on the sunlit top/front faces
    buds = [
        (-0.88, -0.24, 0.78, bl_white),
        (-0.52, -0.27, 0.62, bl_pink),
        (-0.22, -0.22, 0.84, bl_white),
        (0.14, -0.28, 0.56, bl_pink),
        (0.46, -0.20, 0.83, bl_white),
        (0.84, -0.26, 0.68, bl_pink),
        (-0.35, 0.22, 0.82, bl_pink),
        (0.32, 0.24, 0.79, bl_white),
        (0.98, 0.08, 0.76, bl_white),
    ]
    for bx, by, bz, mk in buds:
        b.ico_foliage(bx, by, bz, 0.048, 0.048, 0.042, mk, subdiv=1)

    b.export(os.path.join(SIMPLEPOLY_OUT, "sp_trimmed_hedge.glb"))


def build_sp_drinking_fountain():
    """sp_drinking_fountain.glb (~0.75m x 0.75m, above-ground 0.00..+1.08m + granite pedestal skirt to -0.80m):
    Pale granite & chrome SimplePoly park drinking fountain with basin and hillside foundation pedestal.
    """
    b = Builder("sp_drinking_fountain")
    granite = b.mat("granite_body", "#dcd7ce", 0.82)
    granite_d = b.mat("granite_trim", "#c7c1b6", 0.85)
    chrome = b.mat("chrome_metal", "#dce5ec", 0.18, metallic=0.90)
    iron = b.mat("iron_grate", "#353d47", 0.40, metallic=0.72)
    water = b.mat("water_basin", "#39cbe0", 0.12, alpha=0.84, coat=0.9)

    # Deep pale-granite hillside pedestal foundation skirt (z = -0.80..0.00m)
    b.chamfered_rect_frustum(
        hx_bot=0.375,
        hy_bot=0.375,
        c_bot=0.035,
        hx_top=0.355,
        hy_top=0.355,
        c_top=0.032,
        z_bot=-0.80,
        z_top=0.00,
        mat_key=granite_d,
        cap_bot=True,
        cap_top=True,
        smooth=False,
    )

    # Octagonal/chamfered pale-granite base pad (0.75m x 0.75m x 0.075m grounded at z = 0)
    b.box(0.0, 0.0, 0.0375, 0.75, 0.75, 0.075, granite_d, bevel=0.08, segs=1, smooth=False)
    # Recessed dark drainage grate on front apron + cute ground-level pet water dish on right
    b.box(0.0, -0.23, 0.076, 0.24, 0.16, 0.012, iron, bevel=0.003)
    b.cyl(0.21, -0.18, 0.105, 0.115, 0.130, 0.06, granite, verts=8, smooth=False)
    b.cyl(0.21, -0.18, 0.128, 0.092, 0.092, 0.018, water, verts=8, smooth=False)

    # Chamfered octagonal pale-granite pedestal column (z = 0.075..0.80m)
    b.cyl(0.0, 0.04, 0.13, 0.21, 0.185, 0.11, granite_d, verts=8, smooth=False)
    b.cyl(0.0, 0.04, 0.49, 0.175, 0.155, 0.62, granite, verts=8, smooth=False)
    # Chrome front push-button escutcheon facing -Y
    b.cyl(0.0, -0.115, 0.64, 0.042, 0.042, 0.022, chrome, verts=8, rot=(math.pi * 0.5, 0, 0), smooth=False)
    b.cyl(0.0, -0.128, 0.64, 0.022, 0.022, 0.020, iron, verts=8, rot=(math.pi * 0.5, 0, 0), smooth=False)

    # Flaring octagonal pale-granite drinking basin (z = 0.80..0.95m, outer diameter ~0.56m)
    b.lathe(
        [
            (0.155, 0.80),
            (0.255, 0.86),
            (0.285, 0.92),
            (0.285, 0.955),
            (0.235, 0.955),
            (0.210, 0.89),
            (0.040, 0.885),
        ],
        granite,
        verts=8,
        cx=0.0,
        cy=0.04,
        cz=0.0,
        smooth=False,
    )
    # Brushed chrome inner bowl liner + drain + water shimmer
    b.cyl(0.0, 0.04, 0.895, 0.215, 0.232, 0.045, chrome, verts=12, smooth=False)
    b.cyl(0.0, 0.04, 0.916, 0.185, 0.185, 0.008, water, verts=12, smooth=False)
    b.cyl(0.0, 0.04, 0.921, 0.035, 0.035, 0.008, iron, verts=8, smooth=False)

    # Chrome bubbler spout + hygienic chrome hood guard crowning at z = 1.08m
    b.cyl(0.0, 0.16, 0.96, 0.028, 0.024, 0.08, chrome, verts=8, smooth=False)
    b.tube(
        [
            (0.0, 0.16, 0.99),
            (0.0, 0.14, 1.045),
            (0.0, 0.085, 1.055),
        ],
        0.013,
        chrome,
        segs=8,
        smooth=False,
    )
    # Curved chrome mouth-guard arch reaching z = 1.08m
    b.box(0.0, 0.165, 1.035, 0.075, 0.055, 0.09, chrome, bevel=0.015)

    b.export(os.path.join(SIMPLEPOLY_OUT, "sp_drinking_fountain.glb"), allow_underground_skirt=True)


def build_sp_park_bollard():
    """sp_park_bollard.glb (~0.28m diameter x 0.88m tall):
    Charcoal cast-iron bollard with warm gold reflective top band.
    """
    b = Builder("sp_park_bollard")
    iron = b.mat("iron_bollard", "#2a313a", 0.36, metallic=0.74)
    gold_band = b.mat(
        "gold_glow_band",
        "#f3c43b",
        0.20,
        metallic=0.82,
        emission_hex="#f0b828",
        emission_strength=0.28,
    )

    # Grounded flanged base collar (0.28m diameter -> r = 0.14m at z = 0)
    b.lathe(
        [
            (0.140, 0.000),
            (0.140, 0.032),
            (0.118, 0.068),
            (0.106, 0.090),
            (0.104, 0.560),
            (0.094, 0.575),
            (0.104, 0.590),
            (0.104, 0.655),
        ],
        iron,
        verts=12,
        smooth=False,
    )
    # Warm gold reflective top band (z = 0.655..0.755m)
    b.cyl(0, 0, 0.705, 0.106, 0.105, 0.10, gold_band, verts=12, smooth=False)

    # Beveled domed cast-iron cap crowning at z = 0.88m
    b.lathe(
        [
            (0.106, 0.755),
            (0.106, 0.805),
            (0.092, 0.845),
            (0.058, 0.870),
            (0.012, 0.880),
        ],
        iron,
        verts=12,
        smooth=False,
    )

    b.export(os.path.join(SIMPLEPOLY_OUT, "sp_park_bollard.glb"))


def build_sp_bus_shelter():
    """sp_bus_shelter.glb (~3.6m x 1.55m, above-ground 0.00..+2.55m + stone/concrete base slab to -0.80m):
    SimplePoly modern charcoal-frame transit/park shelter with translucent blue-tinted
    glass roof/back, wooden bench, city map panel & hillside concrete/stone foundation slab. Front opening faces -Y.
    """
    b = Builder("sp_bus_shelter")
    steel = b.mat("steel_frame", "#2a313b", 0.34, metallic=0.76)
    chrome = b.mat("chrome_clamp", "#d6e0e8", 0.20, metallic=0.88)
    granite = b.mat("granite_foot", "#d8d3c9", 0.84)
    glass_blue = b.mat("glass_blue_tint", "#56c2ea", 0.12, metallic=0.10, alpha=0.44, coat=0.85, double_sided=True)
    oak = b.mat("wood_bench", "#cc8a46", 0.74)
    led_strip = b.mat("lamp_glow_led", "#fff8e6", 0.15, emission_hex="#fff1c9", emission_strength=1.15)
    # Stylized 3D city map & transit badge materials
    map_bg = b.mat("map_light_cream", "#f4f1e6", 0.45, emission_hex="#f4f1e6", emission_strength=0.18)
    map_river = b.mat("map_light_river", "#38bdf8", 0.35, emission_hex="#38bdf8", emission_strength=0.24)
    map_park = b.mat("map_light_park", "#4ade80", 0.45, emission_hex="#4ade80", emission_strength=0.18)
    map_line_r = b.mat("map_light_red", "#ef4444", 0.35, emission_hex="#ef4444", emission_strength=0.30)
    map_line_y = b.mat("map_light_yel", "#facc15", 0.35, emission_hex="#facc15", emission_strength=0.30)

    # Full-footprint concrete/stone hillside foundation slab (z = -0.80..0.00m) beneath all columns & bench
    b.chamfered_rect_frustum(
        hx_bot=1.78,
        hy_bot=0.70,
        c_bot=0.040,
        hx_top=1.75,
        hy_top=0.68,
        c_top=0.035,
        z_bot=-0.80,
        z_top=0.00,
        mat_key=granite,
        cx=0.0,
        cy=0.035,
        cap_bot=True,
        cap_top=True,
        smooth=False,
    )

    # 3 Rear main structural charcoal columns + ground granite plinth pads (z = 0..2.38m)
    col_xs = (-1.62, -0.35, 0.92, 1.62)
    for cx in col_xs:
        b.box(cx, 0.58, 0.025, 0.18, 0.18, 0.05, granite, bevel=0.01)
        b.box(cx, 0.58, 1.21, 0.10, 0.10, 2.34, steel, bevel=0.012)
    # Front-right lightbox column & front-left windscreen column
    for cx in (-1.62, 1.62):
        b.box(cx, -0.52, 0.025, 0.16, 0.16, 0.05, granite, bevel=0.01)
        b.box(cx, -0.52, 1.22, 0.09, 0.09, 2.36, steel, bevel=0.012)

    # Rear horizontal transom rails
    for rz in (0.20, 2.26):
        b.box(-0.35, 0.58, rz, 2.54, 0.06, 0.06, steel, bevel=0.008)
    b.box(-1.62, 0.03, 0.20, 0.06, 1.08, 0.06, steel, bevel=0.008)
    b.box(-1.62, 0.03, 2.26, 0.06, 1.08, 0.06, steel, bevel=0.008)

    # Translucent blue-tinted back glass panels & left windscreen panel + chrome clamps
    for gx in (-0.985, 0.285):
        b.box(gx, 0.58, 1.23, 1.18, 0.022, 1.98, glass_blue)
        for cz in (0.45, 2.00):
            for sx in (-0.54, 0.54):
                b.box(gx + sx, 0.58, cz, 0.06, 0.05, 0.04, chrome, bevel=0.005)
    b.box(-1.62, 0.03, 1.23, 0.022, 1.02, 1.98, glass_blue)

    # Cantilevered modern charcoal-steel canopy roof frame (~3.60m x 1.55m, z = 2.36..2.55m)
    tilt_r = 0.07  # gentle upward pitch toward front (-Y)
    # Perimeter roof fascia beams
    b.box(0.0, 0.68, 2.40, 3.60, 0.11, 0.11, steel, bevel=0.015)
    b.box(0.0, -0.71, 2.495, 3.60, 0.11, 0.11, steel, bevel=0.015)
    for rx in (-1.745, -0.58, 0.58, 1.745):
        b.box(rx, -0.015, 2.45, 0.09, 1.50, 0.10, steel, rot=(tilt_r, 0, 0), bevel=0.012)
    # 3 translucent blue-tinted glass roof skylight panels
    for gx in (-1.16, 0.0, 1.16):
        b.box(gx, -0.015, 2.46, 1.08, 1.32, 0.028, glass_blue, rot=(tilt_r, 0, 0))
    # Warm LED ceiling light bar underneath canopy
    b.box(-0.30, 0.12, 2.36, 2.15, 0.10, 0.035, led_strip, bevel=0.008)

    # Transit 'H' Stop Emblem Badge mounted cleanly on front-left column/fascia (z <= 2.55m)
    b.box(-1.62, -0.585, 2.12, 0.22, 0.03, 0.22, map_line_y, bevel=0.015)
    b.cyl(-1.62, -0.602, 2.12, 0.088, 0.088, 0.015, map_park, verts=12, rot=(math.pi * 0.5, 0, 0), smooth=False)
    b.text_3d("H", -1.62, -0.612, 2.12, 0.10, 0.11, 0.016, map_line_y, "front", res_u=2)

    # Warm honey-oak wooden shelter bench inside (x = -0.36m, y = 0.28m, z = 0.46m)
    for bx in (-1.08, 0.36):
        # Cantilever steel bracket from rear column/beam + grounded support leg
        b.box(bx, 0.42, 0.43, 0.06, 0.44, 0.06, steel, bevel=0.008)
        b.box(bx, 0.26, 0.22, 0.055, 0.055, 0.44, steel, bevel=0.008)
    for k, sy in enumerate((0.16, 0.26, 0.36)):
        b.box(-0.36, sy, 0.465, 1.88, 0.082, 0.032, oak, bevel=0.007)
    # Warm wooden backrest bar mounted on rear glass frame
    b.box(-0.36, 0.53, 0.78, 1.88, 0.032, 0.11, oak, bevel=0.007)

    # Illuminated City Map & Timetable Lightbox Panel on right side (x = 0.92..1.62 -> right bay y = 0.03)
    # Rear-right bay (x = 1.27, y = 0.03) oriented perpendicular so commuters see the city map from front (-Y) and inside (-X)!
    b.box(1.27, 0.03, 1.24, 0.74, 0.12, 1.72, steel, bevel=0.018)
    # Front-facing (-Y) City Map display board
    b.box(1.27, -0.032, 1.24, 0.62, 0.016, 1.52, map_bg)
    # Header bar
    b.box(1.27, -0.042, 1.88, 0.60, 0.014, 0.16, steel)
    b.text_3d("CITY MAP", 1.27, -0.052, 1.88, 0.48, 0.09, 0.012, map_bg, "front", res_u=2)
    # Stylized low-poly green parks on the map
    b.box(1.13, -0.042, 1.44, 0.22, 0.010, 0.26, map_park)
    b.box(1.41, -0.042, 0.98, 0.20, 0.010, 0.30, map_park)
    # Winding blue river ribbon across the city map
    b.box(1.27, -0.043, 1.24, 0.60, 0.012, 0.065, map_river, rot=(0, 0.42, 0))
    # Red & Yellow transit metro lines + station nodes
    b.box(1.25, -0.046, 1.26, 0.52, 0.012, 0.024, map_line_r, rot=(0, -0.55, 0))
    b.box(1.27, -0.046, 1.18, 0.54, 0.012, 0.024, map_line_y, rot=(0, 0.15, 0))
    for sx, sz in ((1.10, 1.42), (1.26, 1.25), (1.42, 1.08), (1.14, 1.15), (1.44, 1.22)):
        b.cyl(sx, -0.052, sz, 0.022, 0.022, 0.012, map_bg, verts=8, rot=(math.pi * 0.5, 0, 0), smooth=False)

    b.export(os.path.join(SIMPLEPOLY_OUT, "sp_bus_shelter.glb"), allow_underground_skirt=True)


# ==============================================================================
# PART 2: MONUMENTAL HEIDELBERGER SCHLOSS (~22m x 15m x 19m, ZERO FLOATING BASEPLATE!)
# ==============================================================================

def build_heidelberger_schloss():
    """Monumental Rebuild of public/assets/models/landmarks/heidelberger_schloss.glb:
    - ~22m x 15m in Blender meters, ~19m tall, grounded cleanly at z = 0 with NO overhanging
      green lawn slab — outer red-sandstone castle walls & corner tower bases sit flush at z = 0!
    - U-shaped courtyard composition: Friedrichsbau (north/back), Ottheinrichsbau (east/right),
      Ruprechtsbau (west/left), ornate cream sandstone window pediments, pilasters & stringcourses,
      steep slate-grey gable roofs with dormers & Renaissance Ziergiebel.
    - Imposing Gatehouse Tower (Torturm) facing front (-Y) with arched portal, wrought-iron
      portcullis & golden clock face.
    - 4 grand round/octagonal corner watchtowers (Dicker Turm, Glockenturm, Apothekerturm,
      Krautturm) topped with weathered patina copper-green (#48a084) onion/conical spires.
    - Inner sandstone courtyard terrace with stone balustrade overlooking the front (-Y).
    """
    b = Builder("heidelberger_schloss")
    sand = b.mat("sandstone_red", "#b85842", 0.85)
    sand_d = b.mat("sandstone_dark", "#964330", 0.87)
    sand_court = b.mat("cobble_sandstone", "#a8523d", 0.86)
    cream = b.mat("stone_cream", "#eadac2", 0.80)
    slate = b.mat("roof_slate", "#3b4450", 0.78)
    copper = b.mat("copper_patina", "#48a084", 0.40, metallic=0.48)
    glass = b.mat("glass_palace", "#243b4d", 0.15, metallic=0.22, coat=0.75)
    iron = b.mat("iron_portcullis", "#262b31", 0.42, metallic=0.78)
    oak_gate = b.mat("wood_gate", "#5c3820", 0.80)
    gold = b.mat("gold_clock", "#efc242", 0.24, metallic=0.88)
    dial = b.mat("iron_dial", "#1a222d", 0.32, metallic=0.4)

    # ------------------------------------------------------------------
    # 1) FLUSH SANDSTONE FORTRESS SOCLE & INNER COURTYARD TERRACE (z = 0..2.8m)
    #    Strictly inside the outer castle wall/tower perimeter — ZERO green slab!
    # ------------------------------------------------------------------
    # Raised inner Schlosshof courtyard deck bounded strictly inside the U-wings & front Altan wall
    b.box(0.0, -1.2, 1.40, 14.8, 8.8, 2.80, sand_d, bevel=0.06)
    b.box(0.0, -1.2, 2.82, 14.4, 8.4, 0.08, sand_court, bevel=0.02)

    # Front Altan terrace retaining wall (y = -5.45m, z = 0.0..2.85m) with sandstone buttresses
    b.box(0.0, -5.35, 1.425, 15.6, 0.90, 2.85, sand_d, bevel=0.05)
    b.box(0.0, -5.42, 2.86, 15.9, 1.05, 0.22, cream, bevel=0.03)
    for bx in (-6.2, -4.6, -3.0, 3.0, 4.6, 6.2):
        # Battered red-sandstone wall buttress grounded flush at z = 0
        b.box(bx, -5.78, 1.35, 0.56, 0.48, 2.70, sand, bevel=0.04)
        b.box(bx, -5.82, 0.40, 0.68, 0.58, 0.80, sand_d, bevel=0.03)

    # Stone balustrade along the front courtyard terrace overlooking -Y (flanking Torturm)
    for side_sgn in (-1, 1):
        # Spans x = +-2.35m to +-6.75m at y = -5.65m, z = 2.95..3.90m
        cx_bal = side_sgn * 4.55
        span_bal = 4.30
        b.box(cx_bal, -5.65, 3.03, span_bal, 0.28, 0.14, cream, bevel=0.02)
        b.box(cx_bal, -5.65, 3.84, span_bal + 0.08, 0.32, 0.13, cream, bevel=0.025)
        # End & mid stone piers
        for px_off in (-2.05, 0.0, 2.05):
            b.box(cx_bal + px_off, -5.65, 3.44, 0.30, 0.30, 0.82, cream, bevel=0.02)
        # Carved stone balusters
        for k in range(11):
            bx = cx_bal - 1.85 + k * 0.37
            if abs(bx - cx_bal) < 0.16:
                continue
            b.cyl(bx, -5.65, 3.43, 0.075, 0.055, 0.68, cream, verts=8, smooth=False)

    # ------------------------------------------------------------------
    # 2) NORTH / REAR MAIN PALACE WING: FRIEDRICHSBAU (z = 0..11.2m, roof to 15.4m)
    # ------------------------------------------------------------------
    fy = 3.55
    fw, fd, fh = 15.2, 4.5, 11.2
    b.box(0.0, fy, 0.90, fw + 0.30, fd + 0.30, 1.80, sand_d, bevel=0.05)
    b.box(0.0, fy, fh * 0.5, fw, fd, fh, sand, bevel=0.06)

    # Ornate cream-sandstone Renaissance stringcourses across Friedrichsbau
    for hz in (3.05, 5.85, 8.55, 11.12):
        b.box(0.0, fy, hz, fw + 0.32, fd + 0.32, 0.24, cream, bevel=0.025)

    # Vertical fluted cream-sandstone pilasters on front (-Y courtyard) & rear (+Y) facades
    pil_xs = (-6.4, -3.85, -1.3, 1.3, 3.85, 6.4)
    for px in pil_xs:
        b.box(px, fy - fd * 0.5 - 0.08, 7.1, 0.30, 0.22, 8.0, cream, bevel=0.02)
        b.box(px, fy + fd * 0.5 + 0.08, 6.0, 0.28, 0.20, 9.8, cream, bevel=0.02)

    # 5 bays x 3 stories of Renaissance windows with triangular cream-sandstone pediments!
    win_xs = (-5.12, -2.58, 0.0, 2.58, 5.12)
    for wx in win_xs:
        # Courtyard-facing (-Y) stories above z = 2.8m terrace
        b.window_3d(wx, fy - fd * 0.5, 4.45, 1.10, 1.55, "front", cream, glass, arched=True, pediment=True)
        b.window_3d(wx, fy - fd * 0.5, 7.20, 1.10, 1.55, "front", cream, glass, pediment=True)
        b.window_3d(wx, fy - fd * 0.5, 9.80, 1.02, 1.35, "front", cream, glass, arched=True)
        # Rear outer hillside facade (+Y)
        b.window_3d(wx, fy + fd * 0.5, 4.45, 1.05, 1.50, "back", cream, glass, arched=True)
        b.window_3d(wx, fy + fd * 0.5, 7.20, 1.05, 1.50, "back", cream, glass, pediment=True)
        b.window_3d(wx, fy + fd * 0.5, 9.80, 0.98, 1.30, "back", cream, glass)

    # Grand courtyard palace portal on Friedrichsbau
    b.door_3d(0.0, fy - fd * 0.5, 2.84, 1.75, 2.45, "front", cream, oak_gate, cream, brass_mat=gold, double=True, arched=True, steps=2)

    # Steep slate-grey gable roof on Friedrichsbau (z = 11.2..15.3m)
    b.gable_wall_fill(0.0, fy, 11.2, fw, fd, 4.0, sand, along_x=True)
    b.gable_roof(0.0, fy, 11.2, fw, fd, 4.1, slate, overhang=0.38, along_x=True, ridge_mat=copper)
    b.chimney_3d(-2.2, fy + 0.6, 13.6, 0.78, 0.78, 2.1, sand_d, cream)
    b.chimney_3d(2.2, fy + 0.6, 13.6, 0.78, 0.78, 2.1, sand_d, cream)

    # Twin iconic Friedrichsbau Renaissance stepped/volute ornamental gables (Ziergiebel) facing front (-Y)!
    for gx in (-3.85, 3.85):
        gy = fy - fd * 0.5 - 0.05
        # Tier 1
        b.box(gx, gy, 12.15, 3.10, 0.36, 1.65, sand, bevel=0.03)
        b.box(gx, gy - 0.03, 13.02, 3.32, 0.42, 0.16, cream, bevel=0.02)
        b.window_3d(gx, gy - 0.16, 12.15, 0.92, 1.10, "front", cream, glass, arched=True)
        for sgn in (-1, 1):
            b.cyl(gx + sgn * 1.62, gy, 12.15, 0.24, 0.24, 0.32, cream, verts=10, rot=(math.pi * 0.5, 0, 0))
        # Tier 2
        b.box(gx, gy, 13.78, 1.95, 0.34, 1.35, sand, bevel=0.03)
        b.box(gx, gy - 0.03, 14.50, 2.15, 0.40, 0.15, cream, bevel=0.02)
        # Triangular crown pediment + golden finial
        b.prism([(-1.02, 0.0), (1.02, 0.0), (0.0, 0.95)], -0.18, 0.18, cream, cx=gx, cy=gy, cz=14.56, rot=(math.pi * 0.5, 0, 0))
        b.sphere(gx, gy, 15.65, 0.18, 0.18, 0.22, gold, u=8, v=6)

    # Central slate dormer on Friedrichsbau
    b.box(0.0, fy - 1.35, 12.6, 1.45, 1.35, 1.45, sand, bevel=0.03)
    b.gable_roof(0.0, fy - 1.35, 13.3, 1.50, 1.45, 0.85, slate, overhang=0.15, along_x=False, ridge_mat=copper)
    b.window_3d(0.0, fy - 2.03, 12.6, 0.78, 0.92, "front", cream, glass, arched=True)

    # ------------------------------------------------------------------
    # 3) EAST (RIGHT) OTTHEINRICHSBAU & WEST (LEFT) RUPRECHTSBAU WINGS
    # ------------------------------------------------------------------
    for side_sgn, wing_h in ((1, 10.2), (-1, 9.8)):
        wx_c = side_sgn * 7.35
        wy_c = -1.25
        ww, wd = 3.9, 7.6
        # Grounded flush at z = 0!
        b.box(wx_c, wy_c, 0.90, ww + 0.26, wd + 0.24, 1.80, sand_d, bevel=0.05)
        b.box(wx_c, wy_c, wing_h * 0.5, ww, wd, wing_h, sand, bevel=0.06)

        for hz in (3.05, 5.75, 8.35, wing_h - 0.08):
            b.box(wx_c, wy_c, hz, ww + 0.28, wd + 0.26, 0.22, cream, bevel=0.02)

        inward_dir = "left" if side_sgn > 0 else "right"
        outward_dir = "right" if side_sgn > 0 else "left"
        in_x = wx_c - side_sgn * (ww * 0.5)
        out_x = wx_c + side_sgn * (ww * 0.5)

        # Courtyard-facing & outer Renaissance windows + pilasters
        for py_off in (-2.4, 0.0, 2.4):
            wy_p = wy_c + py_off
            b.window_3d(in_x, wy_p, 4.4, 1.02, 1.45, inward_dir, cream, glass, arched=True, pediment=(side_sgn > 0))
            b.window_3d(in_x, wy_p, 7.1, 1.02, 1.45, inward_dir, cream, glass, pediment=True)
            b.window_3d(out_x, wy_p, 4.4, 1.02, 1.45, outward_dir, cream, glass, arched=True)
            b.window_3d(out_x, wy_p, 7.1, 1.02, 1.45, outward_dir, cream, glass, pediment=(side_sgn > 0))

        for pil_y in (-3.5, -1.2, 1.2, 3.5):
            b.box(in_x - side_sgn * 0.08, wy_c + pil_y, 6.4, 0.20, 0.26, 6.8, cream, bevel=0.02)
            b.box(out_x + side_sgn * 0.08, wy_c + pil_y, 5.2, 0.20, 0.26, 9.2, cream, bevel=0.02)

        # Ottheinrichsbau grand ornate Renaissance courtyard portal on right wing
        if side_sgn > 0:
            b.door_3d(in_x, wy_c, 2.84, 1.45, 2.15, "left", cream, oak_gate, cream, brass_mat=gold, arched=True, steps=2)
            # Decorative Renaissance gable facing front (-Y) at southern end of Ottheinrichsbau
            b.prism([(-1.75, 0.0), (1.75, 0.0), (0.0, 2.8)], -0.18, 0.18, sand, cx=wx_c, cy=wy_c - wd * 0.5 + 0.16, cz=wing_h, rot=(math.pi * 0.5, 0, 0))

        # Steep slate-grey gable roof along Y + dormers
        b.gable_wall_fill(wx_c, wy_c, wing_h, ww, wd, 3.2, sand, along_x=False)
        b.gable_roof(wx_c, wy_c, wing_h, ww, wd, 3.3, slate, overhang=0.34, along_x=False, ridge_mat=copper)
        for dy_off in (-1.6, 1.6):
            dx_d = wx_c - side_sgn * 1.05
            b.box(dx_d, wy_c + dy_off, wing_h + 1.15, 1.15, 1.15, 1.25, sand, bevel=0.025)
            b.gable_roof(dx_d, wy_c + dy_off, wing_h + 1.75, 1.20, 1.20, 0.72, slate, overhang=0.12, along_x=True)

    # ------------------------------------------------------------------
    # 4) IMPOSING CENTRAL GATEHOUSE TOWER (TORTURM) FACING FRONT (-Y)
    # ------------------------------------------------------------------
    ty = -5.15
    tw, td, th = 4.3, 3.7, 13.8
    # Grounded flush at z = 0!
    b.box(0.0, ty, 0.95, tw + 0.34, td + 0.34, 1.90, sand_d, bevel=0.05)
    b.box(0.0, ty, th * 0.5, tw, td, th, sand, bevel=0.06)
    for hz in (4.6, 8.6, 12.6, 13.72):
        b.box(0.0, ty, hz, tw + 0.34, td + 0.34, 0.26, cream, bevel=0.025)

    # Rusticated cream-sandstone arched gateway portal at z = 0..4.1m facing -Y
    py_front = ty - td * 0.5
    # Flanking rusticated giant sandstone portal piers
    for sgn in (-1, 1):
        b.box(sgn * 1.38, py_front - 0.14, 2.05, 0.68, 0.38, 4.10, cream, bevel=0.03)
        # Sculpted sandstone guard knight/lion pedestal relief on Torturm
        b.box(sgn * 1.38, py_front - 0.28, 4.65, 0.48, 0.32, 0.95, cream, bevel=0.04)
    # Arched stone portal surround & keystone
    b.torus(0.0, py_front - 0.14, 2.65, 1.12, 0.22, cream, major_seg=14, minor_seg=7, rot=(math.pi * 0.5, 0, 0), arc=math.pi)
    b.box(0.0, py_front - 0.24, 3.82, 0.42, 0.32, 0.52, cream, bevel=0.03)
    # Deep recessed archway tunnel shadow + oak castle double doors
    b.box(0.0, py_front + 0.18, 1.45, 2.05, 0.48, 2.90, dial)
    b.cyl(0.0, py_front + 0.18, 2.65, 1.02, 1.02, 0.48, dial, verts=14, rot=(math.pi * 0.5, 0, 0))
    for sgn in (-1, 1):
        b.box(sgn * 0.52, py_front + 0.08, 1.32, 0.96, 0.10, 2.64, oak_gate, bevel=0.02)

    # Wrought-iron Portcullis (Fallgatter) with spiked vertical bars & crossbars in the upper arch!
    for px_bar in (-0.75, -0.45, -0.15, 0.15, 0.45, 0.75):
        bar_top = 2.65 + math.sqrt(max(0.05, 1.02 * 1.02 - px_bar * px_bar))
        bar_bot = 1.95
        bh = bar_top - bar_bot
        b.box(px_bar, py_front - 0.04, bar_bot + bh * 0.5, 0.055, 0.055, bh, iron)
        b.cone(px_bar, py_front - 0.04, bar_bot - 0.09, 0.045, 0.18, iron, verts=6, rot=(math.pi, 0, 0), smooth=False)
    for hz_bar in (2.25, 2.68, 3.10):
        b.box(0.0, py_front - 0.04, hz_bar, 1.76, 0.06, 0.055, iron)

    # Torturm upper arched watch windows
    for wx in (-0.88, 0.88):
        b.window_3d(wx, py_front, 6.6, 0.88, 1.55, "front", cream, glass, arched=True)

    # Golden Clock Face on Torturm at z = 10.65m facing -Y!
    b.cyl(0.0, py_front - 0.09, 10.65, 0.86, 0.86, 0.16, dial, verts=18, rot=(math.pi * 0.5, 0, 0))
    b.torus(0.0, py_front - 0.12, 10.65, 0.88, 0.085, gold, major_seg=18, minor_seg=7, rot=(math.pi * 0.5, 0, 0))
    # Clock hour tick studs + golden hour/minute hands
    for k in range(12):
        ang = 2.0 * math.pi * k / 12.0
        b.sphere(math.cos(ang) * 0.68, py_front - 0.17, 10.65 + math.sin(ang) * 0.68, 0.05, 0.03, 0.05, gold, u=6, v=4)
    b.box(0.0, py_front - 0.18, 10.92, 0.07, 0.03, 0.56, gold)
    b.box(0.21, py_front - 0.18, 10.65, 0.44, 0.03, 0.07, gold, rot=(0, -0.25, 0))

    # Torturm steep slate & copper-green bell-lantern spire (z = 13.8..18.5m)
    b.hip_roof(0.0, ty, 13.8, tw, td, 2.35, slate, overhang=0.32, ridge_ratio=0.18, ridge_mat=copper)
    b.cyl(0.0, ty, 16.65, 0.82, 0.78, 1.15, copper, verts=8, smooth=False)
    b.lathe(
        [(0.96, 17.20), (1.06, 17.55), (0.58, 18.10), (0.08, 18.55)],
        copper,
        verts=8,
        cx=0.0,
        cy=ty,
        cz=0.0,
    )
    b.sphere(0.0, ty, 18.66, 0.18, 0.18, 0.18, gold, u=8, v=6)

    # ------------------------------------------------------------------
    # 5) 4 GRAND CORNER WATCHTOWERS (FLUSH AT z = 0, PATINA COPPER-GREEN SPIRES!)
    # ------------------------------------------------------------------
    # A) Front-Left: DICKER TURM (Thick Bastion Watchtower, x = -8.65, y = -4.95, r = 2.35m -> x_min = -11.0m!)
    dx, dy, dr, dh = -8.65, -4.95, 2.35, 11.2
    b.cyl(dx, dy, 1.1, dr * 1.03, dr, 2.2, sand_d, verts=20)
    b.cyl(dx, dy, dh * 0.5, dr, dr * 0.96, dh, sand, verts=20)
    for hz in (3.6, 7.4, 10.6):
        b.torus(dx, dy, hz, dr * 0.99, 0.14, cream, major_seg=20, minor_seg=6)
    # Corbelled sandstone parapet gallery + patina copper-green conical roof (to z = 15.2m)
    b.cyl(dx, dy, dh + 0.35, dr * 1.06, dr * 1.08, 0.75, sand_d, verts=16, smooth=False)
    for i in range(8):
        ang = 2.0 * math.pi * i / 8.0 + 0.25
        ex = dx + math.cos(ang) * (dr * 0.99)
        ey = dy + math.sin(ang) * (dr * 0.99)
        b.box(ex, ey, 6.4, 0.56, 0.22, 1.24, cream, rot=(0, 0, ang + math.pi * 0.5), bevel=0.02)
        b.box(dx + math.cos(ang) * (dr * 1.01), dy + math.sin(ang) * (dr * 1.01), 6.4, 0.36, 0.16, 0.96, glass, rot=(0, 0, ang + math.pi * 0.5))
    b.cone(dx, dy, dh + 2.55, dr * 1.14, 3.7, copper, verts=16)
    b.sphere(dx, dy, dh + 4.45, 0.20, 0.20, 0.20, gold, u=8, v=6)

    # B) Rear-Right: GLOCKENTURM (Tall Octagonal Bell Tower with Baroque Copper Onion Spire to z = 19.0m!)
    gx, gy, gr = 8.85, 5.15, 2.15
    # Cylindrical red-sandstone lower fortress drum grounded flush at z = 0..9.6m
    b.cyl(gx, gy, 1.0, gr * 1.03, gr, 2.0, sand_d, verts=18)
    b.cyl(gx, gy, 4.8, gr, gr * 0.96, 9.6, sand, verts=18)
    b.torus(gx, gy, 9.6, gr * 1.04, 0.18, cream, major_seg=18, minor_seg=6)
    # Octagonal upper Renaissance belfry story (z = 9.6..13.8m)
    b.cyl(gx, gy, 11.7, gr * 0.90, gr * 0.88, 4.2, sand, verts=8, smooth=False)
    b.cyl(gx, gy, 13.8, gr * 0.98, gr * 0.98, 0.26, cream, verts=8, smooth=False)
    for i in range(8):
        ang = 2.0 * math.pi * i / 8.0
        b.box(gx + math.cos(ang) * gr * 0.85, gy + math.sin(ang) * gr * 0.85, 11.8, 0.54, 0.26, 1.55, cream, rot=(0, 0, ang + math.pi * 0.5), bevel=0.02)
        b.box(gx + math.cos(ang) * gr * 0.88, gy + math.sin(ang) * gr * 0.88, 11.8, 0.36, 0.20, 1.28, glass, rot=(0, 0, ang + math.pi * 0.5))
    # Weathered patina copper-green Baroque double-onion lantern spire crowning at z = 19.0m!
    b.lathe(
        [
            (gr * 1.02, 13.90),
            (gr * 1.14, 14.55),
            (gr * 0.88, 15.45),
            (gr * 0.42, 16.25),
            (gr * 0.44, 17.05),
            (gr * 0.62, 17.45),
            (gr * 0.26, 18.15),
            (0.06, 18.65),
        ],
        copper,
        verts=12,
        cx=gx,
        cy=gy,
        cz=0.0,
    )
    b.sphere(gx, gy, 18.78, 0.22, 0.22, 0.22, gold, u=8, v=6)

    # C) Front-Right: APOTHEKERTURM (Round Red-Sandstone Corner Tower, x = +8.90, y = -4.95, r = 2.05m -> x_max = +11.0m!)
    ax, ay, ar, ah = 8.90, -4.95, 2.05, 11.6
    b.cyl(ax, ay, 1.0, ar * 1.04, ar, 2.0, sand_d, verts=18)
    b.cyl(ax, ay, ah * 0.5, ar, ar * 0.95, ah, sand, verts=18)
    for hz in (3.8, 7.6, 11.5):
        b.torus(ax, ay, hz, ar * 1.01, 0.14, cream, major_seg=18, minor_seg=6)
    b.cone(ax, ay, ah + 2.35, ar * 1.16, 4.7, copper, verts=16)
    b.sphere(ax, ay, ah + 4.75, 0.19, 0.19, 0.19, gold, u=8, v=6)

    # D) Rear-Left: KRAUTTURM / NORTHWEST OCTAGONAL WATCHTOWER (x = -8.85, y = +5.15, r = 2.05m)
    kx, ky, kr, kh = -8.85, 5.15, 2.05, 11.8
    b.cyl(kx, ky, 1.0, kr * 1.04, kr, 2.0, sand_d, verts=12, smooth=False)
    b.cyl(kx, ky, kh * 0.5, kr, kr * 0.94, kh, sand, verts=12, smooth=False)
    b.cyl(kx, ky, kh, kr * 1.05, kr * 1.05, 0.28, cream, verts=12, smooth=False)
    b.lathe(
        [
            (kr * 1.12, kh + 0.14),
            (kr * 1.02, kh + 0.85),
            (kr * 0.62, kh + 2.15),
            (kr * 0.32, kh + 3.45),
            (0.05, kh + 4.65),
        ],
        copper,
        verts=12,
        cx=kx,
        cy=ky,
        cz=0.0,
    )
    b.sphere(kx, ky, kh + 4.75, 0.19, 0.19, 0.19, gold, u=8, v=6)

    b.export(os.path.join(LANDMARK_OUT, "heidelberger_schloss.glb"))


# ==============================================================================
# PART 3: MONUMENTAL ALLIANZ ARENA (~26m x 19m x 12.5m, QUILTED ETFE DIAMOND CUSHIONS)
# ==============================================================================

def _superellipse_xy(theta, ax, ay, p=2.45):
    ca = math.cos(theta)
    sa = math.sin(theta)
    exp = 2.0 / p
    x = ax * math.copysign(abs(ca) ** exp, ca)
    y = ay * math.copysign(abs(sa) ** exp, sa)
    return x, y


def build_allianz_arena():
    """Monumental Rebuild of public/assets/models/landmarks/allianz_arena.glb:
    - ~26m x 19m in Blender meters, ~12.5m tall, grounded flush at z = 0 (NO oversized flat grass slab!).
    - True 3D quilted diamond/lozenge ETFE inflated cushion panels (clean glowing white #f4f7fb cushions
      accented with illuminated FC-Bayern crimson #e11d48 & subtle sky-blue #38bdf8 horizontal diamond bands).
    - Dark-slate inner roof ring framing a visible 3-tier seating bowl & lush green pitch deep inside
      the oculus with white pitch markings, goals & corner floodlight glow.
    - Recessed dark-glass entrance concourse portals & radial concrete piers around ground level.
    """
    b = Builder("allianz_arena")
    # Naming with '_glow' preserves crisp translucent/luminous ETFE & floodlight sheen in applyPalworldStyle!
    etfe_white = b.mat("etfe_white_glow", "#f4f7fb", 0.24, emission_hex="#eef4ff", emission_strength=0.22, coat=0.75)
    etfe_red = b.mat("etfe_red_glow", "#e11d48", 0.22, emission_hex="#e11d48", emission_strength=0.78, coat=0.75)
    etfe_blue = b.mat("etfe_blue_glow", "#38bdf8", 0.22, emission_hex="#38bdf8", emission_strength=0.58, coat=0.75)
    seam_steel = b.mat("steel_seam", "#475569", 0.36, metallic=0.72)
    conc = b.mat("stone_concrete", "#aeb6c0", 0.84)
    slate_roof = b.mat("steel_dark_slate", "#28323e", 0.42, metallic=0.55)
    concourse_glass = b.mat("glass_concourse", "#16293a", 0.14, metallic=0.30, coat=0.88)
    portal_glow = b.mat("portal_light_warm", "#ffe4a0", 0.20, emission_hex="#ffd26a", emission_strength=0.85)
    tier_slate = b.mat("stone_tier", "#3d4856", 0.85)
    tier_crimson = b.mat("stone_seats_red", "#cf1945", 0.80, emission_hex="#be123c", emission_strength=0.10)
    pitch_a = b.mat("pitch_glow_turf_a", "#2fa044", 0.78, emission_hex="#2fa044", emission_strength=0.22)
    pitch_b = b.mat("pitch_glow_turf_b", "#3ebe54", 0.78, emission_hex="#3ebe54", emission_strength=0.24)
    line_white = b.mat("pitch_light_line", "#ffffff", 0.45, emission_hex="#ffffff", emission_strength=0.45)
    flood_glow = b.mat("lamp_glow_flood", "#fffdf2", 0.12, emission_hex="#fff7d6", emission_strength=1.95)

    ax_max, ay_max = 12.92, 9.40  # With +0.20m cushion bulge -> exact 26.0m x 19.0m!

    # ------------------------------------------------------------------
    # 1) GROUND-LEVEL RECESSED DARK-GLASS CONCOURSE PORTALS & PIERS (z = 0..2.3m)
    # ------------------------------------------------------------------
    # Continuous recessed dark-glass concourse curtain wall grounded flush at z = 0
    n_base = 48
    pts_base_out = [_superellipse_xy(2.0 * math.pi * i / n_base, ax_max * 0.79, ay_max * 0.79) for i in range(n_base)]
    b.prism(pts_base_out, 0.0, 0.35, conc, smooth=False)
    pts_glass = [_superellipse_xy(2.0 * math.pi * i / n_base, ax_max * 0.77, ay_max * 0.77) for i in range(n_base)]
    b.prism(pts_glass, 0.35, 2.25, concourse_glass, smooth=True)
    pts_soffit = [_superellipse_xy(2.0 * math.pi * i / n_base, ax_max * 0.815, ay_max * 0.815) for i in range(n_base)]
    b.prism(pts_soffit, 1.98, 2.25, slate_roof, smooth=True)

    # 24 structural concrete Y-buttress piers & 4 grand illuminated concourse entrance portals (N/S/E/W)
    for i in range(24):
        ang = 2.0 * math.pi * i / 24.0
        px, py = _superellipse_xy(ang, ax_max * 0.785, ay_max * 0.785)
        nx, ny = math.cos(ang), math.sin(ang)
        yaw_p = math.atan2(ny, nx)
        b.box(px, py, 1.12, 0.58, 0.36, 2.24, conc, rot=(0, -0.18, yaw_p), bevel=0.04)

    # 4 recessed glowing entrance concourse portals at cardinal axes (including front -Y!)
    for ang_p, span_p in ((-math.pi * 0.5, 4.2), (math.pi * 0.5, 4.2), (0.0, 3.4), (math.pi, 3.4)):
        px, py = _superellipse_xy(ang_p, ax_max * 0.785, ay_max * 0.785)
        rz_p = ang_p + math.pi * 0.5
        b.box(px, py, 1.92, span_p + 0.5, 0.62, 0.24, conc, rot=(0, 0, rz_p), bevel=0.03)
        b.box(px, py, 0.96, span_p, 0.16, 1.72, concourse_glass, rot=(0, 0, rz_p))
        b.box(px, py, 1.74, span_p * 0.88, 0.22, 0.12, portal_glow, rot=(0, 0, rz_p))
        for k in (-1.2, -0.4, 0.4, 1.2):
            ox = math.cos(rz_p) * k * (span_p / 3.4)
            oy = math.sin(rz_p) * k * (span_p / 3.4)
            b.box(px + ox, py + oy, 0.96, 0.08, 0.24, 1.75, seam_steel, rot=(0, 0, rz_p))

    # ------------------------------------------------------------------
    # 2) TRUE 3D QUILTED DIAMOND / LOZENGE ETFE CUSHION SHELL (z = 2.05..12.50m)
    # ------------------------------------------------------------------
    # 13 staggered profile rings (M = 12, even) curving up the facade and over the canopy
    profile = [
        (0.815, 2.05),   # j = 0: lower cushion overhang lip
        (0.875, 3.20),   # j = 1
        (0.935, 4.45),   # j = 2: sky-blue accent diamond row
        (0.980, 5.75),   # j = 3
        (1.000, 7.05),   # j = 4: maximum waist (~26m x 19m), FC-Bayern crimson band
        (0.992, 8.30),   # j = 5: FC-Bayern crimson band
        (0.960, 9.50),   # j = 6
        (0.908, 10.60),  # j = 7
        (0.840, 11.55),  # j = 8: upper shoulder
        (0.762, 12.18),  # j = 9: roof canopy outer curve
        (0.680, 12.36),  # j = 10: roof canopy crest (+0.14m pillow -> 12.50m!)
        (0.610, 12.16),  # j = 11: sloping gently down toward inner roof ring
        (0.545, 11.86),  # j = 12: meets dark-slate inner roof ring
    ]
    M = len(profile) - 1  # 12
    N_u = 32

    grid_pos = []
    grid_nrm = []
    for j, (sc, zz) in enumerate(profile):
        row_p = []
        row_n = []
        # Compute approximate surface normal in (r, z) profile plane
        j_prev = max(0, j - 1)
        j_next = min(M, j + 1)
        dr = (profile[j_next][0] - profile[j_prev][0]) * 0.5 * ((ax_max + ay_max) * 0.5)
        dz = profile[j_next][1] - profile[j_prev][1]
        # Outward normal to profile tangent (dr, dz) going bottom->top->inward is (+dz, -dr)
        nr_len = math.hypot(dz, -dr) or 1.0
        nr_rad = dz / nr_len
        nr_z = -dr / nr_len

        for i in range(N_u):
            u = (i + 0.5 * (j % 2)) / N_u
            theta = 2.0 * math.pi * u
            px, py = _superellipse_xy(theta, ax_max * sc, ay_max * sc)
            row_p.append(Vector((px, py, zz)))
            # Horizontal outward normal direction
            hx = px / max(1e-3, (ax_max * sc) ** 2)
            hy = py / max(1e-3, (ay_max * sc) ** 2)
            hlen = math.hypot(hx, hy) or 1.0
            nvec = Vector(((hx / hlen) * nr_rad, (hy / hlen) * nr_rad, nr_z)).normalized()
            row_n.append(nvec)
        grid_pos.append(row_p)
        grid_nrm.append(row_n)

    def add_quilted_cushion(pts, nrms, cushion_mat, bulge=0.20, seam_frac=0.11):
        """Builds one recessed steel-framed + 3D pillow-inflated diamond/half-diamond ETFE cushion."""
        k_n = len(pts)
        c_pos = sum(pts, Vector((0, 0, 0))) / k_n
        c_nrm = sum(nrms, Vector((0, 0, 0))).normalized()

        # Seam frame in seam_steel
        tb_s = bmesh.new()
        outer_vs = [tb_s.verts.new(p) for p in pts]
        inner_pts = [p.lerp(c_pos, seam_frac) + c_nrm * (bulge * 0.14) for p in pts]
        inner_vs = [tb_s.verts.new(ip) for ip in inner_pts]
        for idx in range(k_n):
            nxt = (idx + 1) % k_n
            tb_s.faces.new([outer_vs[idx], outer_vs[nxt], inner_vs[nxt], inner_vs[idx]])
        b._append_bm(tb_s, seam_steel, None, smooth=False)

        # Inflated 3D pillowed ETFE dome in cushion_mat
        tb_c = bmesh.new()
        ivs = [tb_c.verts.new(ip) for ip in inner_pts]
        mid_pts = [ip.lerp(c_pos, 0.48) + c_nrm * (bulge * 0.72) for ip in inner_pts]
        mvs = [tb_c.verts.new(mp) for mp in mid_pts]
        apex = tb_c.verts.new(c_pos + c_nrm * bulge)
        for idx in range(k_n):
            nxt = (idx + 1) % k_n
            f1 = tb_c.faces.new([ivs[idx], ivs[nxt], mvs[nxt], mvs[idx]])
            f2 = tb_c.faces.new([mvs[idx], mvs[nxt], apex])
            f1.smooth = True
            f2.smooth = True
        b._append_bm(tb_c, cushion_mat, None, smooth=True)

    def pick_band_mat(j_center):
        # Luminous horizontal diamond bands:
        # - j_center in (4, 5): iconic illuminated FC-Bayern crimson horizontal diamond band!
        # - j_center == 2: subtle luminous sky-blue horizontal accent diamond band!
        # - all other facade & canopy bands: clean glowing white ETFE cushions!
        if j_center in (4, 5):
            return etfe_red
        if j_center == 2:
            return etfe_blue
        return etfe_white

    # 1) Even-bottom full diamonds centered on odd rows j_c = 1, 3, 5, 7, 9, 11
    for k in range(M // 2):
        jb = 2 * k
        jc = jb + 1
        jt = jb + 2
        cmat = pick_band_mat(jc)
        blg = 0.21 if jc <= 8 else 0.14
        for i in range(N_u):
            im = (i - 1) % N_u
            pts = [grid_pos[jb][i], grid_pos[jc][i], grid_pos[jt][i], grid_pos[jc][im]]
            nrms = [grid_nrm[jb][i], grid_nrm[jc][i], grid_nrm[jt][i], grid_nrm[jc][im]]
            add_quilted_cushion(pts, nrms, cmat, bulge=blg)

    # 2) Odd-bottom full diamonds centered on even rows j_c = 2, 4, 6, 8, 10
    for k in range(M // 2 - 1):
        jb = 2 * k + 1
        jc = jb + 1
        jt = jb + 2
        cmat = pick_band_mat(jc)
        blg = 0.21 if jc <= 8 else 0.14
        for i in range(N_u):
            ip = (i + 1) % N_u
            pts = [grid_pos[jb][i], grid_pos[jc][ip], grid_pos[jt][i], grid_pos[jc][i]]
            nrms = [grid_nrm[jb][i], grid_nrm[jc][ip], grid_nrm[jt][i], grid_nrm[jc][i]]
            add_quilted_cushion(pts, nrms, cmat, bulge=blg)

    # 3) Bottom & Top boundary half-diamond triangles
    for i in range(N_u):
        ip = (i + 1) % N_u
        add_quilted_cushion(
            [grid_pos[0][i], grid_pos[0][ip], grid_pos[1][i]],
            [grid_nrm[0][i], grid_nrm[0][ip], grid_nrm[1][i]],
            etfe_white,
            bulge=0.14,
        )
        add_quilted_cushion(
            [grid_pos[M - 1][i], grid_pos[M][ip], grid_pos[M][i]],
            [grid_nrm[M - 1][i], grid_nrm[M][ip], grid_nrm[M][i]],
            etfe_white,
            bulge=0.12,
        )

    # ------------------------------------------------------------------
    # 3) DARK-SLATE INNER ROOF RING, CORNER FLOODLIGHTS, 3-TIER BOWL & PITCH
    # ------------------------------------------------------------------
    # Dark-slate inner roof ring framing the stadium oculus (scale 0.555 -> 0.485 at z = 11.42..11.92m)
    def build_annulus(sc_out, sc_in, z0, z1, mat_key, segs=40):
        tb = bmesh.new()
        r_ob, r_ot, r_ib, r_it = [], [], [], []
        for s in range(segs):
            th = 2.0 * math.pi * s / segs
            xo, yo = _superellipse_xy(th, ax_max * sc_out, ay_max * sc_out)
            xi, yi = _superellipse_xy(th, ax_max * sc_in, ay_max * sc_in)
            r_ob.append(tb.verts.new((xo, yo, z0)))
            r_ot.append(tb.verts.new((xo, yo, z1)))
            r_ib.append(tb.verts.new((xi, yi, z0)))
            r_it.append(tb.verts.new((xi, yi, z1)))
        for s in range(segs):
            sn = (s + 1) % segs
            tb.faces.new([r_ot[s], r_ot[sn], r_it[sn], r_it[s]])
            tb.faces.new([r_ib[s], r_ib[sn], r_ob[sn], r_ob[s]])
            tb.faces.new([r_ob[s], r_ob[sn], r_ot[sn], r_ot[s]])
            tb.faces.new([r_it[s], r_it[sn], r_ib[sn], r_ib[s]])
        bmesh.ops.recalc_face_normals(tb, faces=tb.faces)
        b._append_bm(tb, mat_key, None, smooth=False)

    build_annulus(0.555, 0.485, 11.40, 11.92, slate_roof, segs=40)

    # 4 corner floodlight arrays glowing warmly around the inner roof oculus rim!
    for ang_f in (0.62, math.pi - 0.62, -0.62, -math.pi + 0.62):
        fx, fy = _superellipse_xy(ang_f, ax_max * 0.486, ay_max * 0.486)
        rz_f = ang_f + math.pi * 0.5
        b.box(fx, fy, 11.46, 2.15, 0.34, 0.28, slate_roof, rot=(0, 0, rz_f), bevel=0.03)
        b.box(fx, fy, 11.38, 1.92, 0.24, 0.18, flood_glow, rot=(0.45, 0, rz_f), bevel=0.02)

    # Sculpted 3-Tier Spectator Bowl stepping down from z = 11.40m to the floodlit pitch at z = 3.85m
    bowl_steps = [
        (0.760, 0.655, 9.20, 11.40, tier_slate),
        (0.660, 0.585, 7.50, 9.20, tier_crimson),
        (0.585, 0.565, 6.80, 7.50, concourse_glass),  # VIP skybox glass ribbon!
        (0.570, 0.500, 5.20, 6.80, tier_crimson),
        (0.505, 0.440, 3.85, 5.20, tier_slate),
    ]
    for sc_top, sc_bot, z_bot, z_top, tmat in bowl_steps:
        tb = bmesh.new()
        segs = 36
        rt, rb = [], []
        for s in range(segs):
            th = 2.0 * math.pi * s / segs
            xt, yt = _superellipse_xy(th, ax_max * sc_top, ay_max * sc_top)
            xb, yb = _superellipse_xy(th, ax_max * sc_bot, ay_max * sc_bot)
            rt.append(tb.verts.new((xt, yt, z_top)))
            rb.append(tb.verts.new((xb, yb, z_bot)))
        for s in range(segs):
            sn = (s + 1) % segs
            # Inner bowl faces inward & upward toward center oculus!
            tb.faces.new([rb[s], rb[sn], rt[sn], rt[s]])
        b._append_bm(tb, tmat, None, smooth=False)

    # Pitch perimeter advertising LED/concrete wall ring (z = 3.55..3.92m)
    build_annulus(0.448, 0.422, 3.52, 3.94, conc, segs=36)

    # Lush emerald-green mowed turf football pitch clearly visible inside the oculus (z = 3.55m)
    pz_top = 3.56
    b.box(0.0, 0.0, 3.30, 12.2, 8.8, 0.52, pitch_a)
    n_stripes = 10
    stripe_w = 10.0 / n_stripes
    for i in range(n_stripes):
        sx = -5.0 + (i + 0.5) * stripe_w
        b.box(sx, 0.0, pz_top + 0.005, stripe_w * 0.98, 6.8, 0.02, pitch_b if i % 2 == 0 else pitch_a)

    # Crisp white pitch markings at z = 3.582m + miniature 3D goal frames!
    pw, pd = 9.6, 6.4
    lw, lh = 0.10, 0.024
    lz = pz_top + 0.022
    # Outer touchlines & goal lines
    b.box(0.0, -pd * 0.5, lz, pw + lw, lw, lh, line_white)
    b.box(0.0, pd * 0.5, lz, pw + lw, lw, lh, line_white)
    b.box(-pw * 0.5, 0.0, lz, lw, pd + lw, lh, line_white)
    b.box(pw * 0.5, 0.0, lz, lw, pd + lw, lh, line_white)
    # Halfway line + center circle + center spot
    b.box(0.0, 0.0, lz, lw, pd, lh, line_white)
    b.torus(0.0, 0.0, lz, 0.98, 0.048, line_white, major_seg=20, minor_seg=5, smooth=False)
    b.cyl(0.0, 0.0, lz + 0.002, 0.09, 0.09, 0.022, line_white, verts=8, smooth=False)

    # Penalty boxes, 6-yard goal boxes & 3D white football goals at both ends
    for sgn in (-1, 1):
        gx = sgn * (pw * 0.5)
        # 18-yard penalty box (1.60m deep x 3.5m wide)
        b.box(gx - sgn * 1.60, 0.0, lz, lw, 3.5, lh, line_white)
        b.box(gx - sgn * 0.80, -1.75, lz, 1.60, lw, lh, line_white)
        b.box(gx - sgn * 0.80, 1.75, lz, 1.60, lw, lh, line_white)
        # Penalty spot
        b.cyl(gx - sgn * 1.08, 0.0, lz + 0.002, 0.06, 0.06, 0.02, line_white, verts=6, smooth=False)
        # 3D white goal posts & crossbar
        for gy in (-0.54, 0.54):
            b.cyl(gx + sgn * 0.04, gy, lz + 0.20, 0.034, 0.034, 0.40, line_white, verts=6, smooth=False)
        b.cyl(gx + sgn * 0.04, 0.0, lz + 0.40, 0.034, 0.034, 1.12, line_white, verts=6, rot=(math.pi * 0.5, 0, 0), smooth=False)

    b.export(os.path.join(LANDMARK_OUT, "allianz_arena.glb"))


# ==============================================================================
# PART 4: CHRISTIANE'S HEIDELBERG HOUSE WITH 'LADENBURGER STR. 80' 3D PLAQUE
# ==============================================================================

def build_christiane():
    """Update public/assets/models/special_buildings/christiane.glb (Phase 3.1):
    - Keeps Christiane's Heidelberg half-timbered rose/sandstone house architecture.
    - Adds a crisp, clearly visible 3D cobalt-blue & white enameled house/street address plaque
      beside the front ground-floor archway/bay (front, -Y facade) with raised relief frame,
      packed glossy cobalt-blue enamel PBR texture (bpy.data.images) AND crisp 3D raised
      white-enamel vector lettering reading 'Ladenburger Str. 80'.
    - Adds a charming sandstone front doorstep terrace & wooden-staved flower tubs.
    """
    b = Builder("christiane")
    sandstone = b.mat("sandstone", "#b95c46", 0.85)
    sandstone_step = b.mat("stone_step", "#c86d55", 0.84)
    rose = b.mat("rose", "#ebada2", 0.82)
    cream = b.mat("cream", "#f5ede0", 0.78)
    timber = b.mat("timber", "#5b3b24", 0.82)
    cedar_tub = b.mat("wood_tub", "#9c5e2c", 0.78)
    iron_hoop = b.mat("iron_hoop", "#2d333b", 0.38, metallic=0.76)
    slate = b.mat("roof_slate", "#3d4652", 0.76)
    glass = b.mat("glass", "#274156", 0.15, metallic=0.2, coat=0.7)
    shutter = b.mat("shutter", "#4b6a58", 0.78)
    leaf = b.mat("leaf", "#3e8d44", 0.76)
    leaf_bright = b.mat("leaf_bright", "#52b458", 0.74)
    geranium = b.mat("geranium", "#e63946", 0.70)
    hydrangea = b.mat("blossom_pink", "#f472b6", 0.68)
    marigold = b.mat("blossom_gold", "#fbbf24", 0.68)
    soil = b.mat("soil_tub", "#4a3322", 0.90)
    door_w = b.mat("door_w", "#6a3c22", 0.76)
    brass = b.mat("brass", "#e0b84c", 0.25, metallic=0.85)
    coir_mat = b.mat("wood_doormat", "#b6834c", 0.88)

    # Plaque materials:
    # '_glow' / 'light' keeps crisp pure-white porcelain enamel untouched by stucco bump maps!
    cobalt_body = b.mat("vitrine_cobalt_enamel", "#103b8c", 0.16, metallic=0.08, coat=0.88)
    white_enamel = b.mat(
        "plaque_light_enamel",
        "#ffffff",
        0.16,
        emission_hex="#ffffff",
        emission_strength=0.20,
        coat=0.85,
    )
    lamp_amber = b.mat(
        "lamp_glow_porch",
        "#ffd980",
        0.16,
        emission_hex="#ffb938",
        emission_strength=1.25,
    )

    # ------------------------------------------------------------------
    # 1) ORIGINAL BELOVED HEIDELBERG HALF-TIMBERED ROSE/SANDSTONE HOUSE
    # ------------------------------------------------------------------
    # Sandstone ground floor
    b.box(0, 0, 1.45, 7.6, 6.2, 2.9, sandstone, bevel=0.04)
    # Rose plaster upper stories
    b.box(0, 0, 4.45, 7.75, 6.35, 3.15, rose, bevel=0.04)
    b.box(0, 0, 2.92, 7.95, 6.55, 0.22, cream, bevel=0.02)
    # Half-timbered Fachwerk framing on upper floor
    b.timber_band(0, 0, 3.0, 6.0, 7.75, 6.35, timber)
    # Steep slate roof + front gable
    b.gable_wall_fill(0, 0, 6.0, 7.7, 6.3, 3.6, rose, along_x=False)
    b.box(0, -3.14, 7.0, 5.2, 0.16, 0.14, timber)
    b.box(0, -3.14, 8.2, 2.8, 0.16, 0.14, timber)
    b.box(0, -3.14, 7.7, 0.16, 0.16, 3.3, timber)
    b.gable_roof(0, 0, 6.0, 7.75, 6.35, 3.7, slate, overhang=0.45, along_x=False, ridge_mat=sandstone)
    b.chimney_3d(2.3, 1.2, 7.8, 0.85, 0.85, 2.2, sandstone, cream)

    # Front bay window (Erker)
    b.box(1.9, -3.45, 4.45, 2.1, 0.95, 2.2, cream, bevel=0.03)
    b.hip_roof(1.9, -3.45, 5.55, 2.2, 1.05, 0.85, slate, overhang=0.14)
    b.window_3d(1.9, -3.92, 4.45, 1.25, 1.35, "front", cream, glass, sill_mat=sandstone, leaf_mat=leaf, flower_mat=geranium, flower_box=True)

    # Wooden balcony overflowing with red geraniums
    b.balcony_3d(-1.55, -3.18, 3.12, 3.0, 1.05, "front", timber, timber, leaf_mat=leaf, flower_mat=geranium)
    b.window_3d(-1.55, -3.18, 4.55, 1.15, 1.45, "front", cream, glass, shutter_mat=shutter, sill_mat=sandstone)

    # Door & ground floor windows
    b.door_3d(-1.55, -3.10, 0.0, 1.25, 2.15, "front", cream, door_w, sandstone, brass_mat=brass, arched=True, steps=2)
    b.window_3d(1.85, -3.10, 1.65, 1.25, 1.25, "front", cream, glass, shutter_mat=shutter, sill_mat=sandstone, leaf_mat=leaf, flower_mat=geranium, flower_box=True)
    # Gable attic window & side windows
    b.window_3d(0.0, -3.12, 7.35, 1.05, 1.15, "front", cream, glass, shutter_mat=shutter)
    for side in ("left", "right"):
        sx = -3.87 if side == "left" else 3.87
        b.window_3d(sx, -0.8, 4.55, 1.1, 1.25, side, cream, glass, shutter_mat=shutter, leaf_mat=leaf, flower_mat=geranium, flower_box=True)
        b.window_3d(sx, 1.1, 1.65, 1.1, 1.15, side, cream, glass, shutter_mat=shutter)

    # ------------------------------------------------------------------
    # 2) CHARMING SANDSTONE FRONT DOORSTEP TERRACE & FLOWER TUBS
    # ------------------------------------------------------------------
    # Flagged red-sandstone & cream-coped front doorstep apron grounded at z = 0
    # (Stays inside y >= -4.08m so building footprint & center remain unchanged!)
    b.box(-1.55, -3.56, 0.055, 2.65, 0.92, 0.11, sandstone_step, bevel=0.025)
    b.box(-1.55, -3.56, 0.115, 2.52, 0.82, 0.03, cream, bevel=0.01)
    # Cozy woven coir welcome mat on top of the lower sandstone step
    b.box(-1.55, -3.80, 0.135, 0.92, 0.36, 0.022, coir_mat, bevel=0.006)

    # 3 Heidelberg wooden-staved barrel flower tubs flanking the doorstep & address plaque
    def flower_tub(tx, ty, main_bloom, sec_bloom, sc=1.0):
        b.cyl(tx, ty, 0.21 * sc, 0.23 * sc, 0.28 * sc, 0.42 * sc, cedar_tub, verts=12, smooth=False)
        for hz in (0.11 * sc, 0.32 * sc):
            b.cyl(tx, ty, hz, 0.265 * sc, 0.272 * sc, 0.032 * sc, iron_hoop, verts=12, smooth=False)
        b.cyl(tx, ty, 0.41 * sc, 0.26 * sc, 0.26 * sc, 0.04 * sc, soil, verts=12, smooth=False)
        b.ico_foliage(tx, ty, 0.54 * sc, 0.28 * sc, 0.27 * sc, 0.18 * sc, leaf, subdiv=1)
        b.ico_foliage(tx + 0.08 * sc, ty - 0.06 * sc, 0.60 * sc, 0.18 * sc, 0.17 * sc, 0.14 * sc, leaf_bright, subdiv=1)
        for ang, bmat in ((0.4, main_bloom), (1.8, sec_bloom), (3.1, main_bloom), (4.5, sec_bloom), (5.5, main_bloom)):
            fx = tx + math.cos(ang) * 0.15 * sc
            fy = ty + math.sin(ang) * 0.15 * sc
            b.ico_foliage(fx, fy, 0.68 * sc, 0.075 * sc, 0.075 * sc, 0.065 * sc, bmat, subdiv=1)

    flower_tub(-2.62, -3.55, geranium, marigold, sc=1.00)
    flower_tub(-0.46, -3.55, hydrangea, geranium, sc=0.96)
    flower_tub(0.56, -3.44, geranium, hydrangea, sc=0.92)

    # Warm brass Heidelberg porch wall-lantern illuminating the address plaque!
    b.box(-0.06, -3.18, 2.52, 0.12, 0.18, 0.08, iron_hoop, bevel=0.01)
    b.cyl(-0.06, -3.26, 2.40, 0.09, 0.11, 0.20, lamp_amber, verts=6, smooth=False)
    b.cone(-0.06, -3.26, 2.55, 0.14, 0.12, brass, verts=6, smooth=False)

    # ------------------------------------------------------------------
    # 3) 3D COBALT-BLUE & WHITE ENAMELED 'LADENBURGER STR. 80' HOUSE PLAQUE
    #    Realistic German enameled house-number plaque (0.50m x 0.30m)
    #    mounted flush on the smooth ground-floor sandstone wall
    #    (x = 0.12m, y = -3.10m, z = 1.85m), cleanly between the front door
    #    (x = -1.55m, lintel right edge -0.79m) and ground window shutter
    #    (x = 1.85m, left edge +0.65m), well below the z = 2.92 cornice &
    #    z = 3.0 half-timber band.
    # ------------------------------------------------------------------
    px, py, pz = 0.12, -3.10, 1.85
    pw, ph = 0.50, 0.30

    # Separate child group for plaque 3D frame + raised relief typography
    b.set_group("address_plaque_relief")

    # Subtle cream-sandstone wall mounting backing frame, seated flush into y = -3.10
    b.box(px, py - 0.012, pz, pw + 0.04, 0.028, ph + 0.04, cream, bevel=0.008)
    # Beveled deep cobalt-blue enameled steel plaque body
    b.box(px, py - 0.032, pz, pw, 0.022, ph, cobalt_body, bevel=0.007)

    # Packed glossy cobalt-blue porcelain-enamel PBR PNG texture face (512x256 packed in GLB!)
    png_bytes = build_cobalt_enamel_png(512, 256)
    enamel_tex_mat = make_textured_enamel_mat(
        "christiane_plaque_cobalt_tex",
        png_bytes,
        512,
        256,
        roughness=0.15,
        coat=0.88,
    )
    b.textured_child_quad("address_plaque_face", px, py - 0.044, pz, pw - 0.012, ph - 0.012, "front", enamel_tex_mat)

    # Subtle raised 3D white-enamel outer relief border bars around the plaque
    bt = 0.012
    bd = 0.007
    by_rel = py - 0.047
    b.box(px, by_rel, pz + ph * 0.5 - 0.016, pw - 0.024, bd, bt, white_enamel, bevel=0.002)
    b.box(px, by_rel, pz - ph * 0.5 + 0.016, pw - 0.024, bd, bt, white_enamel, bevel=0.002)
    b.box(px - pw * 0.5 + 0.016, by_rel, pz, bt, bd, ph - 0.024, white_enamel, bevel=0.002)
    b.box(px + pw * 0.5 - 0.016, by_rel, pz, bt, bd, ph - 0.024, white_enamel, bevel=0.002)

    # 4 small warm brass corner mounting rosette studs
    for sx in (-pw * 0.5 + 0.030, pw * 0.5 - 0.030):
        for sz in (-ph * 0.5 + 0.030, ph * 0.5 - 0.030):
            b.cyl(px + sx, by_rel - 0.002, pz + sz, 0.008, 0.008, 0.008, brass, verts=8, rot=(math.pi * 0.5, 0, 0), smooth=False)

    # Crisp 3D extruded DejaVu Sans Bold raised white-enamel relief lettering:
    # Top line: "Ladenburger Str." | Bottom centerpiece: bold "80"
    b.text_3d(
        "Ladenburger Str.",
        px,
        by_rel - 0.003,
        pz + 0.068,
        max_w=pw - 0.10,
        max_h=0.072,
        depth=0.010,
        mat_key=white_enamel,
        normal_dir="front",
        res_u=3,
    )
    b.text_3d(
        "80",
        px,
        by_rel - 0.004,
        pz - 0.048,
        max_w=0.22,
        max_h=0.118,
        depth=0.012,
        mat_key=white_enamel,
        normal_dir="front",
        res_u=3,
    )

    b.set_group("body")
    b.export(os.path.join(SPECIAL_OUT, "christiane.glb"))


# ==============================================================================
# MAIN BUILD ENTRYPOINT
# ==============================================================================

def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    only_skirted = "--only-skirted" in argv
    only_simplepoly = "--only-simplepoly" in argv

    print("=" * 78)
    print("Project Love Fighter v3.8 — Building SimplePoly Urban Kit & Phase 3/4 Landmarks")
    print("=" * 78)
    probe_sketchfab_api()

    if only_skirted:
        print("\n[Skirted Props Only] Building 5 Foundation-Skirted SimplePoly Hill Props...")
        build_sp_flowerbed_round()
        build_sp_flowerbed_rect()
        build_sp_pergola_gazebo()
        build_sp_drinking_fountain()
        build_sp_bus_shelter()
        print("\nAll 5 foundation-skirted SimplePoly GLB assets exported successfully!")
        return

    print("\n[1/4] Building 11 SimplePoly Urban 3D Props (public/assets/models/simplepoly_urban/)...")
    build_sp_park_bench()
    build_sp_trash_bin()
    build_sp_park_lamp()
    build_sp_flowerbed_round()
    build_sp_flowerbed_rect()
    build_sp_pergola_gazebo()
    build_sp_picket_fence()
    build_sp_trimmed_hedge()
    build_sp_drinking_fountain()
    build_sp_park_bollard()
    build_sp_bus_shelter()

    if only_simplepoly:
        print("\nAll 11 SimplePoly Urban GLB assets exported successfully!")
        return

    print("\n[2/4] Building Monumental Heidelberger Schloss (public/assets/models/landmarks/heidelberger_schloss.glb)...")
    build_heidelberger_schloss()

    print("\n[3/4] Building Monumental Allianz Arena (public/assets/models/landmarks/allianz_arena.glb)...")
    build_allianz_arena()

    print("\n[4/4] Building Christiane's House w/ 'Ladenburger Str. 80' Plaque (public/assets/models/special_buildings/christiane.glb)...")
    build_christiane()

    print("\nAll 14 GLB assets exported successfully!")


if __name__ == "__main__":
    main()

