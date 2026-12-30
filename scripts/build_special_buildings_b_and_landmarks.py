#!/usr/bin/env python3
"""
Project Love Fighter v3.5.0 — Subagent C Blender 4.0 Master Asset Builder
Builds 43 Palworld Stylized Daylight 3D GLBs (Y-up via export_yup=True):
  A) 20 Special Buildings (Batch B) -> public/assets/models/special_buildings/
  B) 10 Panoramic Landmarks         -> public/assets/models/landmarks/
  C)  8 Regional Houses & Row Homes -> public/assets/models/houses/
  D)  5 Transit & Interactive Props -> public/assets/models/transit/

Export contract:
- Blender Z-up -> glTF Y-up (export_yup=True)
- Front entrance faces Blender -Y (Three.js +Z); vehicles face +X
- Ground contact at Blender z = 0, centered horizontally
- Rotating radar/dish pivots named 'spinDish'
- Matte plaster/stone/wood (roughness 0.72-0.88), glossy glass/metal/water (0.12-0.32)
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

ROOT = "/home/antigravity/project-love-fighter/public/assets/models"
SPECIAL_OUT = os.path.join(ROOT, "special_buildings")
LANDMARK_OUT = os.path.join(ROOT, "landmarks")
HOUSE_OUT = os.path.join(ROOT, "houses")
TRANSIT_OUT = os.path.join(ROOT, "transit")

for _d in (SPECIAL_OUT, LANDMARK_OUT, HOUSE_OUT, TRANSIT_OUT):
    os.makedirs(_d, exist_ok=True)


# ==============================================================================
# COLOR & MATERIAL HELPERS
# ==============================================================================

def _srgb_to_lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_to_rgba(hex_col, alpha=1.0):
    h = hex_col.lstrip("#")
    r = _srgb_to_lin(int(h[0:2], 16) / 255.0)
    g = _srgb_to_lin(int(h[2:4], 16) / 255.0)
    b = _srgb_to_lin(int(h[4:6], 16) / 255.0)
    return (r, g, b, alpha)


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
# SCENE BUILDER (FAST, CLEAN BMESH + SELECTIVE SMOOTHING + PIVOT SUPPORT)
# ==============================================================================

class Builder:
    def __init__(self, asset_name):
        clear_scene()
        self.asset_name = asset_name
        self.mat_map = {}       # key -> bpy.types.Material
        self.parts = {}         # group_name -> dict(mat_key -> list of (bm, ...))
        self.groups_bm = {}     # group_name -> bmesh
        self.group_mats = {}    # group_name -> list of mat_keys
        self.group_mat_idx = {} # group_name -> dict(mat_key -> idx)
        self.pivots = {}        # group_name -> Vector(x,y,z)
        self.active_group = "body"
        self._init_group("body")

    def _init_group(self, gname, pivot=(0.0, 0.0, 0.0)):
        if gname not in self.groups_bm:
            self.groups_bm[gname] = bmesh.new()
            self.group_mats[gname] = []
            self.group_mat_idx[gname] = {}
            self.pivots[gname] = Vector(pivot)

    def start_spin(self, name="spinDish", pivot=(0.0, 0.0, 0.0)):
        self._init_group(name, pivot=pivot)
        self.active_group = name

    def end_spin(self):
        self.active_group = "body"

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
            # Cap bottom boundary edges
            bedges = [e for e in tb.edges if e.is_boundary]
            if bedges:
                bmesh.ops.contextual_create(tb, geom=bedges)
        bmesh.ops.scale(tb, vec=(rx, ry, rz), verts=tb.verts)
        self._append_bm(tb, mat_key, self._xform(cx, cy, cz, rot), smooth=smooth)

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
        """Revolves list of (r, z) points around local Z axis."""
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
        """Sweeps circular cross-section along 3D polyline using parallel transport frames."""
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
                tang = ((pts[i] - pts[i - 1]).normalized() + (pts[i + 1] - pts[i]).normalized())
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

    def torus(self, cx, cy, cz, major_r, minor_r, mat_key, major_seg=22, minor_seg=8, rot=(0, 0, 0), arc=2.0 * math.pi):
        closed = abs(arc - 2.0 * math.pi) < 1e-4
        n = major_seg if closed else major_seg + 1
        m = self._xform(cx, cy, cz, rot)
        pts = []
        for i in range(n):
            a = (arc * i) / major_seg
            pts.append(m @ Vector((major_r * math.cos(a), major_r * math.sin(a), 0.0)))
        self.tube(pts, minor_r, mat_key, segs=minor_seg, closed=closed, cap=not closed, smooth=True)

    # ---------- ARCHITECTURAL COMPONENTS ----------

    def gable_roof(self, cx, cy, z_eave, w, d, h, mat_key, overhang=0.35, thick=0.14, along_x=True, ridge_mat=None):
        """Real overhanging pitched gable roof with ridge cap."""
        hw = w * 0.5 + overhang
        hd = d * 0.5 + overhang
        if along_x:
            pts = [(-hd, 0.0), (hd, 0.0), (0.0, h), (0.0, h + thick), (-hd, thick), (hd, thick)]
            # Two crisp sloped slabs
            slope_len = math.hypot(hd, h)
            ang = math.atan2(h, hd)
            for sgn in (-1, 1):
                sy_c = cy + sgn * hd * 0.5
                sz_c = z_eave + h * 0.5 + thick * 0.45
                self.box(cx, sy_c, sz_c, hw * 2.0, slope_len, thick, mat_key, rot=(sgn * -ang, 0, 0), bevel=0.02)
            # Ridge cap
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
        """Triangular gable end walls."""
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

    def mansard_roof(self, cx, cy, z_eave, w, d, h1, h2, mat_side, mat_top, overhang=0.25):
        hw, hd = w * 0.5 + overhang, d * 0.5 + overhang
        iw, idp = hw * 0.78, hd * 0.78
        tb = bmesh.new()
        b = [tb.verts.new((-hw, -hd, 0)), tb.verts.new((hw, -hd, 0)), tb.verts.new((hw, hd, 0)), tb.verts.new((-hw, hd, 0))]
        t = [tb.verts.new((-iw, -idp, h1)), tb.verts.new((iw, -idp, h1)), tb.verts.new((iw, idp, h1)), tb.verts.new((-iw, idp, h1))]
        tb.faces.new(list(reversed(b)))
        for i in range(4):
            j = (i + 1) % 4
            tb.faces.new([b[i], b[j], t[j], t[i]])
        tb.faces.new(t)
        bmesh.ops.recalc_face_normals(tb, faces=tb.faces)
        self._append_bm(tb, mat_side, self._xform(cx, cy, z_eave))
        # Cornice band
        self.box(cx, cy, z_eave + 0.06, hw * 2.04, hd * 2.04, 0.14, mat_top, bevel=0.02)
        self.hip_roof(cx, cy, z_eave + h1, iw * 2.0, idp * 2.0, h2, mat_top, overhang=0.08, ridge_ratio=0.45)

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
    ):
        rz, out_v, right_v = dir_basis(normal_dir)
        base = Vector((wx, wy, wz))

        def place(ox, oy, oz, sx, sy, sz, mk, bev=0.0, rot_local=(0, 0, 0)):
            p = base + right_v * ox + out_v * oy + Vector((0, 0, oz))
            self.box(p.x, p.y, p.z, sx, sy, sz, mk, rot=(rot_local[0], rot_local[1], rz + rot_local[2]), bevel=bev)

        # Recessed dark glossy glass
        place(0.0, 0.03, 0.0, w - 0.10, 0.04, h - 0.10, glass_mat)
        # Extruded outer frame bars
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

        if mullions:
            place(0.0, 0.06, 0.0, 0.045, 0.07, h - 0.08, frame_mat)
            place(0.0, 0.06, 0.05, w - 0.08, 0.07, 0.045, frame_mat)

        # Projecting sill
        place(0.0, 0.11, -h * 0.5 - 0.04, w + 0.18, 0.24, 0.09, sill_mat or frame_mat)

        # Open 3D louvered shutters with slats
        if shutter_mat:
            sw = w * 0.42
            sh = h - 0.02
            for sgn in (-1, 1):
                sx = sgn * (w * 0.5 + sw * 0.5 + 0.05)
                # Shutter panel tilted slightly open for lively silhouette
                place(sx, 0.085, 0.0, sw, 0.055, sh, shutter_mat, rot_local=(0, 0, sgn * -0.14))
                # Louver slats
                for k in range(3):
                    sz = -sh * 0.30 + k * (sh * 0.30)
                    place(sx, 0.115, sz, sw * 0.80, 0.03, 0.055, shutter_mat, rot_local=(0.35, 0, sgn * -0.14))

        # 3D flower box with foliage & blooms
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

        # Stone entrance steps
        sm = step_mat or frame_mat
        for i in range(steps):
            sw = w + 0.55 + (steps - 1 - i) * 0.30
            sd = 0.45 + (steps - 1 - i) * 0.34
            sh = 0.16
            place(0.0, sd * 0.5 + 0.02, sh * (i + 0.5), sw, sd, sh, sm)

        step_top = steps * 0.16
        # Door frame jambs & lintel
        ft = 0.14
        place(-w * 0.5 - ft * 0.35, 0.08, step_top + h * 0.5, ft, 0.22, h + ft * 0.5, frame_mat)
        place(w * 0.5 + ft * 0.35, 0.08, step_top + h * 0.5, ft, 0.22, h + ft * 0.5, frame_mat)
        place(0.0, 0.10, step_top + h + ft * 0.35, w + ft * 1.9, 0.26, ft, frame_mat)

        # Recessed door leaf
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
            # Support brackets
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
        # Top handrail front & sides
        place(0.0, d - 0.05, rh, w, 0.09, 0.08, rail_mat)
        for sgn in (-1, 1):
            place(sgn * (w * 0.5 - 0.05), d * 0.5, rh, 0.09, d, 0.08, rail_mat)
            place(sgn * (w * 0.5 - 0.05), d - 0.05, rh * 0.5, 0.10, 0.10, rh, rail_mat)
        # Balusters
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

    def mini_palm(self, px, py, pz, h, trunk_mat, leaf_mat, tilt=(0.22, 0.0)):
        pts = []
        rads = []
        for i in range(7):
            t = i / 6.0
            pts.append((px + math.sin(t * 1.4) * h * tilt[0], py + math.sin(t * 1.4) * h * tilt[1], pz + t * h))
            rads.append(0.18 * (1.0 - 0.45 * t))
        self.tube(pts, rads, trunk_mat, segs=7, cap=True)
        top = Vector(pts[-1])
        for i in range(7):
            ang = (2.0 * math.pi * i) / 7.0
            fr = []
            for s in range(4):
                u = s / 3.0
                r = u * (h * 0.52)
                dz = math.sin(u * 2.2) * (h * 0.14) - u * u * (h * 0.28)
                fr.append(top + Vector((math.cos(ang) * r, math.sin(ang) * r, dz)))
            self.tube(fr, [0.09, 0.14, 0.10, 0.025], leaf_mat, segs=5, cap=True)

    def bush(self, bx, by, bz, r, leaf_mat, flower_mat=None):
        self.sphere(bx, by, bz + r * 0.65, r, r * 0.92, r * 0.72, leaf_mat, u=10, v=7)
        self.sphere(bx + r * 0.45, by - r * 0.25, bz + r * 0.48, r * 0.62, r * 0.58, r * 0.52, leaf_mat, u=8, v=6)
        if flower_mat:
            for ang in (0.4, 2.1, 4.0):
                fx = bx + math.cos(ang) * r * 0.68
                fy = by + math.sin(ang) * r * 0.62
                self.sphere(fx, fy, bz + r * 0.85, r * 0.19, r * 0.19, r * 0.16, flower_mat, u=6, v=5)

    def potted_plant(self, px, py, pz, pot_mat, leaf_mat, flower_mat=None, scale=1.0):
        self.cyl(px, py, pz + 0.22 * scale, 0.16 * scale, 0.24 * scale, 0.44 * scale, pot_mat, verts=10)
        self.cyl(px, py, pz + 0.44 * scale, 0.26 * scale, 0.26 * scale, 0.07 * scale, pot_mat, verts=10)
        self.bush(px, py, pz + 0.44 * scale, 0.26 * scale, leaf_mat, flower_mat)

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
            # Horizontal plates
            for zoff in (-hz * 0.48, hz * 0.48):
                p = base + Vector((0, 0, zoff))
                self.box(p.x, p.y, p.z, span + 0.05, t, t, beam_mat, rot=(0, 0, rz))
            # Vertical studs
            n_studs = max(3, int(span / 1.8) + 1)
            for i in range(n_studs):
                ox = -span * 0.48 + span * 0.96 * i / (n_studs - 1)
                p = base + right_v * ox
                self.box(p.x, p.y, p.z, t, t, hz, beam_mat, rot=(0, 0, rz))
            # Diagonal braces at ends
            for sgn in (-1, 1):
                p = base + right_v * (sgn * span * 0.34)
                self.box(p.x, p.y, p.z, t * 0.85, t * 0.9, hz * 1.10, beam_mat, rot=(0, sgn * 0.52, rz))

    def block_digit_80(self, cx, cy, cz, height, depth, mat_key, normal_dir="front"):
        """Crisp extruded 3D '80' numerals facing normal_dir."""
        rz, out_v, right_v = dir_basis(normal_dir)
        base = Vector((cx, cy, cz))
        s = height * 0.11

        def seg(ox, oz, sx, sz):
            p = base + right_v * ox + out_v * 0.02 + Vector((0, 0, oz))
            self.box(p.x, p.y, p.z, sx, depth, sz, mat_key, rot=(0, 0, rz), bevel=0.01)

        dw = height * 0.50
        # Digit '8' on left
        ox8 = -height * 0.36
        seg(ox8, height * 0.44, dw, s)
        seg(ox8, 0.0, dw, s)
        seg(ox8, -height * 0.44, dw, s)
        seg(ox8 - dw * 0.45, height * 0.22, s, height * 0.48)
        seg(ox8 + dw * 0.45, height * 0.22, s, height * 0.48)
        seg(ox8 - dw * 0.45, -height * 0.22, s, height * 0.48)
        seg(ox8 + dw * 0.45, -height * 0.22, s, height * 0.48)
        # Digit '0' on right
        ox0 = height * 0.36
        seg(ox0, height * 0.44, dw, s)
        seg(ox0, -height * 0.44, dw, s)
        seg(ox0 - dw * 0.45, 0.0, s, height * 0.96)
        seg(ox0 + dw * 0.45, 0.0, s, height * 0.96)

    def heart_3d(self, cx, cy, cz, scale, depth, mat_key, normal_dir="front"):
        rz, out_v, right_v = dir_basis(normal_dir)
        pts = []
        for i in range(18):
            t = 2.0 * math.pi * i / 18.0
            hx = 16.0 * (math.sin(t) ** 3) / 17.0 * scale
            hy = (13.0 * math.cos(t) - 5.0 * math.cos(2 * t) - 2.0 * math.cos(3 * t) - math.cos(4 * t)) / 17.0 * scale
            pts.append((hx, hy))
        self.prism(pts, -depth * 0.5, depth * 0.5, mat_key, cx=cx, cy=cy, cz=cz, rot=(math.pi * 0.5, 0, rz), smooth=True)

    def honor_arch_80(self, cx, cy, cz, span, h, wood_mat, accent_mat, num_mat, emblem="heart", emblem_mat=None):
        """Grand wooden 80 Endboss honor arch with twin carved posts, lintel, 3D '80' & emblem."""
        for sgn in (-1, 1):
            px = cx + sgn * span * 0.5
            self.box(px, cy, cz + 0.28, 0.62, 0.62, 0.56, accent_mat, bevel=0.04)
            self.box(px, cy, cz + h * 0.5, 0.38, 0.38, h, wood_mat, bevel=0.03)
            # Decorative finial
            self.sphere(px, cy, cz + h + 0.35, 0.24, 0.24, 0.28, accent_mat, u=10, v=7)
        # Main lintel beam & roof cap
        self.box(cx, cy, cz + h - 0.15, span + 1.2, 0.50, 0.56, wood_mat, bevel=0.04)
        self.box(cx, cy, cz + h + 0.24, span + 1.5, 0.72, 0.22, accent_mat, bevel=0.03)
        # Center crest plaque
        self.box(cx, cy, cz + h + 0.92, 2.25, 0.32, 1.18, wood_mat, bevel=0.04)
        self.box(cx, cy - 0.02, cz + h + 0.92, 2.02, 0.30, 0.98, accent_mat, bevel=0.03)
        self.block_digit_80(cx - 0.34, cy - 0.18, cz + h + 0.92, 0.68, 0.12, num_mat, "front")
        if emblem == "heart":
            self.heart_3d(cx + 0.62, cy - 0.20, cz + h + 0.94, 0.38, 0.18, emblem_mat or num_mat, "front")
        else:
            # Lightbulb / brain emblem
            self.sphere(cx + 0.60, cy - 0.18, cz + h + 1.02, 0.24, 0.20, 0.27, emblem_mat or num_mat, u=10, v=8)
            self.cyl(cx + 0.60, cy - 0.18, cz + h + 0.72, 0.13, 0.15, 0.20, accent_mat, verts=10)
            # Glowing rays
            for ang in (-0.8, 0.0, 0.8):
                rx = cx + 0.60 + math.sin(ang) * 0.38
                rz = cz + h + 1.06 + math.cos(ang) * 0.36
                self.box(rx, cy - 0.18, rz, 0.06, 0.06, 0.18, emblem_mat or num_mat, rot=(0, ang, 0))

    def mini_prop_plane(self, cx, cy, cz, body_mat, accent_mat, glass_mat, rot_z=0.0, scale=1.0):
        """Cute yellow propeller airplane (facing +X rotated by rot_z)."""
        m = Matrix.Translation((cx, cy, cz)) @ Matrix.Rotation(rot_z, 4, "Z") @ Matrix.Scale(scale, 4)

        def p_box(x, y, z, sx, sy, sz, mk, r=(0, 0, 0)):
            tb = bmesh.new()
            bmesh.ops.create_cube(tb, size=1.0)
            bmesh.ops.scale(tb, vec=(sx, sy, sz), verts=tb.verts)
            bmesh.ops.bevel(tb, geom=list(tb.edges), offset=min(sx, sy, sz) * 0.18, segments=1, affect="EDGES", clamp_overlap=True)
            self._append_bm(tb, mk, m @ self._xform(x, y, z, r), smooth=True)

        def p_cyl(x, y, z, r1, r2, h, mk, verts=12, rot=(0, math.pi * 0.5, 0)):
            tb = bmesh.new()
            bmesh.ops.create_cone(tb, cap_ends=True, segments=verts, radius1=r1, radius2=r2, depth=h)
            self._append_bm(tb, mk, m @ self._xform(x, y, z, rot), smooth=True)

        # Fuselage
        p_cyl(0.0, 0.0, 0.95, 0.42, 0.18, 3.2, body_mat, verts=12, rot=(0, -math.pi * 0.5, 0))
        p_cyl(1.65, 0.0, 0.95, 0.40, 0.30, 0.38, accent_mat, verts=12, rot=(0, math.pi * 0.5, 0))
        # Spinner + propeller blades
        p_cyl(1.92, 0.0, 0.95, 0.14, 0.02, 0.28, accent_mat, verts=10, rot=(0, math.pi * 0.5, 0))
        p_box(1.90, 0.0, 0.95, 0.05, 1.35, 0.12, accent_mat, r=(0.45, 0, 0))
        # High wings + struts
        p_box(0.35, 0.0, 1.48, 0.92, 4.4, 0.10, body_mat)
        p_box(0.35, 0.0, 1.54, 0.32, 4.35, 0.04, accent_mat)
        # Canopy glass
        p_box(0.55, 0.0, 1.25, 0.85, 0.62, 0.42, glass_mat)
        # Tail
        p_box(-1.35, 0.0, 1.05, 0.52, 1.45, 0.07, body_mat)
        p_box(-1.38, 0.0, 1.45, 0.58, 0.08, 0.82, accent_mat)
        # Landing wheels
        for sy in (-0.52, 0.52):
            p_cyl(0.65, sy, 0.26, 0.24, 0.24, 0.14, accent_mat, verts=10, rot=(math.pi * 0.5, 0, 0))
            p_cyl(0.65, sy * 0.72, 0.55, 0.05, 0.05, 0.65, accent_mat, verts=6, rot=(sy * -0.45, 0, 0))

    # ---------- EXPORT ----------

    def export(self, out_path, target_height=None, target_length_x=None):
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

        # Parent spin objects to body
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

        scale = 1.0
        if target_height is not None and sz.z > 1e-4:
            scale = target_height / sz.z
        elif target_length_x is not None and sz.x > 1e-4:
            scale = target_length_x / sz.x

        cx = (mn.x + mx.x) * 0.5
        cy = (mn.y + mx.y) * 0.5
        min_z = mn.z

        roots = [o for o in bpy.context.scene.objects if o.parent is None]
        for r in roots:
            r.location.x = (r.location.x - cx) * scale
            r.location.y = (r.location.y - cy) * scale
            r.location.z = (r.location.z - min_z) * scale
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
        print(f"  [OK] {os.path.basename(out_path):28s} | {kb:6.1f} KB | {total_faces:4d} faces | {final_sz.x:.1f}x{final_sz.y:.1f}x{final_sz.z:.1f}m")


# ==============================================================================
# A) 20 SPECIAL BUILDINGS (BATCH B)
# ==============================================================================

def build_therme_erding():
    b = Builder("therme_erding")
    sand = b.mat("sand", "#e8d9be", 0.84)
    cream = b.mat("cream", "#f4ece0", 0.78)
    wood = b.mat("wood", "#b98450", 0.78)
    dome_glass = b.mat("dome_glass", "#3ad1cf", 0.14, metallic=0.1, alpha=0.58, coat=0.8)
    steel = b.mat("steel", "#d6e2ea", 0.28, metallic=0.72)
    water = b.mat("water", "#24cce0", 0.12, metallic=0.05, alpha=0.85, coat=0.9)
    slide_r = b.mat("slide_red", "#ff5442", 0.24, coat=0.6)
    slide_y = b.mat("slide_yellow", "#ffd12e", 0.24, coat=0.6)
    palm_t = b.mat("palm_trunk", "#8f6741", 0.86)
    leaf = b.mat("leaf", "#3fa34d", 0.74)
    lounger = b.mat("lounger", "#fff7ea", 0.68)
    towel = b.mat("towel", "#ff8a3d", 0.82)

    # Sunlit sandstone deck plinth
    b.box(0, 0, 0.28, 15.0, 13.0, 0.56, sand, bevel=0.08)
    # Grand circular drum base
    b.cyl(0, 1.0, 1.45, 4.8, 4.8, 1.85, cream, verts=22)
    b.torus(0, 1.0, 2.38, 4.85, 0.22, steel, major_seg=24, minor_seg=8)
    # Translucent turquoise glass dome
    b.sphere(0, 1.0, 2.35, 4.75, 4.75, 4.35, dome_glass, u=22, v=12, half=True)
    # Rib arches over dome
    for i in range(6):
        ang = math.pi * i / 6.0
        b.torus(0, 1.0, 2.35, 4.80, 0.11, steel, major_seg=20, minor_seg=6, rot=(math.pi * 0.5, 0, ang), arc=math.pi)
    # Crown skylight lantern
    b.cyl(0, 1.0, 6.75, 1.25, 1.05, 0.55, steel, verts=16)
    b.sphere(0, 1.0, 6.95, 1.1, 1.1, 0.55, dome_glass, u=14, v=7, half=True)

    # Front grand entrance portico
    b.box(0, -4.1, 1.35, 4.2, 2.2, 1.65, cream, bevel=0.06)
    b.box(0, -4.8, 2.25, 4.8, 1.8, 0.24, wood, bevel=0.04)
    b.door_3d(0, -5.2, 0.56, 2.0, 1.55, "front", steel, dome_glass, sand, double=True, steps=1)

    # Outdoor turquoise thermal splash pool
    b.box(-2.1, -3.5, 0.62, 5.2, 3.6, 0.26, cream, bevel=0.05)
    b.box(-2.1, -3.5, 0.68, 4.6, 3.0, 0.20, water)

    # 2 Curving 3D tube waterslides spiraling out of dome
    pts1 = []
    for i in range(18):
        t = i / 17.0
        ang = -0.35 + t * 2.55
        r = 4.6 + t * 2.2
        z = 4.8 * (1.0 - t * 0.84) + 0.82
        pts1.append((r * math.cos(ang), 1.0 + r * math.sin(ang) - 1.8 * t, z))
    b.tube(pts1, 0.44, slide_r, segs=10, cap=True)
    # Support stilts
    for idx in (5, 10, 14):
        p = pts1[idx]
        b.cyl(p[0], p[1], p[2] * 0.5, 0.14, 0.16, p[2], steel, verts=8)

    pts2 = []
    for i in range(18):
        t = i / 17.0
        ang = 3.25 - t * 2.1
        r = 4.5 + t * 1.9
        z = 4.1 * (1.0 - t * 0.82) + 0.78
        pts2.append((r * math.cos(ang), 1.0 + r * math.sin(ang) - 2.3 * t, z))
    b.tube(pts2, 0.38, slide_y, segs=10, cap=True)
    for idx in (6, 12):
        p = pts2[idx]
        b.cyl(p[0], p[1], p[2] * 0.5, 0.12, 0.14, p[2], steel, verts=8)

    # Mini palms & deck loungers
    b.mini_palm(5.6, -4.6, 0.56, 3.4, palm_t, leaf, tilt=(0.20, -0.10))
    b.mini_palm(-6.0, -4.2, 0.56, 3.1, palm_t, leaf, tilt=(-0.18, -0.12))
    b.mini_palm(-5.8, 3.8, 0.56, 3.5, palm_t, leaf, tilt=(-0.15, 0.12))
    for lx, ly in ((2.6, -4.6), (4.0, -4.6), (-4.8, -2.5)):
        b.box(lx, ly, 0.74, 0.75, 1.65, 0.16, lounger, bevel=0.03)
        b.box(lx, ly + 0.52, 0.92, 0.72, 0.55, 0.10, towel, rot=(-0.48, 0, 0))
    b.export(os.path.join(SPECIAL_OUT, "therme_erding.glb"))


def build_christiane():
    b = Builder("christiane")
    sandstone = b.mat("sandstone", "#b95c46", 0.85)
    rose = b.mat("rose", "#ebada2", 0.82)
    cream = b.mat("cream", "#f5ede0", 0.78)
    timber = b.mat("timber", "#5b3b24", 0.82)
    slate = b.mat("slate", "#3d4652", 0.76)
    glass = b.mat("glass", "#274156", 0.15, metallic=0.2, coat=0.7)
    shutter = b.mat("shutter", "#4b6a58", 0.78)
    leaf = b.mat("leaf", "#3e8d44", 0.76)
    geranium = b.mat("geranium", "#e63946", 0.70)
    door_w = b.mat("door_w", "#6a3c22", 0.76)
    brass = b.mat("brass", "#e0b84c", 0.25, metallic=0.85)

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
    b.export(os.path.join(SPECIAL_OUT, "christiane.glb"))


def build_hunding():
    b = Builder("hunding")
    stone = b.mat("stone", "#969087", 0.88)
    plaster = b.mat("plaster", "#f0e7d6", 0.82)
    timber = b.mat("timber", "#7a4d29", 0.82)
    timber_dark = b.mat("timber_dark", "#4c2f18", 0.84)
    shingle = b.mat("shingle", "#64442b", 0.85)
    glass = b.mat("glass", "#2b4252", 0.16, metallic=0.18, coat=0.7)
    shutter = b.mat("shutter", "#3a6b47", 0.78)
    leaf = b.mat("leaf", "#3e8d44", 0.76)
    flower = b.mat("flower", "#e63946", 0.72)
    milk = b.mat("milk", "#c9d4dc", 0.28, metallic=0.78)
    firewood = b.mat("firewood", "#9e6b3f", 0.88)

    # Stone plinth & main Bavarian Vierseithof chalet house
    b.box(0, 0, 1.25, 8.8, 6.8, 2.5, stone, bevel=0.05)
    b.box(0, 0, 3.85, 8.65, 6.65, 2.75, timber, bevel=0.04)
    b.box(0, -0.02, 1.25, 8.86, 6.86, 0.22, plaster, bevel=0.02)
    # Overhanging shingled Bavarian roof
    b.gable_wall_fill(0, 0, 5.2, 8.65, 6.65, 2.7, timber_dark, along_x=True)
    b.gable_roof(0, 0, 5.2, 8.8, 6.8, 2.8, shingle, overhang=1.05, thick=0.18, along_x=True, ridge_mat=timber_dark)
    b.chimney_3d(-2.2, 1.1, 6.6, 0.9, 0.9, 2.0, stone, timber_dark)

    # Wrap-around carved wooden balcony (front + sides)
    b.balcony_3d(0.0, -3.35, 2.58, 9.0, 1.15, "front", timber_dark, timber, leaf_mat=leaf, flower_mat=flower)
    b.balcony_3d(-4.35, 0.0, 2.58, 6.6, 0.95, "left", timber_dark, timber, leaf_mat=leaf, flower_mat=flower)
    b.balcony_3d(4.35, 0.0, 2.58, 6.6, 0.95, "right", timber_dark, timber, leaf_mat=leaf, flower_mat=flower)

    # Doors & windows
    b.door_3d(0.0, -3.40, 0.0, 1.45, 2.1, "front", timber_dark, timber, stone, double=True, steps=2)
    for wx in (-2.5, 2.5):
        b.window_3d(wx, -3.40, 1.45, 1.1, 1.05, "front", plaster, glass, shutter_mat=shutter, sill_mat=timber_dark)
        b.window_3d(wx, -3.32, 3.92, 1.15, 1.15, "front", plaster, glass, shutter_mat=shutter, sill_mat=timber_dark)
    b.window_3d(0.0, -3.32, 3.92, 1.25, 1.25, "front", plaster, glass, shutter_mat=shutter, sill_mat=timber_dark)

    # Stacked firewood rack on right side
    for row in range(3):
        for col in range(5):
            b.cyl(5.1, -1.6 + col * 0.34, 0.18 + row * 0.27, 0.13, 0.13, 0.95, firewood, verts=7, rot=(0, math.pi * 0.5, 0))
    # Milk can beside entrance
    b.cyl(1.45, -3.85, 0.38, 0.24, 0.22, 0.72, milk, verts=12)
    b.cyl(1.45, -3.85, 0.80, 0.14, 0.18, 0.18, milk, verts=10)
    # Timber pasture fence out front left
    for fx in (-5.6, -4.1, -2.6):
        b.box(fx, -5.2, 0.52, 0.16, 0.16, 1.04, timber_dark, bevel=0.02)
    b.box(-4.1, -5.2, 0.78, 3.3, 0.10, 0.12, timber)
    b.box(-4.1, -5.2, 0.42, 3.3, 0.10, 0.12, timber)
    b.export(os.path.join(SPECIAL_OUT, "hunding.glb"))


def build_ayahuasca():
    b = Builder("ayahuasca")
    bamboo = b.mat("bamboo", "#c49a55", 0.78)
    wood_d = b.mat("wood_d", "#6d4526", 0.84)
    thatch = b.mat("thatch", "#bfa054", 0.88)
    stone = b.mat("stone", "#86827b", 0.86)
    ember = b.mat("ember", "#ff621c", 0.45, emission_hex="#ff6a1a", emission_strength=2.2)
    fern = b.mat("fern", "#2f8f46", 0.74)
    fern_lt = b.mat("fern_lt", "#52b859", 0.72)
    flags = [
        b.mat("flag_r", "#e63946", 0.80),
        b.mat("flag_y", "#f9c74f", 0.80),
        b.mat("flag_b", "#3a86ff", 0.80),
        b.mat("flag_g", "#43aa8b", 0.80),
    ]
    door_m = b.mat("door_m", "#563218", 0.78)
    canvas = b.mat("canvas", "#e6d8bd", 0.84)

    # Raised wooden deck
    b.cyl(0, 0.8, 0.18, 4.6, 4.6, 0.36, wood_d, verts=8)
    # Octagonal bamboo/canvas yurt pavilion
    b.cyl(0, 0.8, 1.85, 3.85, 3.85, 3.0, canvas, verts=8)
    for i in range(8):
        ang = (2.0 * math.pi * i) / 8.0 + math.pi / 8.0
        px = math.cos(ang) * 3.88
        py = 0.8 + math.sin(ang) * 3.88
        b.cyl(px, py, 1.85, 0.16, 0.16, 3.25, bamboo, verts=8)
    b.torus(0, 0.8, 3.35, 3.92, 0.18, bamboo, major_seg=8, minor_seg=6)
    # Conical thatched dome roof
    b.lathe([(4.9, 0.0), (4.2, 0.8), (2.9, 1.9), (1.3, 2.85), (0.32, 3.3)], thatch, verts=12, cx=0, cy=0.8, cz=3.2)
    b.cyl(0, 0.8, 6.6, 0.38, 0.25, 0.45, bamboo, verts=10)
    # Door opening facing front
    b.door_3d(0, -2.95, 0.36, 1.5, 2.25, "front", bamboo, door_m, wood_d, double=True, steps=1)

    # Sacred central stone firepit outside front
    fp_y = -5.2
    for i in range(10):
        ang = (2.0 * math.pi * i) / 10.0
        b.sphere(math.cos(ang) * 1.05, fp_y + math.sin(ang) * 1.05, 0.24, 0.30, 0.26, 0.24, stone, u=7, v=5)
    b.cyl(0, fp_y, 0.12, 0.85, 0.85, 0.20, stone, verts=10)
    b.sphere(0, fp_y, 0.32, 0.55, 0.55, 0.26, ember, u=9, v=6)
    b.cone(0, fp_y, 0.72, 0.34, 0.65, ember, verts=7)

    # Colorful prayer flags strung from poles to yurt
    for sgn in (-1, 1):
        px = sgn * 3.8
        py = -4.8
        b.cyl(px, py, 1.75, 0.08, 0.06, 3.5, bamboo, verts=7)
        a0 = Vector((px, py, 3.25))
        a1 = Vector((sgn * 2.5, -2.2, 3.4))
        b.tube([a0, (a0 + a1) * 0.5 + Vector((0, 0, -0.35)), a1], 0.025, wood_d, segs=5)
        for k in range(4):
            t = (k + 0.5) / 4.0
            fp = a0.lerp(a1, t) + Vector((0, 0, -0.35 * math.sin(t * math.pi) - 0.18))
            b.box(fp.x, fp.y, fp.z, 0.30, 0.03, 0.38, flags[k % 4])

    # Broad tropical fern leaves around base
    for fx, fy, sc in ((-3.9, -2.6, 1.0), (4.0, -2.4, 1.1), (-4.4, 2.2, 1.2), (4.5, 2.4, 1.0), (2.4, -4.6, 0.85)):
        for i in range(6):
            ang = 2.0 * math.pi * i / 6.0
            pts = [
                (fx, fy, 0.12),
                (fx + math.cos(ang) * 0.7 * sc, fy + math.sin(ang) * 0.7 * sc, 0.65 * sc),
                (fx + math.cos(ang) * 1.4 * sc, fy + math.sin(ang) * 1.4 * sc, 0.32 * sc),
            ]
            b.tube(pts, [0.10, 0.18 * sc, 0.03], fern if i % 2 == 0 else fern_lt, segs=5)
    b.export(os.path.join(SPECIAL_OUT, "ayahuasca.glb"))


def build_schmuggel_bucht():
    b = Builder("schmuggel_bucht")
    ochre = b.mat("ochre", "#d89c4f", 0.84)
    stone = b.mat("stone", "#b88a55", 0.86)
    wood = b.mat("wood", "#6e4726", 0.82)
    thatch = b.mat("thatch", "#cfb060", 0.88)
    terracotta = b.mat("terracotta", "#c75b39", 0.78)
    glass = b.mat("glass", "#1e3a4c", 0.16, metallic=0.2, coat=0.7)
    shutter = b.mat("shutter", "#1f7a8c", 0.76)
    gold = b.mat("gold", "#f5c23b", 0.25, metallic=0.85)
    neon_r = b.mat("neon_r", "#ff3b5c", 0.32, emission_hex="#ff3b5c", emission_strength=2.2)
    neon_g = b.mat("neon_g", "#1fd97f", 0.32, emission_hex="#1fd97f", emission_strength=2.0)
    flame = b.mat("flame", "#ff7f1e", 0.35, emission_hex="#ff8c1a", emission_strength=2.5)
    crate = b.mat("crate", "#a3703f", 0.84)

    # Cliffside ochre stone base & casino villa
    b.box(0, 0, 0.7, 9.6, 7.6, 1.4, stone, bevel=0.08)
    b.box(0.4, 0.8, 3.1, 7.6, 5.4, 3.4, ochre, bevel=0.05)
    b.gable_wall_fill(0.4, 0.8, 4.8, 7.6, 5.4, 2.2, ochre, along_x=True)
    b.gable_roof(0.4, 0.8, 4.8, 7.6, 5.4, 2.3, terracotta, overhang=0.48, along_x=True)

    # Thatched terrace bar out front left
    b.box(-2.2, -2.5, 1.55, 4.4, 3.0, 0.32, wood, bevel=0.03)
    for tx in (-4.1, -0.3):
        for ty in (-3.8, -1.6):
            b.cyl(tx, ty, 2.85, 0.14, 0.14, 2.5, wood, verts=8)
    b.hip_roof(-2.2, -2.6, 4.0, 4.4, 2.9, 1.4, thatch, overhang=0.45, ridge_ratio=0.5)
    b.box(-2.2, -3.2, 2.15, 3.4, 0.72, 0.92, wood, bevel=0.03)

    # Wooden stairs down to beach level
    for i in range(5):
        b.box(2.3, -2.3 - i * 0.42, 1.32 - i * 0.25, 2.0, 0.44, 0.24, wood, bevel=0.02)

    # Glowing roulette-wheel crest on gable
    b.cyl(0.4, -1.96, 5.65, 1.05, 1.05, 0.22, gold, verts=18, rot=(math.pi * 0.5, 0, 0))
    b.cyl(0.4, -2.06, 5.65, 0.84, 0.84, 0.14, neon_r, verts=18, rot=(math.pi * 0.5, 0, 0))
    b.cyl(0.4, -2.14, 5.65, 0.48, 0.48, 0.12, neon_g, verts=14, rot=(math.pi * 0.5, 0, 0))
    b.cyl(0.4, -2.20, 5.65, 0.18, 0.18, 0.16, gold, verts=10, rot=(math.pi * 0.5, 0, 0))

    # Door & windows
    b.door_3d(2.3, -1.9, 1.4, 1.45, 2.15, "front", stone, wood, wood, double=True, steps=0)
    b.window_3d(-1.4, -1.9, 3.2, 1.1, 1.25, "front", stone, glass, shutter_mat=shutter)
    b.window_3d(2.3, -1.9, 4.1, 1.1, 0.9, "front", stone, glass, shutter_mat=shutter)

    # Tiki torches
    for tx, ty in ((4.0, -3.5), (-4.2, -4.1), (0.6, -4.1)):
        b.cyl(tx, ty, 1.45, 0.08, 0.06, 2.4, wood, verts=7)
        b.cyl(tx, ty, 2.65, 0.14, 0.18, 0.28, stone, verts=8)
        b.cone(tx, ty, 2.95, 0.15, 0.36, flame, verts=7)

    # Wooden smuggler crates
    for cx, cy, cz, sc in ((3.6, -2.6, 1.78, 0.78), (4.2, -2.2, 1.72, 0.65), (3.85, -2.4, 2.42, 0.56)):
        b.box(cx, cy, cz, sc, sc, sc, crate, rot=(0, 0, 0.25), bevel=0.03)
    b.export(os.path.join(SPECIAL_OUT, "schmuggel_bucht.glb"))


def build_airport_muc():
    b = Builder("airport_muc")
    conc = b.mat("conc", "#dce2e6", 0.78)
    white = b.mat("white", "#f4f6f8", 0.58)
    glass = b.mat("glass", "#4ca8cf", 0.12, metallic=0.25, coat=0.9)
    steel = b.mat("steel", "#8f9eab", 0.26, metallic=0.82)
    accent = b.mat("accent", "#0066b3", 0.35, metallic=0.25, coat=0.6)
    asphalt = b.mat("asphalt", "#4d545c", 0.88)
    radar_m = b.mat("radar", "#ff6622", 0.35, emission_hex="#ff7a2e", emission_strength=0.6)

    # Apron slab
    b.box(0, 0, 0.14, 18.0, 12.0, 0.28, asphalt, bevel=0.04)
    # Main glass terminal hall
    b.box(-1.2, 1.2, 2.1, 11.5, 5.2, 3.6, glass, bevel=0.06)
    for mx in range(-6, 5, 2):
        b.box(mx, -1.42, 2.1, 0.18, 0.24, 3.65, steel)
    # Sweeping modern wing canopy roof
    b.box(-1.2, 1.0, 4.15, 13.4, 7.2, 0.38, white, bevel=0.14, rot=(0.06, 0, 0))
    b.box(-1.2, -2.5, 4.38, 13.6, 0.55, 0.22, accent, bevel=0.04)
    # Entrance doors
    b.door_3d(-1.2, -1.42, 0.28, 3.2, 2.2, "front", steel, glass, conc, double=True, steps=0)

    # Passenger jetway extending out right
    b.box(5.6, -0.4, 2.2, 3.4, 1.25, 1.35, conc, rot=(0, 0, -0.18), bevel=0.05)
    b.cyl(5.8, -0.4, 1.0, 0.18, 0.22, 1.6, steel, verts=8)

    # Tall sleek control tower
    tx, ty = 6.2, 2.8
    b.cyl(tx, ty, 4.4, 0.95, 0.65, 8.2, white, verts=12)
    b.cyl(tx, ty, 8.8, 0.72, 1.65, 1.25, conc, verts=14)
    b.cyl(tx, ty, 9.75, 1.68, 1.85, 1.25, glass, verts=14)
    b.cyl(tx, ty, 10.6, 1.95, 1.45, 0.45, white, verts=14)
    b.cyl(tx, ty, 11.15, 0.12, 0.10, 0.9, steel, verts=8)

    # Rotating radar bar named spinDish!
    b.start_spin("spinDish", pivot=(tx, ty, 11.65))
    b.box(tx, ty, 11.65, 2.8, 0.28, 0.42, radar_m, bevel=0.06)
    b.cyl(tx, ty, 11.55, 0.26, 0.26, 0.35, steel, verts=10)
    b.end_spin()

    # Parked white miniature jet nose/apron detail
    b.cyl(-4.2, -3.9, 1.25, 0.65, 0.65, 3.2, white, verts=12, rot=(0, math.pi * 0.5, -0.3))
    b.cone(-2.1, -4.55, 1.25, 0.65, 1.35, white, verts=12, rot=(0, math.pi * 0.5, -0.3))
    b.box(-4.2, -3.9, 1.15, 1.4, 4.6, 0.14, white, rot=(0, 0, -0.3))
    b.box(-4.6, -3.8, 1.05, 0.85, 0.48, 0.48, accent, rot=(0, math.pi * 0.5, -0.3))
    b.export(os.path.join(SPECIAL_OUT, "airport_muc.glb"))


def build_airport_ost():
    b = Builder("airport_ost")
    asphalt = b.mat("asphalt", "#585f66", 0.88)
    green = b.mat("green", "#3f7d58", 0.74)
    silver = b.mat("silver", "#cfd8de", 0.30, metallic=0.72)
    wood = b.mat("wood", "#8b5d33", 0.80)
    glass = b.mat("glass", "#3b89ad", 0.14, metallic=0.22, coat=0.8)
    orange = b.mat("orange", "#ff6d1f", 0.72)
    white = b.mat("white", "#f7f7f5", 0.76)
    yellow = b.mat("yellow", "#ffd230", 0.28, coat=0.65)
    dark = b.mat("dark", "#2d353c", 0.45, metallic=0.35)

    b.box(0, 0, 0.12, 16.0, 11.0, 0.24, asphalt, bevel=0.04)
    # Arched green/silver hangar (true half-cylinder arch resting flush at z=0.24!)
    arch_pts = [(math.cos(math.pi * i / 14) * 3.6, math.sin(math.pi * i / 14) * 3.4) for i in range(15)]
    arch_rib = [(math.cos(math.pi * i / 14) * 3.68, math.sin(math.pi * i / 14) * 3.48) for i in range(15)]
    b.prism(arch_pts, -3.1, 3.1, green, cx=-2.2, cy=1.2, cz=0.24, rot=(math.pi * 0.5, 0, 0), smooth=True)
    for ry in (-1.9, 1.2, 4.3):
        b.prism(arch_rib, -0.18, 0.18, silver, cx=-2.2, cy=ry, cz=0.24, rot=(math.pi * 0.5, 0, 0), smooth=True)
    b.box(-2.2, -1.94, 1.54, 4.6, 0.22, 2.6, silver, bevel=0.03)
    # Wooden control cab tower
    b.box(4.2, 2.0, 2.1, 2.4, 2.4, 3.8, wood, bevel=0.05)
    b.box(4.2, 2.0, 4.75, 2.9, 2.9, 1.55, glass, bevel=0.04)
    b.hip_roof(4.2, 2.0, 5.55, 3.2, 3.2, 1.15, green, overhang=0.35)
    b.door_3d(4.2, 0.8, 0.24, 1.0, 1.8, "front", silver, wood, steps=1)

    # Rotating radar bar on control tower roof
    b.start_spin("spinDish", pivot=(4.2, 2.0, 6.95))
    b.box(4.2, 2.0, 6.95, 1.85, 0.22, 0.30, orange, bevel=0.04)
    b.cyl(4.2, 2.0, 6.82, 0.18, 0.18, 0.30, silver, verts=8)
    b.end_spin()

    # Striped orange-white windsock
    b.cyl(5.8, -3.2, 2.1, 0.08, 0.06, 3.8, silver, verts=8)
    for k in range(4):
        b.cyl(5.8 + 0.32 + k * 0.36, -3.2, 3.85 - k * 0.05, 0.24 - k * 0.03, 0.21 - k * 0.03, 0.36, orange if k % 2 == 0 else white, verts=10, rot=(0, math.pi * 0.5, 0))

    # Parked yellow propeller plane!
    b.mini_prop_plane(1.4, -3.0, 0.24, yellow, dark, glass, rot_z=0.35, scale=1.05)
    b.export(os.path.join(SPECIAL_OUT, "airport_ost.glb"))


def build_airport_sued():
    b = Builder("airport_sued")
    sand = b.mat("sand", "#e8d5b2", 0.86)
    white = b.mat("white", "#f6f5f0", 0.78)
    turq = b.mat("turq", "#1cb5bd", 0.30, metallic=0.1, coat=0.6)
    wood = b.mat("wood", "#a87344", 0.78)
    glass = b.mat("glass", "#3aa7c9", 0.14, metallic=0.22, coat=0.85)
    orange = b.mat("orange", "#ff6d1f", 0.72)
    palm_t = b.mat("palm_t", "#8c623d", 0.86)
    leaf = b.mat("leaf", "#3ba34b", 0.74)
    steel = b.mat("steel", "#d0dae0", 0.28, metallic=0.75)

    b.box(0, 0, 0.14, 16.0, 11.0, 0.28, sand, bevel=0.05)
    # Whitewashed terminal with turquoise accent
    b.box(-1.5, 1.0, 1.9, 8.6, 5.2, 3.2, white, bevel=0.06)
    b.box(-1.5, 1.0, 3.55, 9.0, 5.6, 0.34, turq, bevel=0.05)
    b.window_3d(-3.2, -1.6, 2.0, 2.2, 1.8, "front", turq, glass)
    b.door_3d(0.4, -1.6, 0.28, 2.0, 2.1, "front", turq, glass, sand, double=True, steps=1)

    # Arched pergola roof over executive lounge deck
    b.box(-1.5, -2.9, 0.42, 8.4, 3.0, 0.28, wood, bevel=0.04)
    for px in (-5.2, -2.7, -0.2, 2.3):
        b.cyl(px, -4.1, 1.95, 0.14, 0.14, 2.9, white, verts=8)
    for i in range(6):
        b.box(-1.5, -1.8 - i * 0.48, 3.45, 8.6, 0.16, 0.14, wood)

    # Coastal control tower + rotating spinDish radar
    b.cyl(4.9, 2.0, 3.2, 1.05, 0.85, 5.8, white, verts=12)
    b.cyl(4.9, 2.0, 6.2, 1.25, 1.45, 1.15, glass, verts=12)
    b.cyl(4.9, 2.0, 6.95, 1.55, 0.95, 0.45, turq, verts=12)
    b.start_spin("spinDish", pivot=(4.9, 2.0, 7.5))
    b.box(4.9, 2.0, 7.5, 1.9, 0.24, 0.30, steel, bevel=0.04)
    b.cyl(4.9, 2.0, 7.35, 0.18, 0.18, 0.34, orange, verts=8)
    b.end_spin()

    # Windsock
    b.cyl(6.2, -2.8, 1.95, 0.08, 0.06, 3.5, steel, verts=8)
    for k in range(4):
        b.cyl(6.2 + 0.30 + k * 0.32, -2.8, 3.55 - k * 0.05, 0.22 - k * 0.03, 0.19 - k * 0.03, 0.32, orange if k % 2 == 0 else white, verts=10, rot=(0, math.pi * 0.5, 0))

    # Palms
    b.mini_palm(-6.2, -3.4, 0.28, 3.6, palm_t, leaf, tilt=(-0.18, -0.10))
    b.mini_palm(5.8, -0.8, 0.28, 3.2, palm_t, leaf, tilt=(0.18, -0.10))
    b.export(os.path.join(SPECIAL_OUT, "airport_sued.glb"))


def build_absteige_ost():
    b = Builder("absteige_ost")
    concrete = b.mat("concrete", "#aba599", 0.88)
    beige = b.mat("beige", "#cfc2a8", 0.84)
    brown = b.mat("brown", "#5c4a3c", 0.78)
    glass = b.mat("glass", "#273e4f", 0.18, metallic=0.22, coat=0.7)
    neon_pink = b.mat("neon_pink", "#ff4da6", 0.28, emission_hex="#ff4da6", emission_strength=2.6)
    neon_cyan = b.mat("neon_cyan", "#35e0ff", 0.28, emission_hex="#35e0ff", emission_strength=2.2)
    steel = b.mat("steel", "#687078", 0.32, metallic=0.78)

    # 1970s pebbledash concrete plinth
    b.box(0, 0, 1.4, 8.2, 6.4, 2.8, concrete, bevel=0.04)
    # Retro upper stories
    b.box(0, 0, 5.1, 8.4, 6.6, 4.6, beige, bevel=0.04)
    b.box(0, 0, 7.55, 8.65, 6.85, 0.38, brown, bevel=0.03)
    # Retro horizontal window bands
    for wz in (4.1, 6.1):
        b.box(0, -3.32, wz, 7.5, 0.14, 1.05, brown)
        b.box(0, -3.36, wz, 7.2, 0.08, 0.82, glass)
        for mx in (-2.4, 0.0, 2.4):
            b.box(mx, -3.38, wz, 0.14, 0.14, 0.96, concrete)
        # Side band
        b.box(4.22, 0, wz, 0.14, 5.2, 1.0, brown)
        b.box(4.26, 0, wz, 0.08, 4.9, 0.78, glass)

    # Slanted retro entrance canopy
    b.box(-1.2, -3.85, 2.65, 3.8, 1.85, 0.22, brown, rot=(-0.22, 0, 0), bevel=0.03)
    b.box(-1.2, -4.75, 2.44, 3.85, 0.12, 0.16, neon_cyan)
    b.door_3d(-1.2, -3.2, 0.0, 1.6, 2.15, "front", steel, glass, concrete, double=True, steps=1)
    # Glowing vertical neon blade sign on right corner
    b.box(4.55, -3.55, 5.25, 0.28, 0.88, 3.6, brown, bevel=0.03)
    b.box(4.55, -3.65, 5.25, 0.32, 0.62, 3.15, neon_pink, bevel=0.02)
    b.box(4.25, -3.45, 6.5, 0.6, 0.14, 0.14, steel)
    b.box(4.25, -3.45, 4.0, 0.6, 0.14, 0.14, steel)
    b.export(os.path.join(SPECIAL_OUT, "absteige_ost.glb"))


def build_airbnb_glockenbach():
    b = Builder("airbnb_glockenbach")
    cedar = b.mat("cedar", "#b5743f", 0.76)
    plaster = b.mat("plaster", "#ece8df", 0.80)
    steel = b.mat("steel", "#23282e", 0.30, metallic=0.75)
    glass = b.mat("glass", "#345b73", 0.12, metallic=0.25, coat=0.9)
    leaf = b.mat("leaf", "#3e8d44", 0.74)
    keypad = b.mat("keypad", "#2cf2e6", 0.25, emission_hex="#2cf2e6", emission_strength=2.2)
    stone = b.mat("stone", "#787a7e", 0.84)

    # Modern loft body
    b.box(0, 0, 3.8, 7.6, 6.0, 7.6, plaster, bevel=0.04)
    # Warm vertical cedar slat facade panel
    b.box(0, -3.02, 3.85, 7.55, 0.12, 7.5, cedar)
    for i in range(-11, 12):
        b.box(i * 0.32, -3.10, 3.85, 0.10, 0.12, 7.45, cedar)
    # Flat parapet roof with steel coping
    b.box(0, 0, 7.72, 7.85, 6.25, 0.28, steel, bevel=0.03)
    b.box(0, 0, 7.68, 7.2, 5.6, 0.22, stone)

    # Black steel-framed floor-to-ceiling windows + French balconies with greenery
    for wz in (2.3, 5.45):
        for wx in (-1.9, 1.9):
            if wz < 3.0 and wx < 0:
                continue
            b.window_3d(wx, -3.10, wz, 2.2, 2.4, "front", steel, glass)
            # French balcony railing
            b.box(wx, -3.32, wz - 0.55, 2.32, 0.08, 0.08, steel)
            for k in range(-3, 4):
                b.box(wx + k * 0.32, -3.32, wz - 0.90, 0.045, 0.045, 0.72, steel)
            b.bush(wx, -3.38, wz - 1.25, 0.35, leaf)

    # Entrance door + illuminated digital keypad lock
    b.door_3d(-1.9, -3.10, 0.0, 1.5, 2.4, "front", steel, cedar, stone, steps=1)
    b.box(-0.82, -3.18, 1.32, 0.22, 0.10, 0.34, steel, bevel=0.02)
    b.box(-0.82, -3.23, 1.36, 0.14, 0.04, 0.18, keypad)
    b.potted_plant(-3.1, -3.55, 0.0, stone, leaf, scale=1.15)
    b.export(os.path.join(SPECIAL_OUT, "airbnb_glockenbach.glb"))


def build_airbnb_sued():
    b = Builder("airbnb_sued")
    white = b.mat("white", "#f7f4ec", 0.80)
    azure = b.mat("azure", "#2b86d6", 0.72)
    terra = b.mat("terra", "#c85b35", 0.78)
    wood = b.mat("wood", "#9c6a3b", 0.78)
    deck = b.mat("deck", "#e8d6b8", 0.84)
    pool = b.mat("pool", "#22c7d9", 0.12, metallic=0.08, alpha=0.86, coat=0.9)
    glass = b.mat("glass", "#2a5670", 0.14, metallic=0.2, coat=0.8)
    leaf = b.mat("leaf", "#3e9445", 0.74)
    boug = b.mat("boug", "#e0388b", 0.70)

    # Cliffside terrace deck + plunge pool
    b.box(0, -1.0, 0.22, 11.4, 9.6, 0.44, deck, bevel=0.06)
    b.box(-2.4, -3.6, 0.46, 4.4, 3.0, 0.22, white, bevel=0.04)
    b.box(-2.4, -3.6, 0.50, 3.9, 2.5, 0.18, pool)

    # Whitewashed Quinta villa
    b.box(0.5, 1.0, 2.15, 7.6, 5.2, 3.5, white, bevel=0.06)
    b.hip_roof(0.5, 1.0, 3.9, 7.8, 5.4, 1.85, terra, overhang=0.45, ridge_ratio=0.48)
    b.chimney_3d(-1.8, 1.5, 4.8, 0.72, 0.72, 1.5, white, terra)

    # Wooden pergola over front porch
    for px in (-1.2, 1.6, 3.9):
        b.cyl(px, -3.1, 1.75, 0.13, 0.13, 2.7, white, verts=8)
    b.box(1.4, -2.35, 3.15, 5.8, 0.18, 0.18, wood)
    for k in range(6):
        b.box(-0.9 + k * 0.92, -2.35, 3.28, 0.12, 2.1, 0.12, wood)

    # Azure-blue 3D shutters & door
    b.door_3d(1.6, -1.6, 0.44, 1.35, 2.2, "front", white, azure, deck, double=True, steps=1)
    b.window_3d(-1.2, -1.6, 2.15, 1.15, 1.25, "front", white, glass, shutter_mat=azure, leaf_mat=leaf, flower_mat=boug, flower_box=True)
    b.window_3d(3.4, -1.6, 2.15, 1.05, 1.2, "front", white, glass, shutter_mat=azure)
    # Bougainvillea accents climbing pergola
    b.bush(-1.2, -3.1, 2.95, 0.55, leaf, boug)
    b.bush(3.9, -3.1, 2.85, 0.52, leaf, boug)
    b.bush(-5.0, -3.6, 0.44, 0.65, leaf, boug)
    b.export(os.path.join(SPECIAL_OUT, "airbnb_sued.glb"))


def build_spielplatz_westpark():
    b = Builder("spielplatz_westpark")
    wood = b.mat("wood", "#b88248", 0.78)
    wood_d = b.mat("wood_d", "#7c5028", 0.82)
    blue = b.mat("blue", "#2b8cf0", 0.28, coat=0.6)
    red = b.mat("red", "#e84a3c", 0.35, coat=0.45)
    sand = b.mat("sand", "#e8cf97", 0.88)
    grass = b.mat("grass", "#72b356", 0.86)
    metal = b.mat("metal", "#b6c0c7", 0.28, metallic=0.80)

    # Low park ground pad + picket fence back/sides
    b.box(0, 0, 0.08, 12.0, 9.6, 0.16, grass, bevel=0.04)
    for fx in range(-5, 6):
        b.box(fx * 1.1, 4.4, 0.48, 0.16, 0.08, 0.82, wood)
    b.box(0, 4.4, 0.62, 11.4, 0.10, 0.08, wood_d)
    b.box(0, 4.4, 0.32, 11.4, 0.10, 0.08, wood_d)

    # Climbing tower (left)
    tx, ty = -3.0, 0.8
    for sx in (-1.0, 1.0):
        for sy in (-1.0, 1.0):
            b.box(tx + sx, ty + sy, 1.75, 0.22, 0.22, 3.3, wood_d, bevel=0.02)
    b.box(tx, ty, 1.85, 2.3, 2.3, 0.18, wood, bevel=0.03)
    b.box(tx, ty - 1.05, 2.45, 2.1, 0.12, 0.12, wood_d)
    b.gable_roof(tx, ty, 3.25, 2.3, 2.3, 1.15, red, overhang=0.30, along_x=True)

    # Curved blue 3D slide chute
    spts = [(tx + 1.05, ty - 0.1, 1.85), (tx + 2.0, ty - 0.6, 1.55), (tx + 2.8, ty - 1.4, 0.72), (tx + 3.4, ty - 2.0, 0.28)]
    b.tube(spts, 0.42, blue, segs=10, cap=True)
    # Ladder on tower back
    for r in range(5):
        b.cyl(tx - 1.05, ty, 0.45 + r * 0.34, 0.06, 0.06, 1.1, metal, verts=6, rot=(math.pi * 0.5, 0, 0))

    # A-frame double swings (right)
    sx0, sy0 = 2.6, 1.2
    b.cyl(sx0, sy0, 2.65, 0.11, 0.11, 4.4, wood_d, verts=8, rot=(0, math.pi * 0.5, 0))
    for ex in (-2.0, 2.0):
        for fy in (-1.1, 1.1):
            b.tube([(sx0 + ex, sy0, 2.65), (sx0 + ex, sy0 + fy, 0.15)], 0.10, wood_d, segs=7)
    for sw_x in (sx0 - 0.85, sx0 + 0.85):
        b.cyl(sw_x - 0.28, sy0, 1.65, 0.025, 0.025, 1.9, metal, verts=6)
        b.cyl(sw_x + 0.28, sy0, 1.65, 0.025, 0.025, 1.9, metal, verts=6)
        b.box(sw_x, sy0, 0.70, 0.72, 0.36, 0.08, red, bevel=0.02)

    # Seesaw (front center)
    b.cyl(0.6, -2.5, 0.35, 0.14, 0.14, 0.55, metal, verts=8, rot=(math.pi * 0.5, 0, 0))
    b.box(0.6, -2.5, 0.62, 3.6, 0.36, 0.12, wood, rot=(0, 0.22, 0), bevel=0.02)
    b.box(-0.9, -2.5, 1.08, 0.12, 0.32, 0.24, red)
    b.box(2.1, -2.5, 0.42, 0.12, 0.32, 0.24, blue)

    # Timber-rimmed sandbox (front left)
    b.box(-3.6, -2.6, 0.26, 2.6, 2.4, 0.32, sand, bevel=0.04)
    for ox, oy, sw, sd in ((0, -1.25, 2.8, 0.24), (0, 1.25, 2.8, 0.24), (-1.25, 0, 0.24, 2.5), (1.25, 0, 0.24, 2.5)):
        b.box(-3.6 + ox, -2.6 + oy, 0.32, sw, sd, 0.34, wood, bevel=0.03)

    # Park bench (front right)
    b.box(4.2, -2.6, 0.48, 1.8, 0.56, 0.10, wood, bevel=0.02)
    b.box(4.2, -2.32, 0.85, 1.8, 0.10, 0.48, wood, rot=(-0.18, 0, 0), bevel=0.02)
    for lx in (3.5, 4.9):
        b.box(lx, -2.6, 0.30, 0.10, 0.50, 0.44, metal)
    b.export(os.path.join(SPECIAL_OUT, "spielplatz_westpark.glb"))


def build_spielplatz_bogenhausen():
    b = Builder("spielplatz_bogenhausen")
    stone = b.mat("stone", "#ddd6c7", 0.82)
    blue = b.mat("blue", "#2c5f9e", 0.55)
    red = b.mat("red", "#d93d3d", 0.26, coat=0.6)
    gold = b.mat("gold", "#f2c144", 0.28, metallic=0.7)
    sand = b.mat("sand", "#e8d29e", 0.88)
    wood = b.mat("wood", "#9e7045", 0.78)
    hedge = b.mat("hedge", "#3e8644", 0.82)
    metal = b.mat("metal", "#c2cbd1", 0.28, metallic=0.80)
    grass = b.mat("grass", "#6eb055", 0.86)

    b.box(0, 0, 0.08, 12.4, 9.8, 0.16, grass, bevel=0.04)
    # Castle twin turret climber
    for tx in (-4.0, -1.0):
        b.cyl(tx, 1.0, 1.7, 1.05, 1.05, 3.2, stone, verts=10)
        b.cone(tx, 1.0, 4.1, 1.32, 1.65, blue, verts=12)
        b.sphere(tx, 1.0, 4.95, 0.16, 0.16, 0.16, gold, u=8, v=6)
    # Connecting bridge
    b.box(-2.5, 1.0, 1.9, 2.2, 1.1, 0.22, wood, bevel=0.03)
    for ry in (0.48, 1.52):
        b.box(-2.5, ry, 2.45, 2.2, 0.12, 0.72, stone)
    # Red spiral-like slide chute
    spts = [(-1.0, 0.0, 2.1), (-0.1, -0.8, 1.6), (0.2, -1.8, 1.0), (-0.5, -2.5, 0.42), (-1.2, -2.8, 0.24)]
    b.tube(spts, 0.38, red, segs=10, cap=True)
    # Modern double swing
    sx0, sy0 = 3.0, 1.2
    b.cyl(sx0, sy0, 2.7, 0.11, 0.11, 4.4, metal, verts=8, rot=(0, math.pi * 0.5, 0))
    for ex in (-2.0, 2.0):
        for fy in (-1.05, 1.05):
            b.tube([(sx0 + ex, sy0, 2.7), (sx0 + ex, sy0 + fy, 0.16)], 0.09, metal, segs=7)
    for sw_x in (sx0 - 0.8, sx0 + 0.8):
        b.cyl(sw_x, sy0, 1.7, 0.03, 0.03, 1.9, metal, verts=6)
        b.box(sw_x, sy0, 0.72, 0.72, 0.36, 0.09, blue, bevel=0.02)

    # Sandbox + hedges + benches
    b.box(-3.6, -2.6, 0.25, 2.5, 2.2, 0.32, sand, bevel=0.04)
    for ox, oy, sw, sd in ((0, -1.15, 2.7, 0.24), (0, 1.15, 2.7, 0.24), (-1.2, 0, 0.24, 2.3), (1.2, 0, 0.24, 2.3)):
        b.box(-3.6 + ox, -2.6 + oy, 0.30, sw, sd, 0.34, stone, bevel=0.02)
    b.box(0.0, 4.2, 0.65, 10.6, 0.9, 1.1, hedge, bevel=0.22)
    for bx in (2.2, 4.4):
        b.box(bx, -2.8, 0.46, 1.6, 0.52, 0.10, wood, bevel=0.02)
        b.box(bx, -2.55, 0.80, 1.6, 0.08, 0.42, wood, rot=(-0.18, 0, 0))
    b.export(os.path.join(SPECIAL_OUT, "spielplatz_bogenhausen.glb"))


def build_spielplatz_sued():
    b = Builder("spielplatz_sued")
    sand = b.mat("sand", "#efd492", 0.88)
    wood = b.mat("wood", "#8f592c", 0.82)
    wood_lt = b.mat("wood_lt", "#c79156", 0.78)
    sail_w = b.mat("sail_w", "#f7f3ea", 0.82)
    sail_r = b.mat("sail_r", "#e63946", 0.80)
    yellow = b.mat("yellow", "#ffd12e", 0.26, coat=0.6)
    rope = b.mat("rope", "#c7a96f", 0.88)
    leaf = b.mat("leaf", "#3aa34b", 0.74)

    b.box(0, 0, 0.10, 12.6, 9.6, 0.20, sand, bevel=0.08)
    # Pirate ship timber hull climber
    hull_pts = [(-3.8, -0.9), (1.4, -1.2), (3.4, 0.0), (1.4, 1.2), (-3.8, 0.9)]
    b.prism(hull_pts, 0.20, 1.55, wood, cx=-0.8, cy=0.5, cz=0.0)
    b.box(-3.6, 0.5, 1.85, 2.2, 2.0, 0.8, wood_lt, bevel=0.04)
    # Mast + striped sail
    b.cyl(-0.6, 0.5, 3.3, 0.16, 0.11, 4.6, wood, verts=9)
    for k in range(5):
        b.box(-0.4, 0.5, 2.35 + k * 0.52, 0.14, 2.8, 0.50, sail_r if k % 2 == 0 else sail_w, bevel=0.03)
    # Crow's nest
    b.cyl(-0.6, 0.5, 5.15, 0.55, 0.65, 0.45, wood_lt, verts=10)
    # Yellow slide chute
    spts = [(0.6, -0.6, 1.55), (1.2, -1.6, 1.15), (1.7, -2.6, 0.52), (2.0, -3.2, 0.26)]
    b.tube(spts, 0.40, yellow, segs=10, cap=True)
    # Rope swing frame (right)
    b.cyl(4.0, 0.8, 2.5, 0.10, 0.10, 3.2, wood, verts=8, rot=(0, math.pi * 0.5, 0))
    for ex in (2.6, 5.4):
        for fy in (-0.9, 0.9):
            b.tube([(ex, 0.8, 2.5), (ex, 0.8 + fy, 0.2)], 0.09, wood, segs=7)
    b.cyl(4.0, 0.8, 1.45, 0.045, 0.045, 1.9, rope, verts=6)
    b.torus(4.0, 0.8, 0.68, 0.34, 0.10, wood, major_seg=12, minor_seg=6, rot=(math.pi * 0.5, 0, 0))
    # Palm tree
    b.mini_palm(-4.8, -2.8, 0.20, 4.0, wood, leaf, tilt=(0.18, -0.10))
    b.export(os.path.join(SPECIAL_OUT, "spielplatz_sued.glb"))


def build_strand_waffen():
    b = Builder("strand_waffen")
    sand = b.mat("sand", "#e8d2a0", 0.88)
    drift = b.mat("drift", "#9f8769", 0.86)
    metal = b.mat("metal", "#7d8b96", 0.35, metallic=0.72)
    red = b.mat("red", "#d93b3b", 0.62)
    white = b.mat("white", "#f4f2eb", 0.78)
    crate = b.mat("crate", "#6d6f45", 0.84)
    surf_b = b.mat("surf_b", "#20b2d6", 0.22, coat=0.8)
    surf_y = b.mat("surf_y", "#ffd02e", 0.22, coat=0.8)
    surf_p = b.mat("surf_p", "#ff4f87", 0.22, coat=0.8)
    leaf = b.mat("leaf", "#3ba34b", 0.74)
    palm_t = b.mat("palm_t", "#8b623d", 0.86)

    b.box(0, 0, 0.14, 9.8, 7.6, 0.28, sand, bevel=0.06)
    # Driftwood/corrugated metal shack
    b.box(-0.6, 0.6, 1.85, 5.4, 4.2, 3.1, drift, bevel=0.05)
    b.gable_wall_fill(-0.6, 0.6, 3.4, 5.4, 4.2, 1.45, drift, along_x=False)
    b.gable_roof(-0.6, 0.6, 3.4, 5.6, 4.4, 1.55, metal, overhang=0.45, along_x=False)
    # Corrugated red front awning
    b.box(-0.6, -2.15, 2.55, 5.0, 1.65, 0.14, red, rot=(0.24, 0, 0), bevel=0.02)
    for k in range(-6, 7):
        b.box(-0.6 + k * 0.36, -2.15, 2.62, 0.08, 1.62, 0.08, red, rot=(0.24, 0, 0))
    # Target bullseye crest on gable
    b.cyl(-0.6, -1.56, 3.95, 0.68, 0.68, 0.14, red, verts=16, rot=(math.pi * 0.5, 0, 0))
    b.cyl(-0.6, -1.62, 3.95, 0.45, 0.45, 0.12, white, verts=16, rot=(math.pi * 0.5, 0, 0))
    b.cyl(-0.6, -1.68, 3.95, 0.22, 0.22, 0.12, red, verts=14, rot=(math.pi * 0.5, 0, 0))
    # Service window & door
    b.door_3d(-1.7, -1.5, 0.28, 1.15, 2.0, "front", metal, drift, sand, steps=1)
    b.window_3d(0.65, -1.5, 1.75, 1.8, 1.05, "front", metal, white)
    # Ammo crates
    for cx, cy, cz in ((2.8, -1.6, 0.58), (3.4, -1.1, 0.52), (3.0, -1.3, 1.08)):
        b.box(cx, cy, cz, 0.85, 0.55, 0.55, crate, bevel=0.03)
    # 3 colorful leaning surfboards
    for i, sm in enumerate((surf_b, surf_y, surf_p)):
        b.sphere(-3.65 + i * 0.48, -0.9 + i * 0.12, 1.25, 0.26, 0.06, 1.15, sm, u=10, v=8, rot=(0.22, 0.12, 0))
    b.mini_palm(3.8, 2.0, 0.28, 4.2, palm_t, leaf, tilt=(0.20, -0.08))
    b.export(os.path.join(SPECIAL_OUT, "strand_waffen.glb"))


def build_lotus_bistro():
    b = Builder("lotus_bistro")
    stone = b.mat("stone", "#a8a39a", 0.86)
    wood = b.mat("wood", "#6f4425", 0.78)
    cream = b.mat("cream", "#f2ead8", 0.80)
    emerald = b.mat("emerald", "#1f7a64", 0.68)
    terra = b.mat("terra", "#c95836", 0.74)
    lantern = b.mat("lantern", "#ff3b30", 0.30, emission_hex="#ff453a", emission_strength=2.4)
    gold = b.mat("gold", "#f0be3d", 0.25, metallic=0.82)
    bamboo = b.mat("bamboo", "#5ca34b", 0.74)
    matcha = b.mat("matcha", "#78bf56", 0.70)
    glass = b.mat("glass", "#2f5460", 0.14, metallic=0.2, coat=0.8)

    # Stone terrace plinth
    b.box(0, 0, 0.22, 9.2, 7.2, 0.44, stone, bevel=0.06)
    # Timber pavilion walls & corner posts
    b.box(0, 0.4, 2.05, 6.8, 4.8, 3.2, cream, bevel=0.04)
    for px in (-3.3, 3.3):
        for py in (-2.0, 2.8):
            b.cyl(px, py, 2.05, 0.18, 0.18, 3.3, wood, verts=8)
    # Curved pagoda eave roof (lower emerald tier + upper terracotta tier)
    b.hip_roof(0, 0.4, 3.55, 7.8, 5.8, 1.35, emerald, overhang=0.95, ridge_ratio=0.5, ridge_mat=gold)
    b.box(0, 0.4, 4.65, 4.2, 2.8, 0.65, wood, bevel=0.04)
    b.hip_roof(0, 0.4, 4.95, 4.6, 3.2, 1.25, terra, overhang=0.65, ridge_ratio=0.45, ridge_mat=gold)
    # Corner upturned pagoda tips
    for sx in (-1, 1):
        for sy in (-1, 1):
            b.cone(sx * 4.7, 0.4 + sy * 3.7, 3.85, 0.26, 0.65, gold, verts=8, rot=(sy * -0.45, sx * 0.45, 0))
    # Glowing red 3D hanging lanterns
    for lx in (-3.2, -1.6, 1.6, 3.2):
        b.cyl(lx, -2.95, 3.35, 0.03, 0.03, 0.45, gold, verts=6)
        b.sphere(lx, -2.95, 2.95, 0.24, 0.24, 0.30, lantern, u=10, v=7)
        b.cyl(lx, -2.95, 3.22, 0.10, 0.10, 0.08, gold, verts=8)
        b.cyl(lx, -2.95, 2.68, 0.10, 0.10, 0.08, gold, verts=8)
    # Door, window & wooden matcha counter
    b.door_3d(0.0, -2.0, 0.44, 1.4, 2.15, "front", wood, glass, stone, double=True, steps=1)
    b.box(-2.0, -2.6, 0.92, 2.2, 0.68, 0.96, wood, bevel=0.03)
    b.cyl(-2.0, -2.6, 1.52, 0.16, 0.14, 0.22, matcha, verts=10)
    # Bamboo planter boxes
    for bx in (-3.6, 3.6):
        b.box(bx, -2.6, 0.68, 1.15, 0.62, 0.55, wood, bevel=0.02)
        for k in (-0.28, 0.0, 0.28):
            b.cyl(bx + k, -2.6, 1.65, 0.06, 0.05, 1.65 + abs(k), bamboo, verts=7)
    b.export(os.path.join(SPECIAL_OUT, "lotus_bistro.glb"))


def build_atelier_rahmen():
    b = Builder("atelier_rahmen")
    cream = b.mat("cream", "#f4efe4", 0.80)
    slate = b.mat("slate", "#3d4652", 0.76)
    wood = b.mat("wood", "#966538", 0.78)
    steel = b.mat("steel", "#2b3036", 0.30, metallic=0.75)
    glass = b.mat("glass", "#7ec4e0", 0.12, metallic=0.18, alpha=0.72, coat=0.9)
    art1 = b.mat("art1", "#ff3b6b", 0.62)
    art2 = b.mat("art2", "#ffd230", 0.62)
    art3 = b.mat("art3", "#2ec4b6", 0.62)
    lavender = b.mat("lavender", "#8a68c9", 0.76)
    leaf = b.mat("leaf", "#4c8f52", 0.78)
    pot = b.mat("pot", "#c76c45", 0.84)

    b.box(0, 0, 2.25, 8.2, 6.2, 4.5, cream, bevel=0.05)
    b.gable_wall_fill(0, 0, 4.5, 8.2, 6.2, 2.4, cream, along_x=True)
    # Pitched roof with huge north-light glass skylight
    b.gable_roof(0, 0, 4.5, 8.2, 6.2, 2.45, slate, overhang=0.42, along_x=True)
    b.box(0, -1.65, 5.88, 6.0, 2.6, 0.24, glass, rot=(0.66, 0, 0))
    for mx in (-3.0, -1.0, 1.0, 3.0):
        b.box(mx, -1.65, 5.95, 0.14, 2.7, 0.26, steel, rot=(0.66, 0, 0))
    # Wide display window framing colorful 3D pop-art canvases
    b.window_3d(1.1, -3.10, 1.9, 4.2, 2.6, "front", steel, glass, mullions=False)
    for cx, am in ((-0.2, art1), (1.1, art2), (2.4, art3)):
        b.box(cx, -2.92, 1.9, 0.92, 0.10, 1.25, am, bevel=0.02)
    b.door_3d(-2.5, -3.10, 0.0, 1.3, 2.3, "front", steel, wood, slate, steps=1)
    # Outdoor wooden easel
    ex, ey = 3.2, -4.15
    b.tube([(ex - 0.35, ey, 0.0), (ex, ey + 0.18, 1.75)], 0.045, wood, segs=6)
    b.tube([(ex + 0.35, ey, 0.0), (ex, ey + 0.18, 1.75)], 0.045, wood, segs=6)
    b.tube([(ex, ey + 0.55, 0.0), (ex, ey + 0.18, 1.75)], 0.045, wood, segs=6)
    b.box(ex, ey + 0.08, 1.25, 0.85, 0.08, 1.05, art1, rot=(0.14, 0, 0), bevel=0.02)
    b.potted_plant(-3.6, -3.6, 0.0, pot, leaf, lavender, scale=1.1)
    b.potted_plant(-1.4, -3.6, 0.0, pot, leaf, lavender, scale=0.95)
    b.export(os.path.join(SPECIAL_OUT, "atelier_rahmen.glb"))


def build_casa_nata():
    b = Builder("casa_nata")
    azulejo = b.mat("azulejo", "#2f6fb8", 0.42, coat=0.5)
    white = b.mat("white", "#f6f5f0", 0.78)
    yellow = b.mat("yellow", "#f5c736", 0.76)
    brick = b.mat("brick", "#b85038", 0.86)
    terra = b.mat("terra", "#c95b36", 0.78)
    glass = b.mat("glass", "#fff0c4", 0.16, emission_hex="#ffd98a", emission_strength=0.9, coat=0.8)
    wood = b.mat("wood", "#7a4a27", 0.78)
    pastry = b.mat("pastry", "#d98d34", 0.72)
    iron = b.mat("iron", "#2e353b", 0.32, metallic=0.8)

    # Blue-white azulejo tile plinth
    b.box(0, 0, 1.0, 7.8, 6.2, 2.0, azulejo, bevel=0.04)
    for k in range(-3, 4):
        b.box(k * 1.05, -3.11, 1.0, 0.52, 0.06, 1.65, white)
    # Upper whitewashed wall + terracotta roof
    b.box(0, 0, 3.65, 7.85, 6.25, 3.3, white, bevel=0.05)
    b.hip_roof(0, 0, 5.3, 8.0, 6.4, 2.1, terra, overhang=0.45, ridge_ratio=0.45)
    b.chimney_3d(2.3, 1.2, 6.3, 0.92, 0.92, 2.1, brick, white)

    # Sunny yellow-white striped awning
    for k in range(-4, 5):
        b.box(k * 0.74, -3.65, 2.75, 0.72, 1.55, 0.12, yellow if k % 2 == 0 else white, rot=(0.34, 0, 0), bevel=0.02)
    # Warm lit pastry vitrine + door
    b.window_3d(1.4, -3.10, 1.45, 2.6, 1.45, "front", wood, glass)
    for px in (0.65, 1.4, 2.15):
        b.cyl(px, -3.02, 1.02, 0.16, 0.13, 0.16, pastry, verts=9)
    b.door_3d(-1.85, -3.10, 0.0, 1.3, 2.25, "front", white, azulejo, white, steps=1)
    # Upper windows with shutters
    for wx in (-1.85, 1.85):
        b.window_3d(wx, -3.12, 3.85, 1.15, 1.3, "front", white, glass, shutter_mat=azulejo)
    # Bistro table & chairs out front
    b.cyl(1.8, -4.45, 0.42, 0.06, 0.06, 0.78, iron, verts=8)
    b.cyl(1.8, -4.45, 0.84, 0.48, 0.48, 0.06, white, verts=12)
    for cx in (1.05, 2.55):
        b.cyl(cx, -4.45, 0.45, 0.24, 0.24, 0.06, wood, verts=10)
        b.cyl(cx, -4.45, 0.22, 0.05, 0.05, 0.44, iron, verts=6)
        b.box(cx + (0.20 if cx > 1.8 else -0.20), -4.45, 0.74, 0.06, 0.42, 0.52, iron)
    b.export(os.path.join(SPECIAL_OUT, "casa_nata.glb"))


def build_helmut_huette():
    b = Builder("helmut_huette")
    log = b.mat("log", "#8c572b", 0.84)
    log_d = b.mat("log_d", "#5c3618", 0.85)
    stone = b.mat("stone", "#7e7c78", 0.88)
    roof_m = b.mat("roof", "#454c54", 0.78)
    amber = b.mat("amber", "#ffba52", 0.14, emission_hex="#ffaa38", emission_strength=1.8, coat=0.8)
    brass = b.mat("brass", "#e0b341", 0.24, metallic=0.88)
    heart_r = b.mat("heart_r", "#e62e4d", 0.30, emission_hex="#ff3355", emission_strength=0.9)
    cream = b.mat("cream", "#f5edd8", 0.78)

    # Raised veranda deck
    b.box(0, 0.4, 0.32, 9.6, 8.2, 0.64, log_d, bevel=0.05)
    # Nordic timber log lodge walls
    b.box(0, 1.0, 2.6, 7.6, 5.8, 3.9, log, bevel=0.05)
    # Corner log stack ends
    for sx in (-1, 1):
        for sy in (-1, 1):
            for kz in range(6):
                b.cyl(sx * 3.85, 1.0 + sy * 2.95, 1.05 + kz * 0.58, 0.22, 0.22, 0.9, log_d, verts=8, rot=(0, math.pi * 0.5, 0))
    # Steep Nordic gable roof + glowing panoramic gable glass
    b.gable_wall_fill(0, 1.0, 4.55, 7.6, 5.8, 3.4, log, along_x=False)
    b.gable_roof(0, 1.0, 4.55, 7.8, 6.0, 3.5, roof_m, overhang=0.95, thick=0.20, along_x=False, ridge_mat=log_d)
    # Huge glowing amber panoramic gable window
    b.box(0, -1.94, 4.45, 4.4, 0.18, 3.4, amber, bevel=0.03)
    b.box(0, -2.02, 4.45, 0.14, 0.16, 3.45, log_d)
    b.box(0, -2.02, 4.25, 4.45, 0.16, 0.14, log_d)
    b.box(0, -2.02, 6.22, 2.2, 0.18, 1.45, amber)

    # Rugged fieldstone chimney
    b.box(4.0, 1.6, 3.8, 1.5, 1.5, 7.6, stone, bevel=0.10)
    b.box(4.0, 1.6, 7.75, 1.75, 1.75, 0.35, stone, bevel=0.06)
    # Wrap-around veranda railing + brass telescope + lanterns
    b.box(0, -3.55, 1.25, 9.4, 0.14, 0.12, log_d)
    for rx in range(-4, 5):
        b.box(rx * 1.1, -3.55, 0.92, 0.12, 0.12, 0.65, log)
    b.door_3d(0, -1.90, 0.64, 1.4, 2.1, "front", log_d, log, stone, steps=0)
    # Brass telescope on tripod
    b.cyl(-3.1, -2.9, 1.55, 0.08, 0.14, 1.05, brass, verts=10, rot=(0.95, 0, -0.3))
    b.cyl(-3.1, -2.9, 1.02, 0.05, 0.05, 0.85, log_d, verts=6)
    # Warm veranda lanterns
    for lx in (-2.2, 2.2):
        b.sphere(lx, -2.05, 2.75, 0.18, 0.18, 0.24, amber, u=8, v=6)

    # GRAND WOODEN '80 ♥' ENDBOSS HONOR ARCH out front!
    b.honor_arch_80(0.0, -5.8, 0.0, 4.8, 3.9, log_d, cream, cream, emblem="heart", emblem_mat=heart_r)
    b.export(os.path.join(SPECIAL_OUT, "helmut_huette.glb"))


def build_werner_hof():
    b = Builder("werner_hof")
    plaster = b.mat("plaster", "#f2ede2", 0.82)
    timber = b.mat("timber", "#704a2a", 0.82)
    roof_m = b.mat("roof", "#8f3f2f", 0.78)
    steel = b.mat("steel", "#c4cfd6", 0.28, metallic=0.80)
    dish_w = b.mat("dish_w", "#f5f7fa", 0.34, coat=0.6)
    blue = b.mat("blue", "#1e6ec7", 0.50, coat=0.45)
    bulb = b.mat("bulb", "#ffe047", 0.25, emission_hex="#ffe047", emission_strength=2.2)
    glass = b.mat("glass", "#274357", 0.15, metallic=0.2, coat=0.8)
    crate = b.mat("crate", "#b58b55", 0.82)
    stone = b.mat("stone", "#8f8b84", 0.86)
    cream = b.mat("cream", "#f7f3e8", 0.78)

    # Bavarian timber courtyard estate
    b.box(0, 0.8, 1.8, 8.8, 5.8, 3.6, plaster, bevel=0.05)
    b.timber_band(0, 0.8, 0.1, 3.6, 8.8, 5.8, timber)
    b.gable_wall_fill(0, 0.8, 3.6, 8.8, 5.8, 2.3, plaster, along_x=True)
    b.gable_roof(0, 0.8, 3.6, 8.9, 5.9, 2.4, roof_m, overhang=0.65, along_x=True)
    b.door_3d(0.0, -2.1, 0.0, 1.5, 2.2, "front", timber, blue, stone, double=True, steps=2)
    for wx in (-2.7, 2.7):
        b.window_3d(wx, -2.1, 2.0, 1.15, 1.25, "front", timber, glass, shutter_mat=blue)

    # Tall antenna mast on roof
    b.cyl(-3.1, 1.2, 6.9, 0.12, 0.06, 3.8, steel, verts=8)
    for cz in (7.4, 8.1, 8.7):
        b.box(-3.1, 1.2, cz, 1.4 - (cz - 7.4) * 0.4, 0.06, 0.06, steel)

    # Rotating white parabolic satellite dish named spinDish!
    px, py, pz = 2.8, 1.2, 6.2
    b.cyl(px, py, pz - 0.65, 0.16, 0.14, 1.3, steel, verts=10)
    b.start_spin("spinDish", pivot=(px, py, pz))
    # Tilted parabolic dish built via lathe rotated upward/forward
    b.lathe(
        [(0.05, 0.0), (0.45, 0.08), (0.95, 0.28), (1.35, 0.62), (1.30, 0.68), (0.42, 0.18), (0.05, 0.12)],
        dish_w,
        verts=18,
        cx=px,
        cy=py,
        cz=pz + 0.1,
        rot=(0.78, 0, 0),
    )
    b.cyl(px, py - 0.52, pz + 0.56, 0.04, 0.04, 0.95, steel, verts=6, rot=(0.78, 0, 0))
    b.sphere(px, py - 0.85, pz + 0.88, 0.12, 0.12, 0.12, blue, u=8, v=6)
    b.end_spin()

    # Stacked expedition/flat-pack crates
    for cx, cy, cz, sx, sy, sz in (
        (3.8, -2.8, 0.45, 1.3, 0.9, 0.9),
        (4.1, -2.8, 1.15, 1.0, 0.7, 0.5),
        (-3.6, -2.7, 0.35, 1.4, 0.95, 0.7),
    ):
        b.box(cx, cy, cz, sx, sy, sz, crate, bevel=0.03)

    # GRAND WOODEN/BLUE '80' ENDBOSS HONOR ARCH with lightbulb emblem!
    b.honor_arch_80(0.0, -5.6, 0.0, 4.8, 3.9, timber, blue, cream, emblem="bulb", emblem_mat=bulb)
    b.export(os.path.join(SPECIAL_OUT, "werner_hof.glb"))


# ==============================================================================
# B) 10 PANORAMIC LANDMARKS
# ==============================================================================

def build_frauenkirche():
    b = Builder("frauenkirche")
    brick = b.mat("brick", "#a94d38", 0.86)
    brick_d = b.mat("brick_d", "#873928", 0.86)
    roof = b.mat("roof", "#bd5436", 0.80)
    copper = b.mat("copper", "#4a9e82", 0.44, metallic=0.42)
    gold = b.mat("gold", "#f0c146", 0.24, metallic=0.88)
    cream = b.mat("cream", "#e5dac4", 0.82)
    glass = b.mat("glass", "#274154", 0.16, metallic=0.2, coat=0.7)

    # Gothic nave
    b.box(0, 1.8, 4.6, 6.2, 11.4, 9.2, brick, bevel=0.08)
    b.gable_roof(0, 1.8, 9.2, 6.4, 11.6, 4.2, roof, overhang=0.35, along_x=False, ridge_mat=copper)
    # Side buttresses & lancet windows
    for sy in (-2.0, 0.5, 3.0, 5.5):
        for sx in (-3.2, 3.2):
            b.box(sx, sy, 4.2, 0.55, 0.55, 8.4, brick_d, bevel=0.03)
    # Twin tall iconic Munich towers topped by copper onion domes
    onion_prof = [
        (1.65, 0.0), (1.95, 0.55), (2.05, 1.15), (1.72, 1.95),
        (1.05, 2.75), (0.45, 3.45), (0.12, 4.15),
    ]
    for sx in (-2.15, 2.15):
        b.box(sx, -3.9, 7.6, 3.1, 3.1, 15.2, brick, bevel=0.06)
        # String courses & belfry arches
        for hz in (5.0, 9.5, 13.0, 15.1):
            b.box(sx, -3.9, hz, 3.35, 3.35, 0.28, cream, bevel=0.02)
        b.window_3d(sx, -5.45, 13.8, 0.95, 1.8, "front", cream, glass, arched=True, mullions=False)
        b.window_3d(sx, -5.45, 10.6, 0.95, 1.6, "front", cream, glass, arched=True, mullions=False)
        # Iconic green copper onion dome
        b.lathe(onion_prof, copper, verts=16, cx=sx, cy=-3.9, cz=15.2)
        b.sphere(sx, -3.9, 19.45, 0.24, 0.24, 0.24, gold, u=8, v=6)
        b.cyl(sx, -3.9, 19.8, 0.05, 0.04, 0.85, gold, verts=6)
    b.door_3d(0, -3.9, 0.0, 1.9, 3.2, "front", cream, brick_d, cream, arched=True, double=True, steps=2)
    b.export(os.path.join(LANDMARK_OUT, "frauenkirche.glb"), target_height=20.0)


def build_olympiaturm():
    b = Builder("olympiaturm")
    conc = b.mat("conc", "#dce2e6", 0.78)
    stone_base = b.mat("stone_base", "#b8c2ca", 0.84)
    stone_pave = b.mat("stone_pave", "#cfd7dd", 0.80)
    stone_trim = b.mat("stone_trim", "#e7edf0", 0.72)
    cyan = b.mat("cyan", "#2cc4d9", 0.24, metallic=0.2, coat=0.75)
    tent = b.mat("tent", "#9beaf5", 0.16, metallic=0.06, alpha=0.68, coat=0.85, double_sided=True)
    tent_trim = b.mat("tent_trim", "#eef7fa", 0.30, metallic=0.36)
    red = b.mat("red", "#e63946", 0.45)
    white = b.mat("white", "#f8f9fa", 0.50)
    glass = b.mat("glass", "#1e4b66", 0.14, metallic=0.35, coat=0.9)
    steel = b.mat("steel", "#73828e", 0.28, metallic=0.84)
    cable = b.mat("cable", "#47535e", 0.26, metallic=0.88)

    # 1. Solid architectural terraced circular/polygonal stone-concrete base podium & foundation skirt
    # Extends down to z = -0.25 so it never floats on uneven terrain and completely seals ground under canopies
    b.cyl(0, 0, -0.045, 5.50, 5.42, 0.41, stone_base, verts=20, smooth=False)   # z = -0.25 .. 0.16
    b.cyl(0, 0, 0.25, 5.32, 5.24, 0.18, stone_trim, verts=20, smooth=False)     # z =  0.16 .. 0.34
    b.cyl(0, 0, 0.41, 5.08, 5.02, 0.14, stone_pave, verts=20, smooth=False)     # z =  0.34 .. 0.48
    b.torus(0, 0, 0.47, 5.01, 0.075, stone_trim, major_seg=20, minor_seg=6)
    b.torus(0, 0, 0.485, 3.66, 0.045, stone_trim, major_seg=20, minor_seg=6)

    # Flush stepped entrance stairs on front (-Y) and promenade (+Y) sides of podium
    for sgn in (-1, 1):
        b.box(0, sgn * 5.20, 0.14, 2.20, 0.46, 0.24, stone_trim, bevel=0.02)
        b.box(0, sgn * 5.02, 0.31, 2.00, 0.42, 0.24, stone_pave, bevel=0.02)

    # Central architectural tower collar & glazed lobby vestibule ring on podium (z = 0.48 .. 1.38)
    b.cyl(0, 0, 0.66, 2.18, 1.98, 0.36, stone_trim, verts=20, smooth=False)
    b.cyl(0, 0, 1.08, 1.82, 1.56, 0.48, conc, verts=20)
    b.cyl(0, 0, 0.96, 1.88, 1.84, 0.24, glass, verts=20)
    b.torus(0, 0, 1.10, 1.83, 0.055, cyan, major_seg=20, minor_seg=6)

    # 2. Iconic tapered concrete tower shaft, multi-deck observation saucer pod & red-white spire
    b.cyl(0, 0, 9.0, 1.35, 0.68, 18.0, conc, verts=20)
    saucer = [(0.65, 0.0), (2.2, 0.65), (3.1, 1.25), (3.1, 1.95), (2.5, 2.55), (1.7, 3.0), (0.65, 3.3)]
    b.lathe(saucer, white, verts=22, cx=0, cy=0, cz=14.6)
    b.cyl(0, 0, 16.25, 3.16, 3.16, 0.58, glass, verts=22)
    b.torus(0, 0, 15.85, 3.12, 0.14, cyan, major_seg=22, minor_seg=7)
    b.torus(0, 0, 16.65, 2.95, 0.12, cyan, major_seg=22, minor_seg=7)
    for k in range(5):
        b.cyl(0, 0, 18.35 + k * 1.15, 0.26 - k * 0.04, 0.22 - k * 0.04, 1.15, red if k % 2 == 0 else white, verts=12)

    # 3. Frei-Otto-inspired 5-mast tensile Olympia-Zeltdach above podium (z >= 0.48, cz ~ 2.9..3.4)
    n_bays = 5
    base_phase = 0.32
    mast_heights = [6.05, 5.35, 5.85, 5.25, 5.65]
    peak_heights = [4.95, 4.42, 4.78, 4.30, 4.62]
    mast_tops = []
    peak_pts = []
    valley_pts = []

    # Steel tower cable-anchor collar around shaft at canopy inner arch height
    b.torus(0, 0, 3.22, 1.24, 0.065, steel, major_seg=20, minor_seg=6)

    for i in range(n_bays):
        ang = (2.0 * math.pi * i) / n_bays + base_phase
        ca, sa = math.cos(ang), math.sin(ang)

        # Concrete mast pedestal (0.55 x 0.55 x 0.55) seated firmly on podium perimeter at r = 3.92
        r_ped = 3.92
        bx, by = ca * r_ped, sa * r_ped
        b.box(bx, by, 0.48 + 0.275, 0.55, 0.55, 0.55, conc, rot=(0, 0, ang), bevel=0.04)
        b.cyl(bx, by, 0.48 + 0.57, 0.16, 0.13, 0.08, steel, verts=10)

        # Inclined/tapered galvanized steel main mast (diameter 0.18 -> 0.11, height 5.2..6.2 m, angled outward)
        mh = mast_heights[i]
        r_top = 4.42
        z_base = 0.96
        z_top = z_base + mh * 0.95
        tx, ty = ca * r_top, sa * r_top
        mx_mid, my_mid = ca * ((r_ped + r_top) * 0.5), sa * ((r_ped + r_top) * 0.5)
        b.tube(
            [(bx, by, z_base), (mx_mid, my_mid, (z_base + z_top) * 0.5), (tx, ty, z_top)],
            [0.090, 0.073, 0.055],
            steel,
            segs=10,
            cap=True,
            smooth=True,
        )
        b.sphere(tx, ty, z_top + 0.04, 0.085, 0.085, 0.085, steel, u=8, v=6)
        mast_tops.append(Vector((tx, ty, z_top)))

        # Twin perimeter tie-down concrete anchor blocks + taut backstay guy-wire cables
        for s_off in (-0.10, 0.10):
            a_anc = ang + s_off
            ax, ay = math.cos(a_anc) * 4.92, math.sin(a_anc) * 4.92
            b.box(ax, ay, 0.48 + 0.18, 0.42, 0.32, 0.36, conc, rot=(0, -0.22, a_anc), bevel=0.03)
            b.tube([(tx, ty, z_top - 0.05), (ax, ay, 0.48 + 0.28)], 0.050, cable, segs=7)

        # High conical canopy peak ocular ring (r = 2.74) suspended inward from masthead via forestay cables
        r_pk = 2.74
        z_pk = peak_heights[i]
        px, py = ca * r_pk, sa * r_pk
        peak_pts.append(Vector((px, py, z_pk)))
        b.torus(px, py, z_pk, 0.24, 0.052, tent_trim, major_seg=14, minor_seg=6, rot=(-sa * 0.22, ca * 0.22, 0))
        for k_ang in (-0.75, 0.0, 0.75):
            rx_ring = px + math.cos(ang + k_ang * 1.3) * 0.22
            ry_ring = py + math.sin(ang + k_ang * 1.3) * 0.22
            b.tube([(tx, ty, z_top - 0.06), (rx_ring, ry_ring, z_pk + 0.02)], 0.048, cable, segs=7)

        # Outer eave tie-down at mast azimuth (underneath mast, anchored to pedestal collar)
        # and intermediate dipped valley low-point + concrete anchor block & tie-down guy cable
        ang_val = ang + math.pi / n_bays
        cv, sv = math.cos(ang_val), math.sin(ang_val)
        r_val = 4.46
        z_val = 1.62 + (i % 2) * 0.12
        vx, vy = cv * r_val, sv * r_val
        valley_pts.append(Vector((vx, vy, z_val)))
        vax, vay = cv * 4.92, sv * 4.92
        b.box(vax, vay, 0.48 + 0.17, 0.44, 0.34, 0.34, conc, rot=(0, -0.25, ang_val), bevel=0.03)
        b.tube([(vx, vy, z_val), (vax, vay, 0.48 + 0.26)], 0.052, cable, segs=7)

    # Helper evaluating broad sheltering Frei-Otto anticlastic tent canopy for bay i:
    # v in [0, 1] runs radially from inner tower collar (v=0) UP over conical peak zone (v=0.48)
    # and DOWN/OUTWARD to wide scalloped outer eaves (v=1.0), keeping cz ~ 3.05 m cleanly above z=0.48 podium!
    half_bay = math.pi / n_bays

    def eval_canopy_bay(i, u, v):
        ang_c = (2.0 * math.pi * i) / n_bays + base_phase
        ang = ang_c + u * half_bay
        ca, sa = math.cos(ang), math.sin(ang)

        v_left = valley_pts[(i - 1) % n_bays]
        v_right = valley_pts[i]
        pk = peak_pts[i]
        z_val_end = v_left.z if u < 0.0 else v_right.z
        s = abs(u)

        # Inner tower collar ring (v = 0): z = 2.95 .. 3.40, r = 1.28 .. 1.42
        r_in = 1.28 + 0.14 * (1.0 - s * s)
        z_in = 2.95 + 0.45 * (1.0 - s * s)

        # Mid-radial crest / saddle spine (v = 0.48): rises to conical ocular peak z_pk at u=0, dips to valley saddle at s=1
        w_crest = (1.0 - s) ** 1.45
        r_mid = 2.74 * w_crest + 2.92 * (1.0 - w_crest)
        z_mid = pk.z * w_crest + 2.38 * (1.0 - w_crest)

        # Outer scalloped catenary roof eave (v = 1.0): sweeps outward to r = 3.76..4.46, z = 2.28 -> 1.62
        w_eave = (1.0 - s) ** 1.25
        r_out = 3.76 * w_eave + 4.46 * (1.0 - w_eave)
        z_out = 2.32 * w_eave + z_val_end * (1.0 - w_eave) - 0.18 * s * (1.0 - s)

        # Smooth 3-point quadratic Bezier-like anticlastic radial interpolation across v in [0, 1]
        b0 = (1.0 - v) ** 2
        b1 = 2.0 * (1.0 - v) * v
        b2 = v * v
        # Boost peak sharpness near (u=0, v=0.48) so the ocular peak rises crisply to z_pk!
        r_ctrl = 2.0 * r_mid - 0.5 * (r_in + r_out)
        z_ctrl = 2.0 * z_mid - 0.5 * (z_in + z_out)
        r = b0 * r_in + b1 * r_ctrl + b2 * r_out
        z = b0 * z_in + b1 * z_ctrl + b2 * z_out
        return Vector((ca * r, sa * r, z))

    # Build the 5 tensioned translucent acrylic glass canopy sails + edge trim frames & ridge/valley tension cables
    nu, nv = 16, 10
    for i in range(n_bays):
        tb = bmesh.new()
        grid = []
        for iu in range(nu + 1):
            u = -1.0 + (2.0 * iu) / nu
            row = []
            for iv in range(nv + 1):
                v = iv / nv
                row.append(tb.verts.new(eval_canopy_bay(i, u, v)))
            grid.append(row)
        for iu in range(nu):
            for iv in range(nv):
                f = tb.faces.new([grid[iu][iv], grid[iu + 1][iv], grid[iu + 1][iv + 1], grid[iu][iv + 1]])
                f.smooth = True
        bmesh.ops.recalc_face_normals(tb, faces=tb.faces)
        b._append_bm(tb, tent, None, smooth=True)

        # Crisp white/steel scalloped outer eave edge trim frames, inner collar arch & acrylic panel ribs
        outer_eave = [eval_canopy_bay(i, -1.0 + (2.0 * k) / 14, 1.0) for k in range(15)]
        inner_arch = [eval_canopy_bay(i, -1.0 + (2.0 * k) / 10, 0.0) for k in range(11)]
        crest_span = [eval_canopy_bay(i, -1.0 + (2.0 * k) / 14, 0.50) for k in range(15)]
        b.tube(outer_eave, 0.052, tent_trim, segs=7)
        b.tube(inner_arch, 0.046, tent_trim, segs=7)
        b.tube(crest_span, 0.032, tent_trim, segs=6)

        # Main radial ridge cable (tower collar -> high peak -> outer eave -> mast pedestal tie-down) & valley tension cable
        ridge_pts = [eval_canopy_bay(i, 0.0, iv / 10.0) + Vector((0, 0, 0.025)) for iv in range(11)]
        valley_cable_pts = [eval_canopy_bay(i, 1.0, iv / 10.0) + Vector((0, 0, 0.02)) for iv in range(11)]
        b.tube(ridge_pts, 0.050, cable, segs=7)
        b.tube(valley_cable_pts, 0.050, cable, segs=7)

        # Tie outer ridge eave tip cleanly down to mast pedestal collar + inter-peak ridge cable
        ang = (2.0 * math.pi * i) / n_bays + base_phase
        eave_tip = eval_canopy_bay(i, 0.0, 1.0)
        b.tube([eave_tip, Vector((math.cos(ang) * 3.92, math.sin(ang) * 3.92, 1.05))], 0.046, cable, segs=7)

        pk_curr = peak_pts[i]
        pk_next = peak_pts[(i + 1) % n_bays]
        val_saddle = eval_canopy_bay(i, 1.0, 0.50) + Vector((0, 0, 0.03))
        b.tube([pk_curr, val_saddle, pk_next], 0.045, cable, segs=7)

    b.export(os.path.join(LANDMARK_OUT, "olympiaturm.glb"), target_height=24.0)


def build_siegestor():
    b = Builder("siegestor")
    lime = b.mat("lime", "#e8dfc9", 0.82)
    lime_d = b.mat("lime_d", "#cfc3a7", 0.85)
    bronze = b.mat("bronze", "#6f6246", 0.34, metallic=0.78)
    patina = b.mat("patina", "#4f8c7a", 0.42, metallic=0.50)

    # 4 Main piers forming triple arch
    for px, pw in ((-5.1, 1.9), (-2.1, 1.4), (2.1, 1.4), (5.1, 1.9)):
        b.box(px, 0, 3.8, pw, 3.4, 7.6, lime, bevel=0.06)
        b.box(px, 0, 0.45, pw + 0.32, 3.7, 0.9, lime_d, bevel=0.04)
        b.cyl(px, -1.85, 3.8, 0.28, 0.26, 6.2, lime_d, verts=10)
    # Arch spans
    for ax, ar in ((0.0, 1.45), (-3.6, 0.85), (3.6, 0.85)):
        b.torus(ax, 0, 5.2, ar, 0.36, lime_d, major_seg=14, minor_seg=7, rot=(math.pi * 0.5, 0, 0), arc=math.pi)
    # Attic entablature
    b.box(0, 0, 7.9, 12.6, 3.8, 0.9, lime_d, bevel=0.05)
    b.box(0, 0, 9.2, 12.0, 3.3, 1.9, lime, bevel=0.06)
    b.box(0, 0, 10.35, 12.5, 3.7, 0.45, lime_d, bevel=0.04)
    # Sculpted bronze quadriga chariot & 4 lions crowning top!
    b.box(0, 0, 11.2, 4.4, 2.2, 1.25, lime_d, bevel=0.04)
    b.box(0, 0.2, 12.35, 2.2, 1.5, 1.1, bronze, bevel=0.06)
    b.sphere(0, 0.25, 13.45, 0.42, 0.42, 0.65, patina, u=10, v=7)
    for lx in (-1.4, -0.5, 0.5, 1.4):
        b.box(lx, -0.85, 12.2, 0.42, 1.15, 0.68, bronze, bevel=0.06)
        b.sphere(lx, -1.35, 12.65, 0.28, 0.30, 0.30, bronze, u=8, v=6)
    b.export(os.path.join(LANDMARK_OUT, "siegestor.glb"))


def build_allianz_arena():
    b = Builder("allianz_arena")
    white = b.mat("white", "#f4f6fa", 0.34, emission_hex="#ffffff", emission_strength=0.35, coat=0.6)
    red = b.mat("red", "#ff3b4a", 0.32, emission_hex="#ff3b4a", emission_strength=0.65, coat=0.6)
    blue = b.mat("blue", "#2d8cff", 0.32, emission_hex="#2d8cff", emission_strength=0.65, coat=0.6)
    pitch = b.mat("pitch", "#3e9e4b", 0.84)
    conc = b.mat("conc", "#b8bfc7", 0.82)

    b.cyl(0, 0, 0.25, 9.6, 9.6, 0.5, conc, verts=28)
    # Oval bowl stadium outer cushion torus shell
    tb = bmesh.new()
    rings_u, rings_v = 28, 8
    verts_grid = []
    for u in range(rings_u):
        a = 2.0 * math.pi * u / rings_u
        ring = []
        for v in range(rings_v):
            t = v / (rings_v - 1)
            z = 0.5 + t * 5.2
            rx = 7.4 + math.sin(t * math.pi) * 1.65
            ry = 5.8 + math.sin(t * math.pi) * 1.35
            # Diamond cushion bulge
            bulge = 0.24 * abs(math.sin(a * 14.0 + (v % 2) * math.pi * 0.5)) * math.sin(t * math.pi)
            ring.append(tb.verts.new(((rx + bulge) * math.cos(a), (ry + bulge) * math.sin(a), z)))
        verts_grid.append(ring)
    for u in range(rings_u):
        un = (u + 1) % rings_u
        for v in range(rings_v - 1):
            f = tb.faces.new([verts_grid[u][v], verts_grid[un][v], verts_grid[un][v + 1], verts_grid[u][v + 1]])
            f.smooth = True
    bmesh.ops.recalc_face_normals(tb, faces=tb.faces)
    b._append_bm(tb, white, None, smooth=True)

    # Glowing color accent diamond ribs (white/red/blue Munich flair)
    for i in range(14):
        a = 2.0 * math.pi * i / 14.0
        px = 8.95 * math.cos(a)
        py = 7.05 * math.sin(a)
        mk = white if i % 3 == 0 else (red if i % 3 == 1 else blue)
        b.sphere(px, py, 3.0, 0.92, 0.55, 1.35, mk, u=8, v=6, rot=(0, 0, a + math.pi * 0.5))

    # Inner roof rim & green pitch visible inside
    b.cyl(0, 0, 1.1, 6.2, 6.2, 0.3, pitch, verts=22)
    b.torus(0, 0, 5.4, 6.2, 0.72, conc, major_seg=24, minor_seg=8)
    b.export(os.path.join(LANDMARK_OUT, "allianz_arena.glb"))


def build_bmw_tower():
    b = Builder("bmw_tower")
    silver = b.mat("silver", "#cfd8e0", 0.24, metallic=0.84, coat=0.6)
    glass = b.mat("glass", "#335870", 0.14, metallic=0.35, coat=0.9)
    white = b.mat("white", "#f4f6f8", 0.40, coat=0.45)
    blue = b.mat("blue", "#1e78d6", 0.32, emission_hex="#2f8fff", emission_strength=0.35)
    plinth = b.mat("plinth", "#adb6be", 0.80)

    b.box(0, 0, 0.25, 14.0, 9.0, 0.5, plinth, bevel=0.05)
    # 4-cylinder cloverleaf suspended skyscraper!
    b.cyl(-2.2, 0.5, 4.5, 1.35, 1.35, 8.2, plinth, verts=16)
    for ox, oy in ((-1.35, -1.35), (1.35, -1.35), (-1.35, 1.35), (1.35, 1.35)):
        b.cyl(-2.2 + ox, 0.5 + oy, 9.2, 1.55, 1.55, 14.4, silver, verts=16)
        for hz in range(5, 16, 2):
            b.torus(-2.2 + ox, 0.5 + oy, hz, 1.57, 0.08, glass, major_seg=16, minor_seg=6)
    b.box(-2.2, 0.5, 16.65, 4.2, 4.2, 0.55, silver, bevel=0.12)
    b.cyl(-2.2, -1.0, 16.1, 0.55, 0.55, 0.15, blue, verts=14, rot=(math.pi * 0.5, 0, 0))

    # Adjoining iconic white cantilevered BMW Museum bowl!
    bowl_prof = [(1.25, 0.0), (1.95, 0.85), (2.75, 2.0), (3.15, 3.15), (3.10, 3.35), (0.3, 3.35)]
    b.lathe(bowl_prof, white, verts=22, cx=3.9, cy=-0.6, cz=0.5)
    b.cyl(3.9, -0.6, 3.88, 1.85, 1.85, 0.16, blue, verts=18)
    b.export(os.path.join(LANDMARK_OUT, "bmw_tower.glb"))


def build_deutsches_museum():
    b = Builder("deutsches_museum")
    cream = b.mat("cream", "#efe6d2", 0.82)
    stone = b.mat("stone", "#c2baaa", 0.86)
    copper = b.mat("copper", "#4a9e84", 0.42, metallic=0.45)
    glass = b.mat("glass", "#2e4e63", 0.15, metallic=0.22, coat=0.8)
    gold = b.mat("gold", "#ecc044", 0.25, metallic=0.85)
    white = b.mat("white", "#f8f6f0", 0.78)

    # Grand river-island museum wing
    b.box(0, 0, 2.8, 13.0, 6.2, 5.6, cream, bevel=0.06)
    b.box(0, 0, 0.45, 13.3, 6.5, 0.9, stone, bevel=0.04)
    b.hip_roof(0, 0, 5.6, 13.2, 6.4, 2.0, copper, overhang=0.35, ridge_ratio=0.58)
    # Front arched window bays
    for wx in (-4.8, -2.6, 2.6, 4.8):
        b.window_3d(wx, -3.1, 3.2, 1.25, 2.35, "front", stone, glass, arched=True)
    b.door_3d(0.0, -3.1, 0.0, 2.0, 2.8, "front", stone, copper, stone, double=True, arched=True, steps=2)
    # Astronomical observatory dome on left wing
    b.cyl(-4.6, 0.0, 7.6, 1.55, 1.55, 1.9, cream, verts=16)
    b.sphere(-4.6, 0.0, 8.5, 1.62, 1.62, 1.45, copper, u=16, v=9, half=True)
    # Tall clock/barometer tower on right
    b.box(4.6, 0.4, 7.5, 2.6, 2.6, 9.6, cream, bevel=0.05)
    b.cyl(4.6, -0.95, 10.6, 0.72, 0.72, 0.14, white, verts=14, rot=(math.pi * 0.5, 0, 0))
    b.torus(4.6, -0.95, 10.6, 0.74, 0.07, gold, major_seg=14, minor_seg=6, rot=(math.pi * 0.5, 0, 0))
    b.hip_roof(4.6, 0.4, 12.3, 2.8, 2.8, 2.1, copper, overhang=0.22, ridge_ratio=0.1)
    b.sphere(4.6, 0.4, 14.55, 0.22, 0.22, 0.22, gold, u=8, v=6)
    b.export(os.path.join(LANDMARK_OUT, "deutsches_museum.glb"))


def build_swm_heizkraftwerk():
    b = Builder("swm_heizkraftwerk")
    brick = b.mat("brick", "#9f4634", 0.86)
    conc = b.mat("conc", "#b8b4ac", 0.84)
    steel = b.mat("steel", "#4e565e", 0.34, metallic=0.78)
    glass = b.mat("glass", "#34546b", 0.16, metallic=0.25, coat=0.7)
    red = b.mat("red", "#e03636", 0.62)
    white = b.mat("white", "#f4f2ee", 0.72)

    # Industrial red-brick turbine hall
    b.box(-1.6, 0, 3.6, 9.6, 6.4, 7.2, brick, bevel=0.06)
    b.box(-1.6, 0, 7.35, 9.9, 6.7, 0.45, conc, bevel=0.04)
    for wx in (-4.8, -2.6, -0.4, 1.8):
        b.window_3d(wx, -3.2, 4.0, 1.35, 3.8, "front", steel, glass)
    # Auxiliary boiler block
    b.box(3.8, 0.6, 2.4, 3.8, 4.8, 4.8, conc, bevel=0.05)
    # Iconic tall red-and-white banded smokestack chimney!
    sx, sy = 4.6, -0.4
    b.cyl(sx, sy, 1.2, 1.45, 1.35, 2.4, conc, verts=16)
    for k in range(8):
        z0 = 2.4 + k * 2.1
        r1 = 1.28 - k * 0.065
        r2 = 1.28 - (k + 1) * 0.065
        b.cyl(sx, sy, z0 + 1.05, r1, r2, 2.1, red if k % 2 == 1 else white, verts=16)
    b.export(os.path.join(LANDMARK_OUT, "swm_heizkraftwerk.glb"))


def build_heidelberger_schloss():
    b = Builder("heidelberger_schloss")
    sand = b.mat("sand", "#b85842", 0.85)
    sand_d = b.mat("sand_d", "#924231", 0.86)
    copper = b.mat("copper", "#4a9e82", 0.42, metallic=0.45)
    slate = b.mat("slate", "#3d4652", 0.78)
    cream = b.mat("cream", "#e5d5bc", 0.82)
    glass = b.mat("glass", "#273e4e", 0.16, metallic=0.2, coat=0.7)

    # Ornate red-sandstone Renaissance palace wing
    b.box(0, 0.4, 3.5, 10.2, 5.2, 7.0, sand, bevel=0.06)
    b.box(0, 0.4, 0.6, 10.5, 5.5, 1.2, sand_d, bevel=0.05)
    b.gable_roof(0, 0.4, 7.0, 10.2, 5.2, 2.6, slate, overhang=0.35, along_x=True)
    # Ornate arched facade windows & front pediment
    for wx in (-3.2, -1.1, 1.1, 3.2):
        b.window_3d(wx, -2.2, 4.8, 1.05, 1.65, "front", cream, glass, arched=True)
        b.window_3d(wx, -2.2, 2.4, 1.05, 1.45, "front", cream, glass, arched=True)
    b.box(0, -2.25, 7.8, 3.6, 0.45, 2.1, sand, bevel=0.04)
    b.door_3d(0, -2.2, 0.0, 1.8, 2.6, "front", cream, sand_d, sand_d, arched=True, double=True, steps=2)
    # Round corner watchtowers with copper-green conical turret roofs!
    for tx, ty, th, tr in ((-5.4, -1.8, 9.2, 1.85), (5.4, -1.8, 10.4, 1.95), (-5.2, 2.4, 8.2, 1.5), (5.2, 2.4, 8.2, 1.5)):
        b.cyl(tx, ty, th * 0.5, tr, tr * 0.96, th, sand, verts=16)
        b.torus(tx, ty, th, tr * 1.04, 0.16, cream, major_seg=16, minor_seg=6)
        b.cone(tx, ty, th + 2.1, tr * 1.18, 4.2, copper, verts=16)
    b.export(os.path.join(LANDMARK_OUT, "heidelberger_schloss.glb"))


def build_rathaus_deggendorf():
    b = Builder("rathaus_deggendorf")
    pastel = b.mat("pastel", "#f0d7a8", 0.82)
    cream = b.mat("cream", "#f8f2e4", 0.80)
    terra = b.mat("terra", "#c55737", 0.78)
    copper = b.mat("copper", "#4a9e82", 0.42, metallic=0.45)
    gold = b.mat("gold", "#ecc044", 0.25, metallic=0.85)
    glass = b.mat("glass", "#2b4254", 0.15, metallic=0.2, coat=0.75)

    # Pastel Bavarian town hall body
    b.box(0, 0, 3.1, 10.4, 5.8, 6.2, pastel, bevel=0.06)
    b.gable_roof(0, 0, 6.2, 10.4, 5.8, 2.8, terra, overhang=0.35, along_x=True)
    # Stepped gable ends
    for sx in (-5.2, 5.2):
        for k in range(4):
            b.box(sx, 0, 6.55 + k * 0.72, 0.36, 5.8 - k * 1.35, 0.78, cream, bevel=0.03)
    # Central clock spire with copper-green helmet roof
    b.box(0, -0.4, 8.2, 2.9, 2.9, 6.8, pastel, bevel=0.05)
    b.cyl(0, -1.9, 9.8, 0.75, 0.75, 0.16, cream, verts=14, rot=(math.pi * 0.5, 0, 0))
    b.torus(0, -1.9, 9.8, 0.77, 0.08, gold, major_seg=14, minor_seg=6, rot=(math.pi * 0.5, 0, 0))
    onion = [(1.62, 0.0), (1.85, 0.8), (1.15, 2.1), (0.65, 2.8), (0.85, 3.3), (0.12, 4.4)]
    b.lathe(onion, copper, verts=14, cx=0, cy=-0.4, cz=11.6)
    b.sphere(0, -0.4, 16.1, 0.22, 0.22, 0.22, gold, u=8, v=6)
    # Windows & grand entrance
    for wx in (-3.4, -1.7, 1.7, 3.4):
        b.window_3d(wx, -2.9, 4.3, 1.0, 1.35, "front", cream, glass)
        b.window_3d(wx, -2.9, 1.9, 1.0, 1.25, "front", cream, glass)
    b.door_3d(0, -2.9, 0.0, 1.65, 2.35, "front", cream, terra, cream, arched=True, double=True, steps=2)
    b.export(os.path.join(LANDMARK_OUT, "rathaus_deggendorf.glb"))


def build_barranco_sea_arch():
    """Smooth sculpted organic golden-ochre Algarve limestone sea arch & sea stack (ZERO boxy steps!)."""
    b = Builder("barranco_sea_arch")
    ochre = b.mat("ochre", "#d89c52", 0.86)
    terra_r = b.mat("terra_r", "#c2733e", 0.88)
    sand_r = b.mat("sand_r", "#e6c484", 0.86)
    shrub = b.mat("shrub", "#4f8a42", 0.82)

    def organic_loft(points, rx_list, ry_list, mat_key, segs=18, strata_amp=0.14):
        tb = bmesh.new()
        rings = []
        n = len(points)
        for i, p in enumerate(points):
            pv = Vector(p)
            if i == 0:
                tang = (Vector(points[1]) - pv).normalized()
            elif i == n - 1:
                tang = (pv - Vector(points[-2])).normalized()
            else:
                tang = (Vector(points[i + 1]) - Vector(points[i - 1])).normalized()
            up = Vector((0, 1, 0)) if abs(tang.y) < 0.92 else Vector((0, 0, 1))
            nrm = tang.cross(up).normalized()
            bnrm = tang.cross(nrm).normalized()
            rx, ry = rx_list[i], ry_list[i]
            ring = []
            for s in range(segs):
                ang = 2.0 * math.pi * s / segs
                # Smooth organic limestone wave stratification
                strata = 1.0 + strata_amp * math.sin(pv.z * 2.1 + ang * 2.0) + 0.08 * math.cos(ang * 3.0 + i * 0.8)
                co = pv + nrm * (math.cos(ang) * rx * strata) + bnrm * (math.sin(ang) * ry * strata)
                ring.append(tb.verts.new(co))
            rings.append(ring)
        for k in range(n - 1):
            for s in range(segs):
                sn = (s + 1) % segs
                f = tb.faces.new([rings[k][s], rings[k][sn], rings[k + 1][sn], rings[k + 1][s]])
                f.smooth = True
        bmesh.ops.contextual_create(tb, geom=[e for e in tb.edges if e.is_boundary])
        bmesh.ops.recalc_face_normals(tb, faces=tb.faces)
        b._append_bm(tb, mat_key, None, smooth=True)

    # Sweeping sculpted main sea arch spanning from left cliff to right pier
    arch_pts = []
    rxs, rys = [], []
    steps = 17
    for i in range(steps):
        t = i / (steps - 1)
        ang = math.pi * (1.0 - t)
        x = -1.2 + math.cos(ang) * 4.8
        y = math.sin(ang) * 0.35
        z = math.sin(ang) * 6.4 - 0.1
        arch_pts.append((x, y, max(0.0, z)))
        thick = 1.85 - 0.55 * math.sin(ang)
        rxs.append(thick * 1.15)
        rys.append(thick * 0.92)
    organic_loft(arch_pts, rxs, rys, ochre, segs=18, strata_amp=0.12)

    # Stratified organic rounded rock skirt at left & right feet
    b.sphere(-5.6, 0.0, 1.35, 2.5, 2.1, 1.65, terra_r, u=14, v=9)
    b.sphere(3.4, 0.0, 1.25, 2.3, 1.9, 1.55, sand_r, u=14, v=9)
    b.sphere(-1.2, 0.25, 6.25, 3.6, 1.8, 0.95, sand_r, u=14, v=8)

    # Companion sculpted sea stack to the right
    stack_pts = [(7.4, -0.5, 0.0), (7.5, -0.4, 1.8), (7.2, -0.3, 3.6), (7.0, -0.2, 5.2), (6.9, -0.2, 6.2)]
    organic_loft(stack_pts, [1.85, 1.55, 1.35, 1.48, 0.95], [1.65, 1.40, 1.22, 1.30, 0.85], terra_r, segs=16, strata_amp=0.16)

    # Small coastal shrub tufts on top of arch & sea stack
    b.bush(-2.2, 0.2, 6.85, 0.65, shrub)
    b.bush(-1.0, 0.3, 6.95, 0.55, shrub)
    b.bush(6.95, -0.2, 6.15, 0.58, shrub)
    b.export(os.path.join(LANDMARK_OUT, "barranco_sea_arch.glb"))


# ==============================================================================
# C) 8 REGIONAL 3D RESIDENTIAL & ROW HOUSES
# ==============================================================================

def _build_standard_house(
    name,
    wall_hex,
    trim_hex,
    roof_hex,
    shutter_hex,
    door_hex,
    w=7.0,
    d=5.8,
    h=5.2,
    roof_type="hip",
    roof_h=2.4,
    balcony=False,
    dormers=False,
    awning_hex=None,
    fachwerk=False,
    pergola=False,
    bay_win=False,
    flower_hex="#e63946",
    plinth_hex="#b5afa3",
    overhang=0.45,
):
    b = Builder(name)
    wall = b.mat("wall", wall_hex, 0.82)
    trim = b.mat("trim", trim_hex, 0.78)
    roof = b.mat("roof", roof_hex, 0.78)
    shut = b.mat("shut", shutter_hex, 0.76)
    door_m = b.mat("door", door_hex, 0.74)
    plinth = b.mat("plinth", plinth_hex, 0.86)
    glass = b.mat("glass", "#274357", 0.14, metallic=0.22, coat=0.8)
    leaf = b.mat("leaf", "#3e8f44", 0.76)
    flower = b.mat("flower", flower_hex, 0.70)
    brass = b.mat("brass", "#e0b848", 0.25, metallic=0.85)
    awn = b.mat("awn", awning_hex, 0.74) if awning_hex else None

    # Plinth + main walls + cornice
    b.box(0, 0, 0.35, w + 0.14, d + 0.14, 0.7, plinth, bevel=0.03)
    b.box(0, 0, h * 0.5 + 0.35, w, d, h - 0.1, wall, bevel=0.04)
    b.box(0, 0, h + 0.30, w + 0.26, d + 0.26, 0.20, trim, bevel=0.02)

    if fachwerk:
        wood_f = b.mat("wood_f", "#5b3b24", 0.82)
        b.timber_band(0, 0, h * 0.45, h + 0.2, w, d, wood_f)

    # Roof variants
    z_eave = h + 0.35
    if roof_type == "hip":
        b.hip_roof(0, 0, z_eave, w, d, roof_h, roof, overhang=overhang, ridge_ratio=0.45)
    elif roof_type == "gable_x":
        b.gable_wall_fill(0, 0, z_eave, w, d, roof_h, wall, along_x=True)
        b.gable_roof(0, 0, z_eave, w, d, roof_h, roof, overhang=overhang, along_x=True)
    elif roof_type == "gable_y":
        b.gable_wall_fill(0, 0, z_eave, w, d, roof_h, wall, along_x=False)
        b.gable_roof(0, 0, z_eave, w, d, roof_h, roof, overhang=overhang, along_x=False)
    elif roof_type == "mansard":
        b.mansard_roof(0, 0, z_eave, w, d, roof_h * 0.62, roof_h * 0.45, roof, roof, overhang=overhang * 0.6)

    # Chimney
    b.chimney_3d(w * 0.28, d * 0.18, z_eave + roof_h * 0.45, 0.78, 0.78, 1.85, plinth, trim)

    # Dormers
    if dormers:
        for dx in (-w * 0.22, w * 0.22):
            b.box(dx, -d * 0.30, z_eave + 0.78, 1.25, 1.25, 1.15, trim, bevel=0.02)
            b.gable_roof(dx, -d * 0.30, z_eave + 1.35, 1.35, 1.35, 0.55, roof, overhang=0.14, along_x=False)
            b.window_3d(dx, -d * 0.30 - 0.62, z_eave + 0.78, 0.72, 0.75, "front", trim, glass)

    # Door & ground windows
    door_x = -w * 0.22 if w < 9.5 else -w * 0.30
    b.door_3d(door_x, -d * 0.5, 0.0, 1.25, 2.15, "front", trim, door_m, plinth, awning_mat=awn, brass_mat=brass, steps=2)
    win_cols = [w * 0.18] if w < 8.5 else [0.0, w * 0.30]
    for wx in win_cols:
        b.window_3d(wx, -d * 0.5, 1.65, 1.15, 1.25, "front", trim, glass, shutter_mat=shut, sill_mat=trim, leaf_mat=leaf, flower_mat=flower, flower_box=True)

    # Upper story windows
    if h >= 4.6:
        n_up = 2 if w < 8.2 else 3
        for i in range(n_up):
            ux = -w * 0.28 + (w * 0.56) * i / max(1, n_up - 1)
            b.window_3d(ux, -d * 0.5, h * 0.74, 1.12, 1.25, "front", trim, glass, shutter_mat=shut, sill_mat=trim, leaf_mat=leaf, flower_mat=flower, flower_box=True)

    # Optional bay window
    if bay_win:
        b.box(w * 0.22, -d * 0.5 - 0.42, h * 0.72, 1.9, 0.90, 2.0, trim, bevel=0.03)
        b.hip_roof(w * 0.22, -d * 0.5 - 0.42, h * 0.72 + 1.0, 2.05, 1.02, 0.65, roof, overhang=0.10)
        b.window_3d(w * 0.22, -d * 0.5 - 0.87, h * 0.72, 1.05, 1.2, "front", trim, glass)

    # Optional balcony
    if balcony:
        b.balcony_3d(-w * 0.16, -d * 0.5, h * 0.56, 2.8, 0.98, "front", plinth, trim, leaf_mat=leaf, flower_mat=flower)

    # Optional wooden pergola porch
    if pergola:
        wood_p = b.mat("wood_p", "#9c6a3b", 0.78)
        for px in (-w * 0.35, 0.0, w * 0.35):
            b.cyl(px, -d * 0.5 - 1.55, 1.35, 0.11, 0.11, 2.7, trim, verts=8)
        b.box(0, -d * 0.5 - 0.85, 2.72, w * 0.76, 0.16, 0.16, wood_p)
        for k in range(5):
            b.box(-w * 0.30 + k * w * 0.15, -d * 0.5 - 0.85, 2.85, 0.10, 1.75, 0.10, wood_p)

    # Side & back windows for 360° polish
    for side in ("left", "right"):
        sx = -w * 0.5 if side == "left" else w * 0.5
        b.window_3d(sx, 0.0, 1.7, 1.05, 1.15, side, trim, glass, shutter_mat=shut, sill_mat=trim)
        if h >= 4.6:
            b.window_3d(sx, 0.0, h * 0.74, 1.05, 1.15, side, trim, glass, shutter_mat=shut, sill_mat=trim, leaf_mat=leaf, flower_mat=flower, flower_box=True)
    b.window_3d(0.0, d * 0.5, h * 0.74, 1.2, 1.2, "back", trim, glass, shutter_mat=shut)
    b.export(os.path.join(HOUSE_OUT, f"{name}.glb"))


def build_all_houses():
    _build_standard_house(
        "house_munich_1", "#e8be6b", "#f7f1e3", "#b84e35", "#3f6e52", "#694127",
        w=7.2, d=6.0, h=5.6, roof_type="hip", roof_h=2.5, dormers=True, flower_hex="#e63946",
    )
    _build_standard_house(
        "house_munich_2", "#db8a6e", "#f6efe4", "#3d4652", "#4e5d6b", "#5c3621",
        w=7.0, d=5.8, h=5.8, roof_type="gable_x", roof_h=2.4, balcony=True, flower_hex="#f7d147",
    )
    _build_standard_house(
        "house_munich_3", "#f0e8d6", "#d8d0bf", "#4b967f", "#5e7588", "#3d5466",
        w=7.6, d=6.2, h=5.8, roof_type="mansard", roof_h=2.6, awning_hex="#3f6e52", flower_hex="#f05a7e",
    )
    # Wide connected double-bay Munich perimeter row building w/ ground-floor shop awning
    _build_standard_house(
        "house_row_altbau_1", "#e6c993", "#f6f0e2", "#a84c35", "#3c6950", "#613c24",
        w=11.6, d=6.2, h=6.4, roof_type="mansard", roof_h=2.5, dormers=True, awning_hex="#c94338", flower_hex="#e63946",
    )
    # Connected Altbau corner apartment block w/ bay window & balconies
    _build_standard_house(
        "house_row_altbau_2", "#d6a488", "#f4ece0", "#454e58", "#486173", "#52321e",
        w=10.8, d=6.8, h=6.8, roof_type="hip", roof_h=2.6, balcony=True, bay_win=True, flower_hex="#f29ec2",
    )
    _build_standard_house(
        "house_heidelberg", "#e3a598", "#f5ede0", "#3a434d", "#4a6b54", "#633822",
        w=6.8, d=5.8, h=5.8, roof_type="gable_y", roof_h=3.2, fachwerk=True, plinth_hex="#a8513e", flower_hex="#e63946",
    )
    _build_standard_house(
        "house_wald_chalet", "#9c6838", "#e8d6b8", "#5f4027", "#366644", "#4f2f17",
        w=7.8, d=6.2, h=4.8, roof_type="gable_x", roof_h=2.5, balcony=True, overhang=0.95, plinth_hex="#8d877f", flower_hex="#e63946",
    )
    _build_standard_house(
        "house_algarve_villa", "#f7f4ec", "#eae4d8", "#c85b35", "#2b86d6", "#2370b5",
        w=7.4, d=5.8, h=4.2, roof_type="hip", roof_h=1.9, pergola=True, plinth_hex="#dfd2b8", flower_hex="#e0388b",
    )


# ==============================================================================
# D) 5 TRANSIT & INTERACTIVE STREET PROPS
# ==============================================================================

def build_sbahn_munich():
    b = Builder("sbahn_munich")
    white = b.mat("white", "#f4f6f8", 0.28, coat=0.75)
    blue = b.mat("blue", "#1c67b8", 0.30, coat=0.7)
    roof = b.mat("roof", "#cfd6dc", 0.42, metallic=0.35)
    glass = b.mat("glass", "#1e3447", 0.12, metallic=0.32, coat=0.92)
    dark = b.mat("dark", "#2a3036", 0.62, metallic=0.4)
    head = b.mat("head", "#fff2a8", 0.20, emission_hex="#ffe87a", emission_strength=2.5)
    red_l = b.mat("red_l", "#ff3b30", 0.24, emission_hex="#ff3b30", emission_strength=2.0)

    # Articulated twin-car Munich S-Bahn (~18 m long along +X!)
    for cx in (-4.6, 4.6):
        b.box(cx, 0, 1.85, 8.6, 2.85, 2.75, white, bevel=0.18)
        b.box(cx, 0, 0.72, 8.5, 2.88, 0.56, blue, bevel=0.04)
        b.box(cx, 0, 3.30, 8.1, 2.45, 0.32, roof, bevel=0.10)
        # Tinted window band both sides
        for wy in (-1.44, 1.44):
            b.box(cx, wy, 2.12, 7.6, 0.08, 0.98, glass)
        # Wheels/bogies
        for wx in (cx - 2.6, cx + 2.6):
            for wy in (-1.15, 1.15):
                b.cyl(wx, wy, 0.38, 0.38, 0.38, 0.24, dark, verts=12, rot=(math.pi * 0.5, 0, 0))
    # Flexible accordion gangway between cars
    b.box(0.0, 0.0, 1.82, 0.95, 2.55, 2.45, dark, bevel=0.05)
    # Front windshield (+X) & rear (-X) + headlights
    b.box(8.92, 0, 2.15, 0.14, 2.1, 1.15, glass, rot=(0, -0.18, 0))
    b.box(-8.92, 0, 2.15, 0.14, 2.1, 1.15, glass, rot=(0, 0.18, 0))
    for ly in (-0.85, 0.85):
        b.sphere(8.95, ly, 1.05, 0.16, 0.18, 0.16, head, u=8, v=6)
        b.sphere(-8.95, ly, 1.05, 0.14, 0.16, 0.14, red_l, u=8, v=6)
    # Pantograph on roof
    b.tube([(-3.5, 0, 3.45), (-4.2, 0, 4.15), (-3.5, 0, 4.75)], 0.06, dark, segs=6)
    b.box(-3.5, 0, 4.78, 0.16, 1.65, 0.08, dark)
    b.export(os.path.join(TRANSIT_OUT, "sbahn_munich.glb"), target_length_x=18.0)


def build_ubahn_portal():
    b = Builder("ubahn_portal")
    blue = b.mat("blue", "#1557a6", 0.30, coat=0.7)
    white = b.mat("white", "#f6f8fa", 0.65, emission_hex="#ffffff", emission_strength=0.35)
    steel = b.mat("steel", "#adb8c2", 0.26, metallic=0.82)
    glass = b.mat("glass", "#72c2e0", 0.12, metallic=0.20, alpha=0.58, coat=0.9)
    conc = b.mat("conc", "#b8b6b0", 0.84)
    dark = b.mat("dark", "#252b31", 0.86)

    # Base plaza surround
    b.box(0, 0, 0.08, 6.2, 5.6, 0.16, conc, bevel=0.04)
    # Iconic Munich blue [U] pylon sign on left
    px, py = -2.15, -1.65
    b.cyl(px, py, 2.3, 0.14, 0.14, 4.4, steel, verts=10)
    b.box(px, py, 4.15, 1.15, 0.42, 1.15, blue, bevel=0.05)
    # Crisp 3D 'U' emblem on both sides
    for sy in (-0.23, 0.23):
        b.box(px - 0.24, py + sy, 4.18, 0.15, 0.06, 0.68, white)
        b.box(px + 0.24, py + sy, 4.18, 0.15, 0.06, 0.68, white)
        b.box(px, py + sy, 3.88, 0.62, 0.06, 0.15, white)

    # Glass-balustrade subway stair descent roof
    b.box(0.65, 0.2, 0.12, 3.0, 4.4, 0.10, dark)
    for k in range(5):
        b.box(0.65, -1.2 + k * 0.55, 0.12 + k * 0.03, 2.8, 0.45, 0.08, conc)
    # Glass side balustrades
    for sx in (-0.82, 2.12):
        b.box(sx, 0.2, 0.72, 0.10, 4.5, 1.12, glass)
        b.box(sx, 0.2, 1.32, 0.14, 4.6, 0.10, steel)
        for sy in (-1.9, 0.2, 2.3):
            b.cyl(sx, sy, 1.5, 0.08, 0.08, 2.8, steel, verts=8)
    # Sleek curved glass canopy roof
    b.box(0.65, 0.2, 2.95, 3.5, 4.9, 0.14, glass, rot=(-0.08, 0, 0))
    b.box(0.65, -2.25, 2.75, 3.6, 0.22, 0.28, blue, bevel=0.03)
    b.export(os.path.join(TRANSIT_OUT, "ubahn_portal.glb"))


def build_travel_jet():
    b = Builder("travel_jet")
    white = b.mat("white", "#f4f6f8", 0.24, coat=0.85)
    blue = b.mat("blue", "#1a68ba", 0.28, coat=0.8)
    amber = b.mat("amber", "#ffae24", 0.28, coat=0.8)
    glass = b.mat("glass", "#1d3548", 0.12, metallic=0.35, coat=0.9)
    steel = b.mat("steel", "#9da8b2", 0.24, metallic=0.85)

    # Fuselage (+X forward!)
    b.cyl(0.0, 0.0, 1.85, 0.92, 0.92, 8.6, white, verts=16, rot=(0, math.pi * 0.5, 0))
    b.box(0.0, 0.0, 1.62, 8.6, 1.86, 0.28, blue, bevel=0.04)
    # Nose cone & cockpit glass
    b.sphere(4.3, 0.0, 1.85, 1.75, 0.92, 0.90, white, u=14, v=10)
    b.box(4.65, 0.0, 2.18, 0.85, 1.05, 0.42, glass, rot=(0, 0.28, 0), bevel=0.06)
    # Tail cone
    b.cyl(-5.6, 0.0, 1.98, 0.22, 0.92, 2.8, white, verts=14, rot=(0, math.pi * 0.5, 0))
    # Swept main wings
    wl = [(-1.4, 0.7), (1.4, 0.7), (-0.8, 5.4), (-2.1, 5.4)]
    wr = [(-1.4, -0.7), (1.4, -0.7), (-0.8, -5.4), (-2.1, -5.4)]
    b.prism(wl, 1.50, 1.66, white)
    b.prism(wr, 1.50, 1.66, white)
    # Winglets
    b.box(-1.45, 5.42, 2.1, 0.95, 0.12, 0.95, amber, rot=(0, -0.35, 0))
    b.box(-1.45, -5.42, 2.1, 0.95, 0.12, 0.95, amber, rot=(0, -0.35, 0))
    # Twin engines
    for ey in (-2.25, 2.25):
        b.cyl(0.55, ey, 1.25, 0.46, 0.42, 1.95, steel, verts=14, rot=(0, math.pi * 0.5, 0))
        b.torus(1.48, ey, 1.25, 0.42, 0.08, blue, major_seg=14, minor_seg=6, rot=(0, math.pi * 0.5, 0))
    # Swept tailfin & horizontal stabilizers
    fin = [(-4.2, 0.0), (-6.8, 0.0), (-7.2, 2.8), (-5.8, 2.8)]
    b.prism(fin, -0.10, 0.10, blue, rot=(math.pi * 0.5, 0, 0), cz=2.2)
    b.box(-6.0, 0.0, 2.25, 1.3, 3.8, 0.12, white, bevel=0.02)
    # Simple landing gear struts so ground contact is z=0
    for gx, gy in ((3.6, 0.0), (-0.8, -1.6), (-0.8, 1.6)):
        b.cyl(gx, gy, 0.65, 0.08, 0.08, 1.0, steel, verts=8)
        b.cyl(gx, gy, 0.24, 0.24, 0.24, 0.16, glass, verts=10, rot=(math.pi * 0.5, 0, 0))
    b.export(os.path.join(TRANSIT_OUT, "travel_jet.glb"))


def build_vending_machine():
    b = Builder("vending_machine")
    blue = b.mat("blue", "#1e6ec9", 0.30, coat=0.75)
    white = b.mat("white", "#f4f6f8", 0.45)
    glass = b.mat("glass", "#cfefff", 0.12, alpha=0.55, emission_hex="#bfeaff", emission_strength=0.65, coat=0.9)
    dark = b.mat("dark", "#262c32", 0.55, metallic=0.5)
    cans = [
        b.mat("can_r", "#e63946", 0.30, metallic=0.6),
        b.mat("can_y", "#ffd230", 0.30, metallic=0.6),
        b.mat("can_g", "#38b068", 0.30, metallic=0.6),
    ]

    b.box(0, 0, 1.02, 1.12, 0.78, 2.04, blue, bevel=0.05)
    b.box(0, -0.37, 1.24, 0.68, 0.08, 1.05, dark)
    b.box(0, -0.40, 1.24, 0.64, 0.04, 1.0, glass)
    # 3 display rows of soda cans
    for row in range(3):
        rz = 0.90 + row * 0.32
        for col in range(4):
            cx = -0.22 + col * 0.145
            b.cyl(cx, -0.34, rz, 0.048, 0.048, 0.15, cans[(row + col) % 3], verts=8)
    # Coin slot panel & pickup flap
    b.box(0.42, -0.40, 1.22, 0.16, 0.04, 0.52, white)
    b.box(0.42, -0.42, 1.32, 0.06, 0.03, 0.10, dark)
    b.box(-0.08, -0.39, 0.36, 0.74, 0.08, 0.32, dark, bevel=0.02)
    b.box(0, -0.40, 1.88, 0.88, 0.04, 0.18, white)
    b.export(os.path.join(TRANSIT_OUT, "vending_machine.glb"))


def build_bbq_grill():
    b = Builder("bbq_grill")
    black = b.mat("black", "#262b30", 0.34, metallic=0.55, coat=0.6)
    steel = b.mat("steel", "#c4cfd6", 0.25, metallic=0.88)
    coal = b.mat("coal", "#ff4a14", 0.65, emission_hex="#ff5a1a", emission_strength=2.6)
    wood = b.mat("wood", "#8c572b", 0.78)

    # Classic tripod legs + ash catcher tray
    for i in range(3):
        ang = 2.0 * math.pi * i / 3.0
        b.tube([(math.cos(ang) * 0.26, math.sin(ang) * 0.26, 0.72), (math.cos(ang) * 0.42, math.sin(ang) * 0.42, 0.0)], 0.03, steel, segs=7)
    b.cyl(0, 0, 0.30, 0.32, 0.32, 0.04, steel, verts=12)
    # Two small rear wheels
    for wy in (-0.28, 0.28):
        b.cyl(0.42, wy, 0.10, 0.10, 0.10, 0.05, black, verts=10, rot=(math.pi * 0.5, 0, 0))
    # Kettle bowl (inverted hemisphere)
    b.sphere(0, 0, 0.88, 0.46, 0.46, 0.32, black, u=16, v=9, half=True, rot=(math.pi, 0, 0))
    # Glowing red-orange coals inside
    b.cyl(0, 0, 0.84, 0.34, 0.34, 0.08, coal, verts=12)
    for k in range(5):
        a = 2.0 * math.pi * k / 5.0
        b.sphere(math.cos(a) * 0.16, math.sin(a) * 0.16, 0.88, 0.08, 0.08, 0.05, coal, u=7, v=5)
    # Stainless steel grill grate bars
    b.torus(0, 0, 0.90, 0.44, 0.018, steel, major_seg=18, minor_seg=6)
    for gx in (-0.30, -0.15, 0.0, 0.15, 0.30):
        half_l = math.sqrt(max(0.01, 0.43 * 0.43 - gx * gx)) * 2.0
        b.cyl(gx, 0, 0.90, 0.012, 0.012, half_l, steel, verts=6, rot=(math.pi * 0.5, 0, 0))
    # Side wooden handle
    b.box(0.54, 0, 0.84, 0.18, 0.22, 0.05, wood, bevel=0.01)
    b.export(os.path.join(TRANSIT_OUT, "bbq_grill.glb"))


# ==============================================================================
# MASTER DISPATCH
# ==============================================================================

ALL_BUILDERS = {
    # A) 20 Special Buildings (Batch B)
    "therme_erding": build_therme_erding,
    "christiane": build_christiane,
    "hunding": build_hunding,
    "ayahuasca": build_ayahuasca,
    "schmuggel_bucht": build_schmuggel_bucht,
    "airport_muc": build_airport_muc,
    "airport_ost": build_airport_ost,
    "airport_sued": build_airport_sued,
    "absteige_ost": build_absteige_ost,
    "airbnb_glockenbach": build_airbnb_glockenbach,
    "airbnb_sued": build_airbnb_sued,
    "spielplatz_westpark": build_spielplatz_westpark,
    "spielplatz_bogenhausen": build_spielplatz_bogenhausen,
    "spielplatz_sued": build_spielplatz_sued,
    "strand_waffen": build_strand_waffen,
    "lotus_bistro": build_lotus_bistro,
    "atelier_rahmen": build_atelier_rahmen,
    "casa_nata": build_casa_nata,
    "helmut_huette": build_helmut_huette,
    "werner_hof": build_werner_hof,
    # B) 10 Panoramic Landmarks
    "frauenkirche": build_frauenkirche,
    "olympiaturm": build_olympiaturm,
    "siegestor": build_siegestor,
    "allianz_arena": build_allianz_arena,
    "bmw_tower": build_bmw_tower,
    "deutsches_museum": build_deutsches_museum,
    "swm_heizkraftwerk": build_swm_heizkraftwerk,
    "heidelberger_schloss": build_heidelberger_schloss,
    "rathaus_deggendorf": build_rathaus_deggendorf,
    "barranco_sea_arch": build_barranco_sea_arch,
    # D) 5 Transit & Interactive Street Props
    "sbahn_munich": build_sbahn_munich,
    "ubahn_portal": build_ubahn_portal,
    "travel_jet": build_travel_jet,
    "vending_machine": build_vending_machine,
    "bbq_grill": build_bbq_grill,
}


def main():
    only = None
    if "--only" in sys.argv:
        idx = sys.argv.index("--only")
        if idx + 1 < len(sys.argv):
            only = set(x.strip() for x in sys.argv[idx + 1].split(",") if x.strip())

    print("=== Project Love Fighter v3.5.0 — Subagent C GLB Builder ===")
    if only is None or any(k in only for k in (
        "house_munich_1", "house_munich_2", "house_munich_3", "house_row_altbau_1",
        "house_row_altbau_2", "house_heidelberg", "house_wald_chalet", "house_algarve_villa",
    )):
        print("-- Building 8 Regional Houses & Row Homes --")
        build_all_houses()

    print("-- Building Special Buildings, Landmarks & Transit --")
    for name, fn in ALL_BUILDERS.items():
        if only is not None and name not in only:
            continue
        fn()
    print("=== DONE ===")


if __name__ == "__main__":
    main()
