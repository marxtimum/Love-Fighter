#!/usr/bin/env python3
"""
Project Love Fighter v3.5.0 — Subagent B
Builds 21 bespoke, high-detail, Palworld Stylized Daylight 3D Blender 4.0 GLB Special Buildings
in `public/assets/models/special_buildings/`.

Coordinate Contract:
  - Blender Z-up -> glTF `export_yup=True` maps Blender +Z -> Three +Y, Blender -Y -> Three +Z.
  - Every building's FRONT ENTRANCE faces Blender -Y (Three.js +Z).
  - Ground contact at Blender z = 0 (Three.js y = 0).
  - Horizontally centered around (0, 0).
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

REPO_ROOT = "/home/antigravity/project-love-fighter"
OUT_DIR = os.path.join(REPO_ROOT, "public", "assets", "models", "special_buildings")
os.makedirs(OUT_DIR, exist_ok=True)

_MAT_CACHE = {}


# ==============================================================================
# SCENE & EXPORT HELPERS
# ==============================================================================

def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = "METRIC"
    _MAT_CACHE.clear()


def hex_to_linear(hex_col):
    c = hex_col.lstrip("#")
    if len(c) == 3:
        c = "".join(ch * 2 for ch in c)
    rgb = []
    for i in (0, 2, 4):
        v = int(c[i : i + 2], 16) / 255.0
        rgb.append(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4)
    return tuple(rgb)


def get_mat(name, hex_col, roughness=0.8, metallic=0.0, alpha=1.0,
            emission_hex=None, emission_strength=0.0, coat=0.0):
    key = (name, hex_col, round(roughness, 3), round(metallic, 3), round(alpha, 3),
           emission_hex, round(emission_strength, 3), round(coat, 3))
    if key in _MAT_CACHE:
        return _MAT_CACHE[key]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    rgb = hex_to_linear(hex_col)
    bsdf.inputs["Base Color"].default_value = (*rgb, alpha)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if alpha < 0.999:
        if "Alpha" in bsdf.inputs:
            bsdf.inputs["Alpha"].default_value = alpha
        if hasattr(mat, "blend_method"):
            mat.blend_method = "BLEND"
        if hasattr(mat, "shadow_method"):
            mat.shadow_method = "NONE"
    if coat > 0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    if emission_hex and emission_strength > 0 and "Emission Color" in bsdf.inputs:
        ergb = hex_to_linear(emission_hex)
        bsdf.inputs["Emission Color"].default_value = (*ergb, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    _MAT_CACHE[key] = mat
    return mat


def mat_plaster(name, hex_col, rough=0.82):
    return get_mat(name, hex_col, roughness=rough, metallic=0.0)


def mat_wood(name, hex_col, rough=0.78):
    return get_mat(name, hex_col, roughness=rough, metallic=0.0)


def mat_stone(name, hex_col, rough=0.85):
    return get_mat(name, hex_col, roughness=rough, metallic=0.0)


def mat_roof(name, hex_col, rough=0.72):
    return get_mat(name, hex_col, roughness=rough, metallic=0.04)


def mat_foliage(name, hex_col, rough=0.84):
    return get_mat(name, hex_col, roughness=rough, metallic=0.0)


def mat_glass(name, hex_col="#2c4e66", rough=0.16, metallic=0.22, alpha=1.0,
              emission_hex=None, emission_strength=0.0):
    return get_mat(name, hex_col, roughness=rough, metallic=metallic, alpha=alpha,
                   emission_hex=emission_hex, emission_strength=emission_strength, coat=0.6)


def mat_metal(name, hex_col, rough=0.26, metallic=0.78):
    return get_mat(name, hex_col, roughness=rough, metallic=metallic, coat=0.25)


def mat_glow(name, hex_col, strength=2.2, rough=0.22):
    return get_mat(name, hex_col, roughness=rough, metallic=0.05,
                   emission_hex=hex_col, emission_strength=strength)


def _link_obj(name, mesh, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, parent=None):
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rot
    if mat is not None:
        obj.data.materials.append(mat)
    if parent is not None:
        obj.parent = parent
    return obj


def _finalize_bm(bm, bevel=0.0, segs=1, shade_smooth=False):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel > 1e-4 and len(bm.edges) > 0:
        bmesh.ops.bevel(
            bm,
            geom=list(bm.edges),
            offset=bevel,
            offset_type="OFFSET",
            segments=segs,
            profile=0.5,
            affect="EDGES",
            clamp_overlap=True,
        )
    mesh = bpy.data.meshes.new("mesh")
    bm.to_mesh(mesh)
    bm.free()
    if shade_smooth:
        for p in mesh.polygons:
            p.use_smooth = True
    return mesh


def add_box(name, size, loc, mat, rot=(0, 0, 0), bevel=0.0, segs=1, parent=None):
    sx, sy, sz = size
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Diagonal((sx, sy, sz, 1.0)))
    mesh = _finalize_bm(bm, bevel=bevel, segs=segs, shade_smooth=False)
    return _link_obj(name, mesh, loc=loc, rot=rot, mat=mat, parent=parent)


def add_cyl(name, r, h, loc, mat, verts=12, rot=(0, 0, 0), r_top=None,
            parent=None, smooth=True):
    rt = r if r_top is None else r_top
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=verts,
        radius1=r,
        radius2=rt,
        depth=h,
    )
    mesh = _finalize_bm(bm, shade_smooth=smooth)
    return _link_obj(name, mesh, loc=loc, rot=rot, mat=mat, parent=parent)


def add_sphere(name, r, loc, mat, segs=10, rings=7, scale=(1, 1, 1),
               parent=None, smooth=True):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=r)
    if scale != (1, 1, 1):
        bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
    mesh = _finalize_bm(bm, shade_smooth=smooth)
    return _link_obj(name, mesh, loc=loc, mat=mat, parent=parent)


def add_ico(name, r, loc, mat, subdiv=1, scale=(1, 1, 1), rot=(0, 0, 0), parent=None):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=r)
    if scale != (1, 1, 1):
        bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
    mesh = _finalize_bm(bm, shade_smooth=False)
    return _link_obj(name, mesh, loc=loc, rot=rot, mat=mat, parent=parent)


def add_torus(name, major_r, minor_r, loc, mat, major_seg=18, minor_seg=6,
              rot=(0, 0, 0), parent=None, smooth=True):
    bm = bmesh.new()
    verts_grid = []
    for i in range(major_seg):
        theta = 2.0 * math.pi * i / major_seg
        ct, st = math.cos(theta), math.sin(theta)
        ring = []
        for j in range(minor_seg):
            phi = 2.0 * math.pi * j / minor_seg
            cp, sp = math.cos(phi), math.sin(phi)
            x = (major_r + minor_r * cp) * ct
            y = (major_r + minor_r * cp) * st
            z = minor_r * sp
            ring.append(bm.verts.new((x, y, z)))
        verts_grid.append(ring)
    for i in range(major_seg):
        ni = (i + 1) % major_seg
        for j in range(minor_seg):
            nj = (j + 1) % minor_seg
            bm.faces.new((
                verts_grid[i][j],
                verts_grid[ni][j],
                verts_grid[ni][nj],
                verts_grid[i][nj],
            ))
    mesh = _finalize_bm(bm, shade_smooth=smooth)
    return _link_obj(name, mesh, loc=loc, rot=rot, mat=mat, parent=parent)


def add_half_arch(name, major_r, minor_r, loc, mat, rot_z=0.0, segs=12,
                  minor_seg=6, parent=None, smooth=True):
    """Top semicircle arch ring in local X-Z plane (Z >= 0), facing -Y before rot_z."""
    bm = bmesh.new()
    rings = []
    for i in range(segs + 1):
        theta = math.pi * (i / segs)
        ct, st = math.cos(theta), math.sin(theta)
        ring = []
        for j in range(minor_seg):
            phi = 2.0 * math.pi * j / minor_seg
            cp, sp = math.cos(phi), math.sin(phi)
            x = (major_r + minor_r * cp) * ct
            z = (major_r + minor_r * cp) * st
            y = minor_r * sp
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)
    for i in range(segs):
        for j in range(minor_seg):
            nj = (j + 1) % minor_seg
            bm.faces.new((rings[i][j], rings[i + 1][j], rings[i + 1][nj], rings[i][nj]))
    # Cap both arch ends
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    mesh = _finalize_bm(bm, shade_smooth=smooth)
    return _link_obj(name, mesh, loc=loc, rot=(0, 0, rot_z), mat=mat, parent=parent)


def add_half_disc(name, r, thick, loc, mat, rot_z=0.0, segs=12, parent=None):
    """Top semicircle solid pane in local X-Z plane (Z >= 0), extruded along Y."""
    bm = bmesh.new()
    hy = thick * 0.5
    c_f = bm.verts.new((0, -hy, 0))
    c_b = bm.verts.new((0, hy, 0))
    vf, vb = [], []
    for i in range(segs + 1):
        theta = math.pi * (i / segs)
        x, z = math.cos(theta) * r, math.sin(theta) * r
        vf.append(bm.verts.new((x, -hy, z)))
        vb.append(bm.verts.new((x, hy, z)))
    for i in range(segs):
        bm.faces.new((c_f, vf[i], vf[i + 1]))
        bm.faces.new((c_b, vb[i + 1], vb[i]))
        bm.faces.new((vf[i], vb[i], vb[i + 1], vf[i + 1]))
    bm.faces.new((vf[0], vf[-1], vb[-1], vb[0]))
    mesh = _finalize_bm(bm, shade_smooth=False)
    return _link_obj(name, mesh, loc=loc, rot=(0, 0, rot_z), mat=mat, parent=parent)


def add_rod(name, p1, p2, r, mat, verts=8, parent=None, smooth=True):
    v1 = Vector(p1)
    v2 = Vector(p2)
    diff = v2 - v1
    length = diff.length
    if length < 1e-5:
        return None
    mid = (v1 + v2) * 0.5
    quat = Vector((0, 0, 1)).rotation_difference(diff.normalized())
    return add_cyl(name, r, length, mid, mat, verts=verts,
                   rot=quat.to_euler(), parent=parent, smooth=smooth)


def add_prism_xy(name, pts_2d, z0, z1, mat, bevel=0.0, parent=None):
    bm = bmesh.new()
    bot = [bm.verts.new((p[0], p[1], z0)) for p in pts_2d]
    top = [bm.verts.new((p[0], p[1], z1)) for p in pts_2d]
    bm.faces.new(list(reversed(bot)))
    bm.faces.new(top)
    n = len(pts_2d)
    for i in range(n):
        ni = (i + 1) % n
        bm.faces.new((bot[i], bot[ni], top[ni], top[i]))
    mesh = _finalize_bm(bm, bevel=bevel, segs=1, shade_smooth=False)
    return _link_obj(name, mesh, mat=mat, parent=parent)


def add_gable_wall_x(name, x_pos, y_half, z_base, z_peak, thick, mat, parent=None):
    """Triangular gable fill standing at x_pos, spanning [-y_half, +y_half]."""
    bm = bmesh.new()
    x0 = x_pos - thick * 0.5
    x1 = x_pos + thick * 0.5
    v = [
        bm.verts.new((x0, -y_half, z_base)),
        bm.verts.new((x0, y_half, z_base)),
        bm.verts.new((x0, 0.0, z_peak)),
        bm.verts.new((x1, -y_half, z_base)),
        bm.verts.new((x1, y_half, z_base)),
        bm.verts.new((x1, 0.0, z_peak)),
    ]
    bm.faces.new((v[0], v[2], v[1]))
    bm.faces.new((v[3], v[4], v[5]))
    bm.faces.new((v[0], v[1], v[4], v[3]))
    bm.faces.new((v[0], v[3], v[5], v[2]))
    bm.faces.new((v[1], v[2], v[5], v[4]))
    mesh = _finalize_bm(bm, bevel=0.0, shade_smooth=False)
    return _link_obj(name, mesh, mat=mat, parent=parent)


def add_gable_roof(name, width_x, depth_y, z_eave, z_peak, loc_xy,
                   mat_wall, mat_roof, eave_x=0.35, eave_y=0.4, thick=0.18,
                   mat_trim=None, ridge_axis="X", parent=None):
    """Gable roof with triangular wall fills, overhanging roof slopes & ridge cap."""
    lx, ly = loc_xy
    objs = []
    if ridge_axis == "X":
        hx = width_x * 0.5
        hy = depth_y * 0.5
        # Triangular end walls
        for sgn, nm in ((-1, "L"), (1, "R")):
            objs.append(add_gable_wall_x(
                f"{name}_gable_{nm}", lx + sgn * (hx - 0.12), hy, z_eave, z_peak, 0.24, mat_wall, parent=parent
            ))
        # Two sloped roof slabs
        run = hy + eave_y
        slope_rise = z_peak - z_eave
        # Compute rise proportional to extended run
        ext_z_eave = z_peak - slope_rise * (run / hy)
        slope_len = math.hypot(run, z_peak - ext_z_eave)
        angle = math.atan2(z_peak - ext_z_eave, run)
        for sgn, nm in ((-1, "F"), (1, "B")):
            cy = ly + sgn * run * 0.5
            cz = (z_peak + ext_z_eave) * 0.5 + thick * 0.45
            rot_x = -sgn * angle
            objs.append(add_box(
                f"{name}_slope_{nm}",
                (width_x + 2 * eave_x, slope_len + 0.08, thick),
                (lx, cy, cz),
                mat_roof,
                rot=(rot_x, 0, 0),
                bevel=0.02,
                parent=parent,
            ))
        # Ridge cap
        objs.append(add_box(
            f"{name}_ridge",
            (width_x + 2 * eave_x + 0.08, 0.24, 0.16),
            (lx, ly, z_peak + thick * 0.72),
            mat_trim or mat_roof,
            bevel=0.02,
            parent=parent,
        ))
    else:
        # Ridge along Y (front gable faces -Y)
        hx = width_x * 0.5
        hy = depth_y * 0.5
        for sgn, nm in ((-1, "F"), (1, "B")):
            bm = bmesh.new()
            y0 = ly + sgn * (hy - 0.12) - 0.12
            y1 = ly + sgn * (hy - 0.12) + 0.12
            v = [
                bm.verts.new((lx - hx, y0, z_base := z_eave)),
                bm.verts.new((lx + hx, y0, z_base)),
                bm.verts.new((lx, y0, z_peak)),
                bm.verts.new((lx - hx, y1, z_base)),
                bm.verts.new((lx + hx, y1, z_base)),
                bm.verts.new((lx, y1, z_peak)),
            ]
            bm.faces.new((v[0], v[1], v[2]))
            bm.faces.new((v[3], v[5], v[4]))
            bm.faces.new((v[0], v[3], v[4], v[1]))
            bm.faces.new((v[0], v[2], v[5], v[3]))
            bm.faces.new((v[1], v[4], v[5], v[2]))
            objs.append(_link_obj(f"{name}_gable_{nm}", _finalize_bm(bm), mat=mat_wall, parent=parent))
        run = hx + eave_x
        ext_z_eave = z_peak - (z_peak - z_eave) * (run / hx)
        slope_len = math.hypot(run, z_peak - ext_z_eave)
        angle = math.atan2(z_peak - ext_z_eave, run)
        for sgn, nm in ((-1, "L"), (1, "R")):
            cx = lx + sgn * run * 0.5
            cz = (z_peak + ext_z_eave) * 0.5 + thick * 0.45
            rot_y = sgn * angle
            objs.append(add_box(
                f"{name}_slope_{nm}",
                (slope_len + 0.08, depth_y + 2 * eave_y, thick),
                (cx, ly, cz),
                mat_roof,
                rot=(0, rot_y, 0),
                bevel=0.02,
                parent=parent,
            ))
        objs.append(add_box(
            f"{name}_ridge",
            (0.24, depth_y + 2 * eave_y + 0.08, 0.16),
            (lx, ly, z_peak + thick * 0.72),
            mat_trim or mat_roof,
            bevel=0.02,
            parent=parent,
        ))
    return objs


def add_hip_roof(name, width_x, depth_y, z_eave, z_peak, loc_xy, mat_roof,
                 eave=0.45, mat_trim=None, parent=None):
    lx, ly = loc_xy
    hx = width_x * 0.5 + eave
    hy = depth_y * 0.5 + eave
    rx = max(0.2, hx - hy * 0.75) if hx >= hy else 0.0
    ry = max(0.2, hy - hx * 0.75) if hy > hx else 0.0
    bm = bmesh.new()
    b0 = bm.verts.new((lx - hx, ly - hy, z_eave))
    b1 = bm.verts.new((lx + hx, ly - hy, z_eave))
    b2 = bm.verts.new((lx + hx, ly + hy, z_eave))
    b3 = bm.verts.new((lx - hx, ly + hy, z_eave))
    if rx >= ry:
        t0 = bm.verts.new((lx - rx, ly, z_peak))
        t1 = bm.verts.new((lx + rx, ly, z_peak))
        bm.faces.new((b0, b1, t1, t0))
        bm.faces.new((b1, b2, t1))
        bm.faces.new((b2, b3, t0, t1))
        bm.faces.new((b3, b0, t0))
        bm.faces.new((b3, b2, b1, b0))
    else:
        t0 = bm.verts.new((lx, ly - ry, z_peak))
        t1 = bm.verts.new((lx, ly + ry, z_peak))
        bm.faces.new((b0, b1, t0))
        bm.faces.new((b1, b2, t1, t0))
        bm.faces.new((b2, b3, t1))
        bm.faces.new((b3, b0, t0, t1))
        bm.faces.new((b3, b2, b1, b0))
    obj = _link_obj(name, _finalize_bm(bm, bevel=0.02), mat=mat_roof, parent=parent)
    if mat_trim:
        add_box(f"{name}_fascia", (hx * 2 + 0.08, hy * 2 + 0.08, 0.14),
                (lx, ly, z_eave + 0.04), mat_trim, bevel=0.01, parent=parent)
    return obj


# ==============================================================================
# ARCHITECTURAL COMPONENT HELPERS (WINDOWS, DOORS, AWNINGS, PROPS)
# ==============================================================================

def _face_basis(face):
    """Returns (normal_vec, right_vec, rot_z) for wall faces -Y, +Y, -X, +X."""
    if face == "-Y":
        return Vector((0, -1, 0)), Vector((1, 0, 0)), 0.0
    if face == "+Y":
        return Vector((0, 1, 0)), Vector((-1, 0, 0)), math.pi
    if face == "-X":
        return Vector((-1, 0, 0)), Vector((0, -1, 0)), -math.pi * 0.5
    if face == "+X":
        return Vector((1, 0, 0)), Vector((0, 1, 0)), math.pi * 0.5
    raise ValueError(f"Unknown face {face}")


def add_window(name, w, h, loc, face="-Y", frame_mat=None, glass_mat=None,
               sash_mat=None, sill_mat=None, cols=1, rows=1, frame_w=0.075,
               frame_d=0.14, shutters_mat=None, flowerbox=False, barred=False,
               arched=False, parent=None):
    """Real 3D recessed window: tinted glass behind extruded frame, mullions, sill & extras."""
    n, r, rz = _face_basis(face)
    up = Vector((0, 0, 1))
    base = Vector(loc)
    rot = (0, 0, rz)
    f_mat = frame_mat or mat_metal("win_frame", "#e5e7eb", rough=0.38, metallic=0.1)
    g_mat = glass_mat or mat_glass("win_glass", "#2b4e68")
    m_mat = sash_mat or f_mat

    # Recessed glass panel (flush or slightly proud of wall face so no z-fighting)
    add_box(f"{name}_glass", (w - frame_w * 0.6, 0.04, h - frame_w * 0.6),
            base + n * 0.025, g_mat, rot=rot, parent=parent)

    # Outer 3D frame bars (protrude outward)
    d = frame_d
    fc = base + n * (d * 0.48)
    # Left & Right jambs
    add_box(f"{name}_fl", (frame_w, d, h), fc - r * (w * 0.5 - frame_w * 0.5), f_mat, rot=rot, parent=parent)
    add_box(f"{name}_fr", (frame_w, d, h), fc + r * (w * 0.5 - frame_w * 0.5), f_mat, rot=rot, parent=parent)
    # Bottom rail & Top lintel
    add_box(f"{name}_fb", (w, d, frame_w), fc - up * (h * 0.5 - frame_w * 0.5), f_mat, rot=rot, parent=parent)
    add_box(f"{name}_ft", (w + 0.04, d + 0.02, frame_w * 1.1), fc + up * (h * 0.5 - frame_w * 0.5), f_mat, rot=rot, parent=parent)

    # Mullions
    inner_w = w - frame_w * 2
    inner_h = h - frame_w * 2
    for c in range(1, cols):
        ox = -inner_w * 0.5 + inner_w * (c / cols)
        add_box(f"{name}_mc{c}", (frame_w * 0.65, d * 0.85, inner_h + 0.02),
                base + n * (d * 0.40) + r * ox, m_mat, rot=rot, parent=parent)
    for row in range(1, rows):
        oz = -inner_h * 0.5 + inner_h * (row / rows)
        add_box(f"{name}_mr{row}", (inner_w + 0.02, d * 0.85, frame_w * 0.65),
                base + n * (d * 0.40) + up * oz, m_mat, rot=rot, parent=parent)

    # Arched cap (true top semicircle)
    if arched:
        ar = w * 0.5
        add_half_disc(f"{name}_arch_g", ar - frame_w * 0.35, 0.05,
                      base + n * 0.025 + up * (h * 0.5 - 0.02), g_mat,
                      rot_z=rz, segs=12, parent=parent)
        add_half_arch(f"{name}_arch_f", ar - frame_w * 0.35, frame_w * 0.62,
                      base + n * (d * 0.45) + up * (h * 0.5 - 0.02), f_mat,
                      rot_z=rz, segs=12, minor_seg=6, parent=parent)

    # Sill
    s_mat = sill_mat or mat_stone("sill_stone", "#8c8e8a", rough=0.8)
    add_box(f"{name}_sill", (w + 0.14, d + 0.10, 0.07),
            base + n * (d * 0.58) - up * (h * 0.5 + 0.025), s_mat, rot=rot, bevel=0.01, parent=parent)

    # Optional shutters
    if shutters_mat:
        sw = min(0.42, w * 0.38)
        for sgn in (-1, 1):
            add_box(f"{name}_sh{sgn}", (sw, 0.06, h - 0.04),
                    base + n * 0.08 + r * sgn * (w * 0.5 + sw * 0.5 + 0.04),
                    shutters_mat, rot=rot, bevel=0.01, parent=parent)

    # Optional terracotta flower box
    if flowerbox:
        tc_mat = mat_roof("fb_terra", "#b55a3c", rough=0.82)
        gr_mat = mat_foliage("fb_leaf", "#4d7c32")
        fl_mat = mat_plaster("fb_flower", "#e14a5c", rough=0.72)
        fb_pos = base + n * (d + 0.12) - up * (h * 0.5 - 0.06)
        add_box(f"{name}_fbox", (w * 0.92, 0.22, 0.18), fb_pos, tc_mat, rot=rot, bevel=0.015, parent=parent)
        add_box(f"{name}_fsoil", (w * 0.86, 0.18, 0.10), fb_pos + up * 0.11, gr_mat, rot=rot, parent=parent)
        for fi in (-0.28, 0.0, 0.28):
            add_ico(f"{name}_fl{fi}", 0.08, fb_pos + r * (w * fi) + up * 0.18, fl_mat, subdiv=1, parent=parent)

    # Optional security bars
    if barred:
        bar_mat = mat_metal("wrought_iron", "#23272e", rough=0.45, metallic=0.82)
        nb = max(3, int(w / 0.28))
        for i in range(nb):
            ox = -w * 0.42 + w * 0.84 * (i / max(1, nb - 1))
            add_cyl(f"{name}_bar{i}", 0.022, h - 0.06,
                    base + n * (d + 0.06) + r * ox, bar_mat, verts=6, parent=parent)
        for oz in (-h * 0.22, h * 0.22):
            add_box(f"{name}_hb{oz}", (w - 0.04, 0.035, 0.035),
                    base + n * (d + 0.06) + up * oz, bar_mat, rot=rot, parent=parent)


def add_door(name, w, h, loc, face="-Y", frame_mat=None, leaf_mat=None,
             glass_mat=None, handle_mat=None, double=False, arched=False,
             glass_strip=False, step_mat=None, canopy_mat=None, canopy_depth=0.95,
             parent=None):
    n, r, rz = _face_basis(face)
    up = Vector((0, 0, 1))
    base = Vector(loc)  # center-bottom at base.z!
    mid = base + up * (h * 0.5)
    rot = (0, 0, rz)
    f_mat = frame_mat or mat_stone("door_frame", "#d1d5db", rough=0.7)
    l_mat = leaf_mat or mat_wood("door_leaf", "#7c4a2d")
    h_mat = handle_mat or mat_metal("door_brass", "#d4af37", rough=0.22, metallic=0.9)

    # Frame
    d = 0.18
    fw = 0.10
    add_box(f"{name}_fl", (fw, d, h), mid + n * (d * 0.45) - r * (w * 0.5 + fw * 0.3), f_mat, rot=rot, parent=parent)
    add_box(f"{name}_fr", (fw, d, h), mid + n * (d * 0.45) + r * (w * 0.5 + fw * 0.3), f_mat, rot=rot, parent=parent)
    add_box(f"{name}_ft", (w + fw * 1.6, d + 0.03, fw * 1.1), base + up * (h + fw * 0.3) + n * (d * 0.48), f_mat, rot=rot, parent=parent)

    # Leaf
    add_box(f"{name}_leaf", (w, 0.08, h), mid + n * 0.04, l_mat, rot=rot, bevel=0.015, parent=parent)
    if double:
        add_box(f"{name}_seam", (0.04, 0.09, h - 0.06), mid + n * 0.05, f_mat, rot=rot, parent=parent)
        for sgn in (-1, 1):
            add_cyl(f"{name}_hdl{sgn}", 0.028, 0.22, mid + n * 0.11 + r * (sgn * 0.14) - up * 0.08,
                    h_mat, verts=8, parent=parent)
    else:
        add_cyl(f"{name}_hdl", 0.028, 0.16, mid + n * 0.11 + r * (w * 0.34) - up * 0.12,
                h_mat, verts=8, parent=parent)

    if glass_strip:
        gm = glass_mat or mat_glass("door_glass", "#1e3a4c")
        add_box(f"{name}_gstrip", (w * 0.22, 0.06, h * 0.52),
                mid + n * 0.07 + r * (w * 0.20) + up * (h * 0.08), gm, rot=rot, parent=parent)
        add_box(f"{name}_gframe", (w * 0.28, 0.05, h * 0.56),
                mid + n * 0.055 + r * (w * 0.20) + up * (h * 0.08), f_mat, rot=rot, parent=parent)

    if arched:
        ar = w * 0.52
        gm = glass_mat or mat_glass("door_arch_glass", "#1f3a52")
        add_half_disc(f"{name}_arch_g", ar, 0.07, base + up * h + n * 0.04, gm,
                      rot_z=rz, segs=12, parent=parent)
        add_half_arch(f"{name}_arch_f", ar + 0.02, 0.065, base + up * h + n * 0.10, f_mat,
                      rot_z=rz, segs=12, minor_seg=6, parent=parent)

    if step_mat:
        add_box(f"{name}_step", (w + 0.65, 0.85, 0.14), base + n * 0.42 + up * 0.07,
                step_mat, rot=rot, bevel=0.015, parent=parent)

    if canopy_mat:
        add_box(f"{name}_canopy", (w + 0.85, canopy_depth, 0.12),
                base + up * (h + 0.26) + n * (canopy_depth * 0.5 + 0.04),
                canopy_mat, rot=rot, bevel=0.02, parent=parent)


def add_awning(name, w, d, loc, face="-Y", mat_a=None, mat_b=None,
               stripes=7, drop=0.42, slope_deg=24, parent=None):
    n, r, rz = _face_basis(face)
    up = Vector((0, 0, 1))
    base = Vector(loc)
    sw = w / stripes
    slope_rad = math.radians(slope_deg)
    for i in range(stripes):
        ox = -w * 0.5 + sw * (i + 0.5)
        m = mat_a if i % 2 == 0 else mat_b
        p = base + r * ox + n * (d * 0.5) - up * (d * 0.5 * math.sin(slope_rad))
        # Rotate pitch around local X axis
        rot = Euler((slope_rad, 0, rz), "XYZ")
        add_box(f"{name}_s{i}", (sw + 0.004, d, 0.06), p, m, rot=rot, parent=parent)
        # Scalloped front valance
        vp = base + r * ox + n * (d * math.cos(slope_rad)) - up * (d * math.sin(slope_rad) + drop * 0.42)
        add_box(f"{name}_v{i}", (sw + 0.004, 0.05, drop * 0.7), vp, m, rot=(0, 0, rz), parent=parent)
        add_cyl(f"{name}_sc{i}", sw * 0.48, 0.05, vp - up * (drop * 0.34), m,
                verts=8, rot=(math.pi * 0.5, 0, rz), parent=parent)


def add_tree(name, loc, h=5.0, trunk_mat=None, leaf_mat=None, leaf_mat2=None,
             style="round", parent=None):
    lx, ly, lz = loc
    tm = trunk_mat or mat_wood("bark", "#6b4c35", rough=0.88)
    lm1 = leaf_mat or mat_foliage("leaf_main", "#4e8a3a")
    lm2 = leaf_mat2 or mat_foliage("leaf_alt", "#69a844")
    if style == "birch":
        tm = mat_wood("birch_bark", "#dfd9cc", rough=0.82)
        add_cyl(f"{name}_tr", 0.14, h * 0.72, (lx, ly, lz + h * 0.36), tm, verts=8, r_top=0.08, parent=parent)
        add_ico(f"{name}_c1", h * 0.25, (lx, ly, lz + h * 0.72), lm1, subdiv=2, scale=(1.0, 0.95, 1.15), parent=parent)
        add_ico(f"{name}_c2", h * 0.19, (lx + 0.42, ly - 0.18, lz + h * 0.80), lm2, subdiv=1, parent=parent)
        add_ico(f"{name}_c3", h * 0.17, (lx - 0.38, ly + 0.22, lz + h * 0.68), lm2, subdiv=1, parent=parent)
    elif style == "palm":
        add_cyl(f"{name}_tr", 0.16, h * 0.78, (lx, ly, lz + h * 0.39), tm, verts=7, r_top=0.09, parent=parent)
        top = Vector((lx, ly, lz + h * 0.78))
        for i in range(6):
            ang = i * (2.0 * math.pi / 6.0)
            p2 = top + Vector((math.cos(ang) * 1.15, math.sin(ang) * 1.15, -0.25))
            add_box(f"{name}_fr{i}", (1.1, 0.32, 0.08),
                    (top + p2) * 0.5 + Vector((0, 0, 0.15)), lm1 if i % 2 == 0 else lm2,
                    rot=(0, 0.28, ang), parent=parent)
    else:
        tr_h = h * 0.48
        add_cyl(f"{name}_tr", 0.18, tr_h, (lx, ly, lz + tr_h * 0.5), tm, verts=8, r_top=0.10, parent=parent)
        add_ico(f"{name}_c1", h * 0.30, (lx, ly, lz + h * 0.66), lm1, subdiv=2, scale=(1.1, 1.0, 0.95), parent=parent)
        add_ico(f"{name}_c2", h * 0.22, (lx + h * 0.16, ly - h * 0.08, lz + h * 0.74), lm2, subdiv=1, parent=parent)
        add_ico(f"{name}_c3", h * 0.21, (lx - h * 0.15, ly + h * 0.10, lz + h * 0.60), lm2, subdiv=1, parent=parent)
        add_ico(f"{name}_c4", h * 0.18, (lx + 0.05, ly + 0.12, lz + h * 0.86), lm1, subdiv=1, parent=parent)


def add_hedge(name, size, loc, mat=None, parent=None):
    hm = mat or mat_foliage("privet_hedge", "#49732e", rough=0.86)
    return add_box(name, size, loc, hm, bevel=min(size[0], size[1], size[2]) * 0.26, segs=2, parent=parent)


def add_bicycle(name, loc, rot_z=0.0, frame_mat=None, tire_mat=None, parent=None):
    bx, by, bz = loc
    fm = frame_mat or mat_metal("bike_frame", "#1f2937", rough=0.35, metallic=0.75)
    tm = tire_mat or mat_plaster("bike_tire", "#1a1d21", rough=0.85)
    root = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(root)
    root.location = (bx, by, bz)
    root.rotation_euler = (0, 0, rot_z)
    if parent:
        root.parent = parent
    wr = 0.31
    for ox in (-0.48, 0.48):
        add_torus(f"{name}_wh{ox}", wr, 0.032, (ox, 0, wr), tm,
                  major_seg=14, minor_seg=5, rot=(math.pi * 0.5, 0, 0), parent=root)
    add_rod(f"{name}_f1", (-0.48, 0, wr), (0.0, 0, wr), 0.022, fm, verts=6, parent=root)
    add_rod(f"{name}_f2", (0.0, 0, wr), (-0.12, 0, 0.84), 0.022, fm, verts=6, parent=root)
    add_rod(f"{name}_f3", (-0.48, 0, wr), (-0.12, 0, 0.72), 0.020, fm, verts=6, parent=root)
    add_rod(f"{name}_f4", (-0.12, 0, 0.72), (0.36, 0, 0.76), 0.022, fm, verts=6, parent=root)
    add_rod(f"{name}_f5", (0.0, 0, wr), (0.36, 0, 0.76), 0.022, fm, verts=6, parent=root)
    add_rod(f"{name}_fk", (0.48, 0, wr), (0.32, 0, 0.94), 0.022, fm, verts=6, parent=root)
    add_rod(f"{name}_hb", (0.32, -0.22, 0.94), (0.32, 0.22, 0.94), 0.020, fm, verts=6, parent=root)
    add_box(f"{name}_sd", (0.20, 0.09, 0.045), (-0.14, 0, 0.86), tm, parent=root)
    return root


def add_bistro_table(name, loc, table_mat=None, leg_mat=None, umb_mat=None,
                     umb_mat2=None, chairs=True, parent=None):
    tx, ty, tz = loc
    tm = table_mat or mat_stone("marble_top", "#f1ede4", rough=0.35)
    lm = leg_mat or mat_metal("bistro_leg", "#26292e", rough=0.35, metallic=0.8)
    add_cyl(f"{name}_base", 0.28, 0.06, (tx, ty, tz + 0.03), lm, verts=10, parent=parent)
    add_cyl(f"{name}_pole", 0.04, 0.74, (tx, ty, tz + 0.39), lm, verts=8, parent=parent)
    add_cyl(f"{name}_top", 0.56, 0.055, (tx, ty, tz + 0.76), tm, verts=14, parent=parent)
    if chairs:
        ch_mat = mat_wood("cafe_chair", "#5c3b28")
        for sgn in (-1, 1):
            cx = tx + sgn * 0.72
            add_box(f"{name}_cs{sgn}", (0.42, 0.42, 0.05), (cx, ty, tz + 0.45), ch_mat, parent=parent)
            add_box(f"{name}_cb{sgn}", (0.05, 0.40, 0.42), (cx + sgn * 0.19, ty, tz + 0.66), ch_mat, parent=parent)
            for lx in (-0.15, 0.15):
                for ly in (-0.15, 0.15):
                    add_cyl(f"{name}_cl{sgn}_{lx}_{ly}", 0.02, 0.44, (cx + lx, ty + ly, tz + 0.22), lm, verts=6, parent=parent)
    if umb_mat:
        add_cyl(f"{name}_upole", 0.035, 2.35, (tx, ty, tz + 1.18), lm, verts=8, parent=parent)
        add_cyl(f"{name}_ucap", 1.32, 0.52, (tx, ty, tz + 2.45), umb_mat, verts=8, r_top=0.06, parent=parent)
        if umb_mat2:
            add_torus(f"{name}_uval", 1.28, 0.06, (tx, ty, tz + 2.20), umb_mat2, major_seg=8, minor_seg=5, parent=parent)


def add_barrel(name, loc, h=0.88, r=0.31, rot=(0, 0, 0), wood_mat=None, hoop_mat=None, parent=None):
    wm = wood_mat or mat_wood("oak_barrel", "#805030", rough=0.78)
    hm = hoop_mat or mat_metal("iron_hoop", "#2a2d33", rough=0.45, metallic=0.8)
    root = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(root)
    root.location = loc
    root.rotation_euler = rot
    if parent:
        root.parent = parent
    add_cyl(f"{name}_mid", r * 1.08, h * 0.52, (0, 0, 0), wm, verts=12, r_top=r * 1.08, parent=root)
    add_cyl(f"{name}_bot", r * 0.90, h * 0.26, (0, 0, -h * 0.37), wm, verts=12, r_top=r * 1.08, parent=root)
    add_cyl(f"{name}_top", r * 1.08, h * 0.26, (0, 0, h * 0.37), wm, verts=12, r_top=r * 0.90, parent=root)
    for oz in (-h * 0.30, h * 0.30):
        add_torus(f"{name}_hp{oz}", r * 1.04, 0.022, (0, 0, oz), hm, major_seg=12, minor_seg=5, parent=root)


def add_car_mini(name, loc, rot_z=0.0, body_mat=None, glass_mat=None, tire_mat=None,
                 parent=None):
    bm = body_mat or mat_metal("car_red", "#dc2626", rough=0.22, metallic=0.55)
    gm = glass_mat or mat_glass("car_glass", "#1e293b", rough=0.12, metallic=0.35)
    tm = tire_mat or mat_plaster("car_tire", "#1c1f24", rough=0.88)
    rm = mat_metal("car_rim", "#cbd5e1", rough=0.22, metallic=0.85)
    hl = mat_glow("car_hl", "#fef9c3", strength=1.5)
    root = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(root)
    root.location = loc
    root.rotation_euler = (0, 0, rot_z)
    if parent:
        root.parent = parent
    # Lower body (X = length ~3.9m, Y = width ~1.72m)
    add_box(f"{name}_chassis", (3.9, 1.72, 0.62), (0, 0, 0.54), bm, bevel=0.10, segs=2, parent=root)
    # Cabin greenhouse
    add_box(f"{name}_cabin", (1.95, 1.48, 0.52), (-0.18, 0, 1.02), gm, bevel=0.09, segs=2, parent=root)
    add_box(f"{name}_roof", (1.55, 1.42, 0.12), (-0.20, 0, 1.28), bm, bevel=0.04, parent=root)
    # Headlights
    for sy in (-0.56, 0.56):
        add_box(f"{name}_hl{sy}", (0.10, 0.30, 0.14), (1.94, sy, 0.60), hl, parent=root)
    # Wheels
    for wx in (-1.22, 1.22):
        for wy in (-0.86, 0.86):
            add_cyl(f"{name}_t{wx}_{wy}", 0.33, 0.24, (wx, wy, 0.33), tm,
                    verts=12, rot=(math.pi * 0.5, 0, 0), parent=root)
            add_cyl(f"{name}_r{wx}_{wy}", 0.19, 0.26, (wx, wy, 0.33), rm,
                    verts=8, rot=(math.pi * 0.5, 0, 0), parent=root)
    return root


# ==============================================================================
# OPTIMIZE, GROUND & EXPORT
# ==============================================================================

def _is_descendant_of(obj, ancestor_name):
    p = obj.parent
    while p is not None:
        if p.name == ancestor_name:
            return True
        p = p.parent
    return False


def _unparent_keep_transform(obj):
    if obj.parent is None:
        return
    mw = obj.matrix_world.copy()
    obj.parent = None
    obj.matrix_world = mw


def join_static_by_material(exclude_ancestor=None):
    """Unparents static meshes, bakes rotation/scale into vertices, and joins by material."""
    bpy.context.view_layer.update()
    static_meshes = []
    for obj in list(bpy.context.scene.objects):
        if obj.type != "MESH":
            continue
        if exclude_ancestor and (obj.name == exclude_ancestor or _is_descendant_of(obj, exclude_ancestor)):
            continue
        _unparent_keep_transform(obj)
        static_meshes.append(obj)

    # Remove orphaned empty roots (excluding animated ancestor)
    for obj in list(bpy.context.scene.objects):
        if obj.type == "EMPTY" and obj.name != exclude_ancestor and len(obj.children) == 0:
            bpy.data.objects.remove(obj, do_unlink=True)

    # Bake location/rotation/scale into all static mesh vertices so local axes == world axes!
    if static_meshes:
        bpy.ops.object.select_all(action="DESELECT")
        for o in static_meshes:
            o.select_set(True)
        bpy.context.view_layer.objects.active = static_meshes[0]
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    groups = {}
    for obj in static_meshes:
        if len(obj.data.materials) != 1 or obj.data.materials[0] is None:
            continue
        mat = obj.data.materials[0]
        groups.setdefault(mat.name, []).append(obj)

    for mat_name, objs in groups.items():
        if len(objs) < 2:
            objs[0].name = f"mat_{mat_name}"
            continue
        bpy.ops.object.select_all(action="DESELECT")
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.join()
        joined = bpy.context.view_layer.objects.active
        joined.name = f"mat_{mat_name}"


def join_children_by_material(parent_name):
    """For animated subtrees like spinWheel, bake local transforms into vertices & join by material."""
    parent = bpy.data.objects.get(parent_name)
    if not parent:
        return
    bpy.context.view_layer.update()
    children = [o for o in bpy.context.scene.objects if o.type == "MESH" and o.parent == parent]
    if not children:
        return
    # Bake each child's local matrix (relative to parent) directly into its mesh vertices
    for o in children:
        lm = o.matrix_local.copy()
        o.data.transform(lm)
        o.location = (0, 0, 0)
        o.rotation_euler = (0, 0, 0)
        o.scale = (1, 1, 1)
    bpy.context.view_layer.update()

    groups = {}
    for obj in children:
        if len(obj.data.materials) != 1 or obj.data.materials[0] is None:
            continue
        mat = obj.data.materials[0]
        groups.setdefault(mat.name, []).append(obj)
    for mat_name, objs in groups.items():
        if len(objs) < 2:
            objs[0].name = f"{parent_name}_{mat_name}"
            continue
        bpy.ops.object.select_all(action="DESELECT")
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.join()
        joined = bpy.context.view_layer.objects.active
        joined.name = f"{parent_name}_{mat_name}"


def world_bbox():
    bpy.context.view_layer.update()
    mn = Vector((1e9, 1e9, 1e9))
    mx = Vector((-1e9, -1e9, -1e9))
    found = False
    for o in bpy.context.scene.objects:
        if o.type != "MESH":
            continue
        mw = o.matrix_world
        for v in o.data.vertices:
            p = mw @ v.co
            found = True
            if p.x < mn.x: mn.x = p.x
            if p.y < mn.y: mn.y = p.y
            if p.z < mn.z: mn.z = p.z
            if p.x > mx.x: mx.x = p.x
            if p.y > mx.y: mx.y = p.y
            if p.z > mx.z: mx.z = p.z
    if not found:
        return Vector((0, 0, 0)), Vector((0, 0, 0))
    return mn, mx


def center_and_ground(center_xy=True):
    bpy.context.view_layer.update()
    mn, mx = world_bbox()
    dx = -0.5 * (mn.x + mx.x) if center_xy else 0.0
    dy = -0.5 * (mn.y + mx.y) if center_xy else 0.0
    dz = -mn.z
    for o in bpy.context.scene.objects:
        if o.parent is None:
            o.location.x += dx
            o.location.y += dy
            o.location.z += dz
    bpy.context.view_layer.update()
    return world_bbox()


def apply_and_export(name, exclude_ancestor=None):
    # Apply rotation/scale on static roots before joining, keep animated hub un-baked
    if exclude_ancestor:
        join_children_by_material(exclude_ancestor)
    join_static_by_material(exclude_ancestor=exclude_ancestor)
    mn, mx = center_and_ground(center_xy=True)
    sz = mx - mn
    faces = sum(len(o.data.polygons) for o in bpy.context.scene.objects if o.type == "MESH")
    out_path = os.path.join(OUT_DIR, f"{name}.glb")
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        export_yup=True,
        export_apply=False,
        export_texcoords=False,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="AUTO",
    )
    fsize = os.path.getsize(out_path)
    print(f"[EXPORTED] {name:20s} | size={fsize/1024:6.1f} KB | faces={faces:5d} | "
          f"WxDxH={sz.x:.2f} x {sz.y:.2f} x {sz.z:.2f} m")


# ==============================================================================
# 1. SENDLING — Exact Replica of sendling_1.png & sendling_2.png
# ==============================================================================

def build_sendling():
    clear_scene()
    m_cream = mat_plaster("cream_plaster", "#efeede", rough=0.84)
    m_plinth = mat_stone("plinth_gray", "#9a9d96", rough=0.88)
    m_terra = mat_roof("roof_terra", "#b85d43", rough=0.72)
    m_dark = mat_metal("anthracite_metal", "#2e3236", rough=0.40, metallic=0.72)
    m_gutter = mat_metal("gutter_brown", "#3d332d", rough=0.45, metallic=0.65)
    m_blue = mat_metal("frame_sky_blue", "#2e7cb0", rough=0.35, metallic=0.15)
    m_teal = mat_metal("sash_teal", "#2d8a8a", rough=0.38, metallic=0.12)
    m_glass = mat_glass("win_glass", "#203a4f", rough=0.14, metallic=0.28)
    m_door = mat_wood("coral_door", "#cf5c49", rough=0.60)
    m_white = mat_metal("white_trim", "#f3f4f6", rough=0.40, metallic=0.05)
    m_zinc = mat_metal("zinc_canopy", "#9aa3ab", rough=0.30, metallic=0.65)
    m_steel = mat_metal("steel_rod", "#6b7280", rough=0.30, metallic=0.85)
    m_cobble = mat_stone("cobble_drive", "#77736a", rough=0.90)
    m_pave = mat_stone("entry_pave", "#9a9e9b", rough=0.86)
    m_lawn = mat_foliage("yard_grass", "#5c803b", rough=0.90)
    m_hedge = mat_foliage("privet_hedge", "#4d7430", rough=0.86)
    m_leaf1 = mat_foliage("tree_leaf1", "#578c36", rough=0.84)
    m_leaf2 = mat_foliage("tree_leaf2", "#75a641", rough=0.82)
    m_terra_pot = mat_roof("flower_box", "#aa553b", rough=0.82)
    m_plaque = mat_metal("house_plaque", "#1e4d8c", rough=0.30, metallic=0.2)

    # Footprint: main house 10.6 m wide x 7.4 m deep (front wall at y = -3.7)
    w, d, h_eave, h_peak = 10.6, 7.4, 5.75, 9.0
    front_y = -d * 0.5

    # Ground yard + cobblestone driveway strip (left) + stone entry path
    add_box("ground_lawn", (12.6, 11.4, 0.08), (-0.2, -1.0, 0.04), m_lawn, bevel=0.01)
    add_box("cobble_drive", (3.0, 10.8, 0.10), (-6.8, -0.8, 0.05), m_cobble, bevel=0.01)
    add_box("entry_path", (1.65, 3.2, 0.11), (-0.35, front_y - 1.65, 0.055), m_pave, bevel=0.01)
    # Stone pavers stepping pad
    for sy in (-4.4, -5.2, -6.0):
        add_box(f"paver_{sy}", (1.55, 0.06, 0.02), (-0.35, sy, 0.115), m_plinth)

    # Main house plinth & body
    add_box("plinth", (w + 0.06, d + 0.06, 0.34), (0, 0, 0.17), m_plinth, bevel=0.02)
    add_box("main_body", (w, d, h_eave - 0.30), (0, 0, 0.30 + (h_eave - 0.30) * 0.5), m_cream, bevel=0.03)

    # Pitched terracotta gable roof (ridge along X)
    add_gable_roof("roof", w, d, h_eave, h_peak, (0, 0), m_cream, m_terra,
                   eave_x=0.32, eave_y=0.42, thick=0.18, mat_trim=m_dark, ridge_axis="X")

    # Eave soffit underside & gutters + corner downspout
    add_box("gutter_f", (w + 0.72, 0.12, 0.11), (0, front_y - 0.44, h_eave - 0.24), m_gutter)
    add_cyl("downspout_fl", 0.065, h_eave - 0.25, (-w * 0.5 - 0.08, front_y - 0.08, (h_eave - 0.25) * 0.5), m_gutter, verts=8)

    # Snow-guard bar along lower front roof slope
    add_rod("snow_guard", (-w * 0.5 - 0.22, front_y - 0.06, h_eave + 0.26),
            (w * 0.5 + 0.22, front_y - 0.06, h_eave + 0.26), 0.032, m_dark, verts=6)
    for sx in (-4.4, -3.2, -2.0, -0.8, 0.2, 2.8, 4.2):
        add_box(f"sg_br{sx}", (0.04, 0.12, 0.16), (sx, front_y - 0.04, h_eave + 0.18), m_dark)

    # 3 dark-framed roof skylights on front slope (left-center, seated clearly above roof tiles!)
    slope_ang = math.atan2(h_peak - h_eave, d * 0.5)
    m_sky_glass = mat_glass("skylight_glass", "#5282a6", rough=0.12, metallic=0.35)
    for idx, sx in enumerate((-2.35, -1.55, -0.75)):
        add_box(f"skylight_f{idx}", (0.76, 1.38, 0.16), (sx, front_y + 1.85, h_eave + 1.82),
                m_dark, rot=(slope_ang, 0, 0), bevel=0.02)
        add_box(f"skylight_g{idx}", (0.60, 1.18, 0.08), (sx, front_y + 1.85, h_eave + 1.90),
                m_sky_glass, rot=(slope_ang, 0, 0))

    # Dark anthracite chimney near ridge left-of-center
    add_box("chimney", (0.85, 0.92, 1.75), (-1.85, -0.55, h_peak - 0.05), m_dark, bevel=0.02)
    add_box("chimney_cap", (0.96, 1.04, 0.10), (-1.85, -0.55, h_peak + 0.85), m_dark)

    # Right-of-center protruding white stairwell tower (continuous vertical blue window strip!)
    tw_x, tw_w, tw_d = 1.48, 2.15, 1.25
    tw_y = front_y - tw_d * 0.5 + 0.05
    tw_h = 9.15
    add_box("stair_tower", (tw_w, tw_d, tw_h), (tw_x, tw_y, tw_h * 0.5), m_cream, bevel=0.03)
    add_box("stair_tower_cap", (tw_w + 0.12, tw_d + 0.12, 0.16), (tw_x, tw_y, tw_h + 0.06), m_dark)
    # Vertical blue-framed 6-pane window strip on left side of stairwell tower
    strip_x = tw_x - 0.44
    strip_y = tw_y - tw_d * 0.5
    add_window("tower_strip", 0.92, 7.65, (strip_x, strip_y, 4.72), face="-Y",
               frame_mat=m_blue, glass_mat=m_glass, sash_mat=m_blue, sill_mat=m_plinth,
               cols=1, rows=6, frame_w=0.09, frame_d=0.14)
    # Two thin opaque teal spandrel panels inside the strip matching sendling_2.png
    for spz in (2.55, 5.10):
        add_box(f"tower_sp{spz}", (0.78, 0.06, 0.24), (strip_x, strip_y - 0.04, spz), m_teal)
    # Blue Munich house plaque "14" on tower next to door
    add_box("plaque_14", (0.28, 0.04, 0.34), (tw_x - 0.82, strip_y - 0.03, 2.22), m_plaque)

    # FRONT FACADE (-Y) left side: narrow + triple-pane + coral door
    # Ground floor
    add_window("fg_l", 0.78, 1.92, (-4.15, front_y, 1.65), face="-Y",
               frame_mat=m_blue, sash_mat=m_teal, glass_mat=m_glass, sill_mat=m_plinth, cols=1, rows=1)
    add_window("fg_mid", 2.25, 1.60, (-2.15, front_y, 1.82), face="-Y",
               frame_mat=m_blue, sash_mat=m_teal, glass_mat=m_glass, sill_mat=m_plinth, cols=3, rows=1)
    # Second floor
    add_window("f2_l", 0.78, 1.38, (-4.15, front_y, 4.18), face="-Y",
               frame_mat=m_blue, sash_mat=m_teal, glass_mat=m_glass, sill_mat=m_plinth, cols=1, rows=1)
    add_window("f2_mid", 2.25, 1.38, (-2.15, front_y, 4.18), face="-Y",
               frame_mat=m_blue, sash_mat=m_teal, glass_mat=m_glass, sill_mat=m_plinth, cols=3, rows=1)
    add_window("f2_r", 0.76, 1.38, (-0.30, front_y, 4.18), face="-Y",
               frame_mat=m_blue, sash_mat=m_teal, glass_mat=m_glass, sill_mat=m_plinth, cols=1, rows=1)

    # Coral-red front door + small vertical glass strip + white mailbox strip + angled zinc canopy
    door_x = -0.35
    add_door("front_door", 1.04, 2.28, (door_x, front_y, 0.14), face="-Y",
             frame_mat=m_white, leaf_mat=m_door, glass_mat=m_glass, handle_mat=m_steel,
             glass_strip=True, step_mat=m_pave)
    # White mailbox strip left of door
    add_box("mailbox_strip", (0.28, 0.16, 1.24), (door_x - 0.74, front_y - 0.08, 1.32), m_white, bevel=0.01)
    # Angled mono-pitch glass/zinc canopy sloping down-left over door
    add_box("door_canopy", (1.88, 1.18, 0.09), (door_x - 0.16, front_y - 0.56, 2.86),
            m_zinc, rot=(0, -0.36, 0), bevel=0.015)
    add_cyl("canopy_post", 0.045, 2.52, (door_x - 0.96, front_y - 1.02, 1.28), m_steel, verts=8)

    # Right wing windows beyond stairwell tower
    add_window("fr_g", 0.96, 1.65, (3.85, front_y, 1.75), face="-Y",
               frame_mat=m_blue, sash_mat=m_teal, glass_mat=m_glass, sill_mat=m_plinth, cols=1, rows=1)
    add_window("fr_2", 0.96, 1.38, (3.85, front_y, 4.18), face="-Y",
               frame_mat=m_blue, sash_mat=m_teal, glass_mat=m_glass, sill_mat=m_plinth, cols=1, rows=1)

    # Back windows (+Y) so building looks great from all 360° angles
    for bx in (-3.2, -0.6, 2.2, 4.0):
        add_window(f"bg_{bx}", 1.35, 1.45, (bx, d * 0.5, 1.80), face="+Y",
                   frame_mat=m_blue, sash_mat=m_teal, glass_mat=m_glass, sill_mat=m_plinth, cols=2)
        add_window(f"b2_{bx}", 1.35, 1.35, (bx, d * 0.5, 4.18), face="+Y",
                   frame_mat=m_blue, sash_mat=m_teal, glass_mat=m_glass, sill_mat=m_plinth, cols=2)

    # LEFT GABLE WALL (-X): cantilevered metal balcony + 2 diagonal tie-rods + flower boxes!
    gx = -w * 0.5
    # Ground floor: 3 narrow vertical blue-framed windows
    for wy in (-2.05, -0.25, 1.45):
        add_window(f"lg_g_{wy}", 0.72, 1.68, (gx, wy, 1.78), face="-X",
                   frame_mat=m_blue, sash_mat=m_teal, glass_mat=m_glass, sill_mat=m_plinth)
    # 2nd floor behind balcony: blue window + tall balcony door
    add_window("lg_2_win", 0.92, 1.38, (gx, 0.35, 4.20), face="-X",
               frame_mat=m_blue, sash_mat=m_teal, glass_mat=m_glass, sill_mat=m_plinth)
    add_door("lg_2_door", 0.88, 2.15, (gx, -1.20, 3.05), face="-X",
             frame_mat=m_blue, leaf_mat=m_dark, glass_mat=m_glass, handle_mat=m_steel, glass_strip=True)
    # Attic gable: 2 tall blue-framed windows
    for wy in (-0.75, 0.75):
        add_window(f"lg_att_{wy}", 0.78, 1.32, (gx, wy, 6.45), face="-X",
                   frame_mat=m_blue, sash_mat=m_teal, glass_mat=m_glass, sill_mat=m_plinth)

    # Cantilevered balcony deck & metal picket railing + diagonal steel tie-rods
    bal_w, bal_y, bal_z, bal_d = 1.42, 3.15, 3.05, -0.45
    add_box("balcony_slab", (bal_w, bal_y, 0.14), (gx - bal_w * 0.5, bal_d, bal_z), m_dark, bevel=0.02)
    # Railing top & bottom bars
    rx = gx - bal_w + 0.05
    add_box("bal_rail_l", (0.06, bal_y, 0.05), (rx, bal_d, bal_z + 1.02), m_dark)
    add_box("bal_rail_f", (bal_w, 0.06, 0.05), (gx - bal_w * 0.5, bal_d - bal_y * 0.5 + 0.05, bal_z + 1.02), m_dark)
    add_box("bal_rail_b", (bal_w, 0.06, 0.05), (gx - bal_w * 0.5, bal_d + bal_y * 0.5 - 0.05, bal_z + 1.02), m_dark)
    for i in range(9):
        py = bal_d - bal_y * 0.46 + bal_y * 0.92 * (i / 8.0)
        add_cyl(f"bal_pkt_{i}", 0.022, 0.98, (rx, py, bal_z + 0.52), m_dark, verts=6)
    for sgn in (-1, 1):
        py = bal_d + sgn * (bal_y * 0.5 - 0.05)
        for j in range(1, 4):
            px = gx - bal_w * (j / 4.0)
            add_cyl(f"bal_side_{sgn}_{j}", 0.022, 0.98, (px, py, bal_z + 0.52), m_dark, verts=6)
    # Two diagonal steel tie-rods anchored up into gable wall!
    for sgn, nm in ((-1, "F"), (1, "B")):
        py = bal_d + sgn * (bal_y * 0.5 - 0.14)
        add_rod(f"tie_rod_{nm}", (gx - bal_w + 0.08, py, bal_z + 0.08),
                (gx, py, bal_z + 2.38), 0.028, m_steel, verts=6)
    # Terracotta flower boxes on left gable balcony railing
    for fy in (bal_d + 0.45, bal_d + 1.20):
        add_box(f"bal_fb_{fy}", (0.24, 0.72, 0.20), (rx - 0.10, fy, bal_z + 0.96), m_terra_pot, bevel=0.015)
        add_ico(f"bal_fl_{fy}", 0.18, (rx - 0.10, fy, bal_z + 1.14), m_leaf1, subdiv=1, scale=(0.8, 1.8, 0.7))

    # Trimmed green privet front hedge wrapping sidewalk corner (gap for entry path)
    add_hedge("hedge_l", (4.0, 1.05, 1.18), (-3.15, front_y - 2.65, 0.59), m_hedge)
    add_hedge("hedge_l_side", (1.05, 2.55, 1.12), (-4.72, front_y - 1.55, 0.56), m_hedge)
    add_hedge("hedge_r", (4.6, 1.05, 1.18), (3.15, front_y - 2.65, 0.59), m_hedge)

    # White sidewalk mailbox stand right of entry path
    add_box("mail_stand_p", (0.58, 0.30, 0.92), (0.85, front_y - 3.05, 0.46), m_white, bevel=0.015)
    add_box("mail_stand_top", (0.64, 0.34, 0.42), (0.85, front_y - 3.05, 1.05), m_white, bevel=0.02)

    # Small black bicycle tucked beside the right side of stairwell tower
    add_bicycle("sendling_bike", (3.05, front_y - 0.75, 0.08), rot_z=0.35, frame_mat=m_dark)

    # Graceful deciduous front garden tree (right of stairwell tower so facade stays legible!)
    add_tree("front_tree", (4.55, front_y - 1.95, 0.08), h=6.4, leaf_mat=m_leaf1, leaf_mat2=m_leaf2)

    apply_and_export("sendling")


# ==============================================================================
# 2. BLERIOT — Exact Replica of bleriot_45.png (Bleriotstr. 45 / Kuschelheim)
# ==============================================================================

def build_bleriot():
    clear_scene()
    m_sage = mat_plaster("sage_grey", "#8f9786", rough=0.84)
    m_sand = mat_plaster("sand_beige", "#b7b5a6", rough=0.84)
    m_plinth = mat_stone("base_concrete", "#7e807b", rough=0.88)
    m_roof_cap = mat_metal("roof_coping", "#4a4f52", rough=0.45, metallic=0.55)
    m_white = mat_metal("win_white", "#f1f3f5", rough=0.35, metallic=0.10)
    m_mullion = mat_metal("stair_mullion", "#c8ced4", rough=0.28, metallic=0.65)
    m_glass = mat_glass("apt_glass", "#2b4252", rough=0.15, metallic=0.26)
    m_stair_glass = mat_glass("stair_glass", "#527687", rough=0.12, metallic=0.35, alpha=0.88)
    m_teal_bal = mat_glass("mint_bal_glass", "#7fc3bb", rough=0.20, metallic=0.10, alpha=0.72)
    m_wood_door = mat_wood("entry_wood", "#5c3b27", rough=0.58)
    m_dark_door = mat_metal("util_door", "#2a3136", rough=0.42, metallic=0.50)
    m_cobble = mat_stone("courtyard_cobble", "#8f918c", rough=0.90)
    m_hedge = mat_foliage("bleriot_hedge", "#4f7c34", rough=0.86)
    m_leaf1 = mat_foliage("birch_leaf1", "#619842", rough=0.82)
    m_leaf2 = mat_foliage("birch_leaf2", "#7fb34b", rough=0.82)
    m_flower = mat_plaster("bal_flower", "#d64550", rough=0.74)

    # 5 stories (~14.0 m tall), 14.5 m wide x 9.0 m deep
    h = 13.8
    # Broad cobblestone courtyard plaza
    add_box("courtyard", (17.2, 12.6, 0.08), (0, -1.2, 0.04), m_cobble, bevel=0.01)

    # Main right wing (sand-beige plaster)
    rw_w, rw_d, rw_x = 8.4, 8.2, 3.05
    add_box("plinth_r", (rw_w + 0.08, rw_d + 0.08, 0.36), (rw_x, 0.0, 0.18), m_plinth)
    add_box("wing_right", (rw_w, rw_d, h - 0.32), (rw_x, 0.0, 0.32 + (h - 0.32) * 0.5), m_sand, bevel=0.03)
    add_box("roof_cap_r", (rw_w + 0.18, rw_d + 0.18, 0.24), (rw_x, 0.0, h + 0.08), m_roof_cap, bevel=0.02)

    # Stepped / angled left wing (warm sage-grey plaster, recessed slightly)
    lw_w, lw_d, lw_x, lw_y = 6.2, 7.6, -4.15, 0.55
    add_box("plinth_l", (lw_w + 0.08, lw_d + 0.08, 0.36), (lw_x, lw_y, 0.18), m_plinth)
    add_box("wing_left", (lw_w, lw_d, h - 0.65), (lw_x, lw_y, 0.32 + (h - 0.65) * 0.5), m_sage, bevel=0.03)
    add_box("roof_cap_l", (lw_w + 0.18, lw_d + 0.18, 0.24), (lw_x, lw_y, h - 0.28), m_roof_cap, bevel=0.02)

    # Stepped protruding left bay spine aligned cleanly behind lw_w2 windows
    add_box("angled_bay", (2.55, 0.56, h - 0.65), (-4.75, lw_y - lw_d * 0.5 - 0.27, 0.32 + (h - 0.65) * 0.5),
            m_sage, bevel=0.03)
    add_box("angled_bay_cap", (2.68, 0.66, 0.22), (-4.75, lw_y - lw_d * 0.5 - 0.27, h - 0.28),
            m_roof_cap, bevel=0.02)

    # Central protruding full-height glass stairwell bay (connects left & right wings)
    st_x, st_y, st_w, st_d, st_h = -0.75, -3.95, 2.05, 1.35, h + 0.72
    add_box("stair_core_back", (st_w, st_d * 0.55, st_h), (st_x, st_y + 0.40, st_h * 0.5), m_sage, bevel=0.02)
    add_box("stair_cap", (st_w + 0.22, st_d + 0.24, 0.26), (st_x, st_y + 0.10, st_h + 0.08), m_roof_cap)
    # Full-height curved/multi-bay glass curtain wall with vertical mullions
    curt_y = st_y - st_d * 0.5 + 0.05
    add_box("stair_glass_wall", (st_w - 0.14, 0.10, st_h - 2.65),
            (st_x, curt_y, 2.62 + (st_h - 2.65) * 0.5), m_stair_glass)
    for mx in (-0.92, -0.32, 0.32, 0.92):
        add_box(f"st_mul_{mx}", (0.08, 0.16, st_h - 0.1), (st_x + mx, curt_y - 0.04, st_h * 0.5), m_mullion)
    for fz in (2.65, 5.35, 8.05, 10.75, 13.45):
        add_box(f"st_tr_{fz}", (st_w, 0.16, 0.09), (st_x, curt_y - 0.04, fz), m_mullion)
    # Recessed dark wood/glass entrance door at ground level of central stairwell
    add_door("main_entry", 1.42, 2.38, (st_x, curt_y + 0.18, 0.12), face="-Y",
             frame_mat=m_mullion, leaf_mat=m_wood_door, glass_mat=m_glass,
             handle_mat=m_mullion, double=True, step_mat=m_plinth, canopy_mat=m_roof_cap, canopy_depth=0.65)

    # Secondary far-left glass stairwell bay (as seen in bleriot_45.png!)
    st2_x, st2_y = -6.75, lw_y - lw_d * 0.5 - 0.12
    add_box("stair2_glass", (1.32, 0.95, h - 1.0), (st2_x, st2_y, (h - 1.0) * 0.5 + 0.3), m_stair_glass)
    for mx in (-0.64, -0.22, 0.22, 0.64):
        add_box(f"st2_mul_{mx}", (0.07, 0.14, h - 0.8), (st2_x + mx, st2_y - 0.48, (h - 0.8) * 0.5 + 0.2), m_mullion)

    # 5 stories of crisp white horizontal multi-pane windows (right wing + left wing + rear)
    fy_r = -rw_d * 0.5
    fy_l = lw_y - lw_d * 0.5
    floor_zs = [1.75, 4.45, 7.15, 9.85, 12.40]
    for fi, fz in enumerate(floor_zs):
        # Right wing front: left wide window, recessed loggia balcony on floors 2 & 3, right windows
        add_window(f"rw_w1_{fi}", 2.05, 1.38, (1.75, fy_r, fz), face="-Y",
                   frame_mat=m_white, glass_mat=m_glass, sill_mat=m_plinth, cols=3)
        if fi in (1, 2):
            # Recessed loggia balcony with frosted mint-teal glass railing!
            bx = 4.25
            add_box(f"bal_slab_{fi}", (2.25, 0.92, 0.14), (bx, fy_r - 0.32, fz - 0.95), m_sand)
            add_box(f"bal_gl_{fi}", (2.15, 0.06, 0.96), (bx, fy_r - 0.74, fz - 0.42), m_teal_bal)
            add_box(f"bal_rail_{fi}", (2.22, 0.10, 0.07), (bx, fy_r - 0.74, fz + 0.08), m_mullion)
            for px in (bx - 1.08, bx, bx + 1.08):
                add_box(f"bal_p_{fi}_{px}", (0.07, 0.10, 1.02), (px, fy_r - 0.74, fz - 0.42), m_mullion)
            # Tiny flower box accent on balcony
            add_box(f"bal_flb_{fi}", (0.65, 0.18, 0.16), (bx - 0.4, fy_r - 0.72, fz + 0.14), m_flower)
            add_window(f"rw_bd_{fi}", 1.85, 1.95, (bx, fy_r + 0.02, fz - 0.05), face="-Y",
                       frame_mat=m_white, glass_mat=m_glass, cols=2)
        elif fi == 0:
            # Ground floor dark slate utility/storage doors on lower right wing
            for dx in (3.75, 4.75):
                add_door(f"util_{dx}", 0.78, 2.02, (dx, fy_r, 0.08), face="-Y",
                         frame_mat=m_plinth, leaf_mat=m_dark_door, handle_mat=m_mullion)
        else:
            add_window(f"rw_w2_{fi}", 2.05, 1.38, (4.25, fy_r, fz), face="-Y",
                       frame_mat=m_white, glass_mat=m_glass, sill_mat=m_plinth, cols=3)

        add_window(f"rw_w3_{fi}", 1.25, 1.38, (6.35, fy_r, fz), face="-Y",
                   frame_mat=m_white, glass_mat=m_glass, sill_mat=m_plinth, cols=2)

        # Left wing front windows
        add_window(f"lw_w1_{fi}", 1.85, 1.32, (-2.65, fy_l, fz), face="-Y",
                   frame_mat=m_white, glass_mat=m_glass, sill_mat=m_plinth, cols=2)
        add_window(f"lw_w2_{fi}", 1.95, 1.32, (-4.75, fy_l - 0.55, fz), face="-Y",
                   frame_mat=m_white, glass_mat=m_glass, sill_mat=m_plinth, cols=3)

        # Rear facade (+Y)
        for rx in (-4.8, -1.6, 1.8, 4.8):
            add_window(f"bk_{fi}_{rx}", 1.95, 1.35, (rx, rw_d * 0.5, fz), face="+Y",
                       frame_mat=m_white, glass_mat=m_glass, sill_mat=m_plinth, cols=2)

    # Bike rack & 3 parked bikes right of central entrance
    for i in range(4):
        rx = 1.05 + i * 0.55
        add_torus(f"brack_{i}", 0.36, 0.032, (rx, fy_r - 1.15, 0.34), m_mullion,
                  major_seg=10, minor_seg=5, rot=(math.pi * 0.5, 0, math.pi * 0.5))
    add_bicycle("bk_1", (1.30, fy_r - 1.28, 0.08), rot_z=math.pi * 0.5 + 0.08, frame_mat=m_dark_door)
    add_bicycle("bk_2", (1.92, fy_r - 1.22, 0.08), rot_z=math.pi * 0.5 - 0.1,
                frame_mat=mat_metal("bk_red", "#b91c1c", rough=0.35, metallic=0.6))

    # Low green hedges bordering courtyard plaza
    add_hedge("hd_fl", (5.2, 1.15, 0.92), (-4.2, -6.55, 0.46), m_hedge)
    add_hedge("hd_fr", (4.8, 1.15, 0.92), (4.4, -6.55, 0.46), m_hedge)

    # Flanking birch/maple trees framing the building (keeping central facade readable!)
    add_tree("tree_l", (-7.15, -5.85, 0.08), h=7.4, style="birch", leaf_mat=m_leaf1, leaf_mat2=m_leaf2)
    add_tree("tree_r", (7.10, -5.20, 0.08), h=7.8, style="birch", leaf_mat=m_leaf1, leaf_mat2=m_leaf2)

    apply_and_export("bleriot")


# ==============================================================================
# 3. AUTOHAUS „SIGGI“ — Glass Showroom + Open KFZ Workshop + Lift + Pylon
# ==============================================================================

def build_autohaus():
    clear_scene()
    m_asphalt = mat_stone("asphalt", "#43484f", rough=0.90)
    m_concrete = mat_stone("concrete_wall", "#d7dbe0", rough=0.82)
    m_dark_trim = mat_metal("charcoal_fascia", "#1e293b", rough=0.35, metallic=0.55)
    m_blue = mat_metal("siggi_blue", "#1d4ed8", rough=0.30, metallic=0.25)
    m_yellow = mat_metal("siggi_yellow", "#facc15", rough=0.32, metallic=0.20)
    m_silver = mat_metal("mullion_silver", "#cbd5e1", rough=0.24, metallic=0.80)
    m_glass = mat_glass("showroom_glass", "#7dd3fc", rough=0.14, metallic=0.18, alpha=0.38)
    m_floor_sr = mat_stone("showroom_tile", "#e5e7eb", rough=0.25)
    m_car_red = mat_metal("sports_red", "#dc2626", rough=0.18, metallic=0.60)
    m_car_blue = mat_metal("lift_blue", "#2563eb", rough=0.22, metallic=0.55)
    m_tire = mat_plaster("tire_black", "#17191d", rough=0.88)
    m_tool_red = mat_metal("tool_chest", "#b91c1c", rough=0.32, metallic=0.60)
    m_glow_sign = mat_glow("pylon_glow", "#fef08a", strength=2.4)

    # Forecourt slab (14.8 x 10.6 m)
    add_box("forecourt", (14.8, 10.6, 0.10), (0, -0.4, 0.05), m_asphalt, bevel=0.02)

    # Left wing: panoramic glass showroom (x = -6.8 .. 0.4, depth 7.2)
    sr_x, sr_w, sr_d, sr_h = -3.2, 7.2, 6.8, 4.9
    sr_y = 0.7
    add_box("sr_floor", (sr_w, sr_d, 0.14), (sr_x, sr_y, 0.12), m_floor_sr)
    add_box("sr_back", (sr_w, 0.30, sr_h), (sr_x, sr_y + sr_d * 0.5 - 0.15, sr_h * 0.5 + 0.1), m_concrete)
    add_box("sr_left_w", (0.30, sr_d, sr_h), (sr_x - sr_w * 0.5 + 0.15, sr_y, sr_h * 0.5 + 0.1), m_concrete)
    # Overhanging roof fascia with blue + yellow brand band
    add_box("sr_roof", (sr_w + 0.8, sr_d + 1.0, 0.45), (sr_x, sr_y - 0.35, sr_h + 0.25), m_dark_trim, bevel=0.03)
    add_box("sr_band_b", (sr_w + 0.84, sr_d + 1.04, 0.52), (sr_x, sr_y - 0.35, sr_h + 0.68), m_blue, bevel=0.02)
    add_box("sr_band_y", (sr_w + 0.86, 0.08, 0.14), (sr_x, sr_y - sr_d * 0.5 - 0.86, sr_h + 0.54), m_yellow)
    # Panoramic glass curtain walls (front & right corner)
    fy = sr_y - sr_d * 0.5
    add_box("sr_glass_f", (sr_w - 0.2, 0.06, sr_h - 0.2), (sr_x, fy, sr_h * 0.5 + 0.1), m_glass)
    for mx in (-6.6, -4.8, -3.0, -1.2, 0.35):
        add_box(f"sr_mf_{mx}", (0.10, 0.14, sr_h), (mx, fy, sr_h * 0.5 + 0.1), m_silver)
    add_box("sr_transom", (sr_w, 0.14, 0.10), (sr_x, fy, 3.15), m_silver)
    # Turntable podium + sculpted red sports car inside showroom!
    add_cyl("podium", 2.45, 0.22, (sr_x - 0.1, sr_y - 0.2, 0.28), m_dark_trim, verts=24)
    add_cyl("podium_rim", 2.48, 0.06, (sr_x - 0.1, sr_y - 0.2, 0.37), m_yellow, verts=24)
    add_car_mini("showroom_car", (sr_x - 0.1, sr_y - 0.2, 0.39), rot_z=-0.52, body_mat=m_car_red)

    # Right wing: 2-bay KFZ mechanic workshop (x = 0.4 .. 7.0)
    ws_x, ws_w, ws_d, ws_h = 3.7, 6.6, 6.8, 4.7
    add_box("ws_back", (ws_w, 0.32, ws_h), (ws_x, sr_y + ws_d * 0.5 - 0.16, ws_h * 0.5 + 0.1), m_concrete)
    add_box("ws_right", (0.32, ws_d, ws_h), (ws_x + ws_w * 0.5 - 0.16, sr_y, ws_h * 0.5 + 0.1), m_concrete)
    add_box("ws_div", (0.32, ws_d, ws_h), (0.45, sr_y, ws_h * 0.5 + 0.1), m_concrete)
    add_box("ws_roof", (ws_w + 0.4, ws_d + 0.5, 0.45), (ws_x, sr_y - 0.1, ws_h + 0.25), m_dark_trim, bevel=0.03)
    add_box("ws_band_b", (ws_w + 0.42, 0.16, 0.36), (ws_x, fy - 0.15, ws_h + 0.62), m_blue)
    # Workshop front header & center pier
    add_box("ws_header", (ws_w, 0.35, 1.05), (ws_x, fy + 0.12, ws_h - 0.45), m_concrete)
    add_box("ws_pier", (0.42, 0.38, ws_h - 0.9), (ws_x, fy + 0.12, (ws_h - 0.9) * 0.5 + 0.1), m_concrete)
    # Left bay roller door RAISED OPEN (showing lifted car inside!)
    add_box("roller_open", (2.82, 0.14, 0.68), (ws_x - 1.62, fy + 0.12, ws_h - 1.24), m_silver, bevel=0.02)
    # Right bay roller door closed halfway
    add_box("roller_closed", (2.82, 0.14, 2.35), (ws_x + 1.62, fy + 0.12, ws_h - 2.05), m_silver, bevel=0.02)
    for rz in (1.9, 2.4, 2.9, 3.4):
        add_box(f"rs_slat_{rz}", (2.80, 0.18, 0.04), (ws_x + 1.62, fy + 0.10, rz), m_dark_trim)

    # Yellow 2-post hydraulic lift + blue car raised inside left open bay!
    lx, ly = ws_x - 1.62, sr_y - 0.25
    for sx in (-1.22, 1.22):
        add_box(f"lift_post_{sx}", (0.20, 0.22, 3.25), (lx + sx, ly, 1.72), m_yellow, bevel=0.015)
        add_box(f"lift_arm_{sx}", (0.85, 0.16, 0.12), (lx + sx * 0.62, ly, 1.38), m_dark_trim)
    add_box("lift_top_bar", (2.62, 0.14, 0.14), (lx, ly, 3.30), m_yellow)
    add_car_mini("lift_car", (lx, ly, 1.32), rot_z=-math.pi * 0.5, body_mat=m_car_blue)

    # Stacked black tires & red tool chest beside workshop
    for i in range(4):
        add_torus(f"tire_stk1_{i}", 0.30, 0.12, (ws_x + 2.35, fy - 0.72, 0.22 + i * 0.24), m_tire, major_seg=12, minor_seg=6)
    add_box("tool_chest", (0.95, 0.52, 1.05), (ws_x - 3.05, fy - 0.55, 0.62), m_tool_red, bevel=0.02)
    for dz in (0.35, 0.55, 0.75, 0.95):
        add_box(f"tc_dr_{dz}", (0.82, 0.04, 0.03), (ws_x - 3.05, fy - 0.82, dz), m_silver)

    # Tall blue-and-yellow rooftop pylon sign
    add_cyl("pylon_pole", 0.20, 7.6, (-6.2, fy - 1.5, 3.8), m_silver, verts=10)
    add_box("pylon_body", (2.25, 0.42, 1.75), (-6.2, fy - 1.5, 7.85), m_blue, bevel=0.06)
    add_box("pylon_stripe", (2.28, 0.44, 0.34), (-6.2, fy - 1.5, 7.25), m_yellow, bevel=0.03)
    add_box("pylon_glow", (1.85, 0.46, 0.52), (-6.2, fy - 1.5, 8.05), m_glow_sign)

    # Colorful pennant bunting strung across forecourt
    p1, p2 = (-6.2, fy - 1.5, 4.4), (6.5, fy - 1.5, 4.2)
    add_cyl("bunt_pole_r", 0.07, 4.3, (6.5, fy - 1.5, 2.15), m_silver, verts=8)
    add_rod("bunt_wire", p1, p2, 0.02, m_dark_trim, verts=5)
    bunt_cols = [m_car_red, m_yellow, m_blue, m_silver]
    for i in range(11):
        t = (i + 0.5) / 11.0
        px = p1[0] + (p2[0] - p1[0]) * t
        py = p1[1] + (p2[1] - p1[1]) * t
        pz = p1[2] + (p2[2] - p1[2]) * t - 0.26 * math.sin(t * math.pi) - 0.16
        add_cyl(f"pen_{i}", 0.18, 0.38, (px, py, pz), bunt_cols[i % 4],
                verts=3, rot=(math.pi, 0, 0), r_top=0.01)

    apply_and_export("autohaus")


# ==============================================================================
# 4. TUM — Neoclassical Munich Campus + Domed Glass Audimax + Clock Tower
# ==============================================================================

def build_tum():
    clear_scene()
    m_sand = mat_plaster("tum_sandstone", "#d9cbb3", rough=0.80)
    m_stone = mat_stone("tum_limestone", "#b8b0a1", rough=0.85)
    m_slate = mat_roof("tum_slate", "#475569", rough=0.68)
    m_glass = mat_glass("tum_glass", "#2f5770", rough=0.14, metallic=0.30)
    m_aud_glass = mat_glass("audimax_glass", "#7dd3fc", rough=0.12, metallic=0.25, alpha=0.82)
    m_frame = mat_metal("tum_frame", "#e2e8f0", rough=0.35, metallic=0.20)
    m_bronze = mat_metal("tum_bronze", "#5a422c", rough=0.38, metallic=0.72)
    m_gold = mat_metal("tum_gold", "#d4af37", rough=0.22, metallic=0.88)
    m_tum_blue = mat_metal("tum_blue", "#0065bd", rough=0.38, metallic=0.10)
    m_white = mat_plaster("tum_white", "#f8fafc", rough=0.72)

    # Stepped plinth base & front entrance stairs
    add_box("plinth", (13.6, 9.6, 0.56), (0, 0.0, 0.28), m_stone, bevel=0.03)
    for si in range(3):
        add_box(f"step_{si}", (5.6 - si * 0.2, 1.8 - si * 0.42, 0.18),
                (-1.4, -4.6 + si * 0.22, 0.09 + si * 0.16), m_stone)

    # Main neoclassical campus block (left/center)
    mw, md, mh = 9.8, 7.6, 7.2
    mx = -1.4
    add_box("main_block", (mw, md, mh), (mx, 0.2, 0.56 + mh * 0.5), m_sand, bevel=0.04)
    add_box("cornice", (mw + 0.5, md + 0.5, 0.36), (mx, 0.2, 0.56 + mh + 0.14), m_stone, bevel=0.02)
    add_hip_roof("main_roof", mw, md, 0.56 + mh + 0.30, 0.56 + mh + 2.3, (mx, 0.2), m_slate, eave=0.35)

    # Portico: 4 tall classical columns + triangular pediment
    py = 0.2 - md * 0.5 - 0.65
    for cx in (-3.65, -2.15, -0.65, 0.85):
        add_cyl(f"col_{cx}", 0.32, 5.8, (cx, py, 0.56 + 2.9), m_sand, verts=12, r_top=0.28)
        add_box(f"cap_{cx}", (0.82, 0.82, 0.28), (cx, py, 0.56 + 5.85), m_stone)
    add_box("architrave", (5.5, 1.45, 0.55), (mx, py + 0.25, 0.56 + 6.22), m_stone, bevel=0.02)
    # Triangular pediment facing -Y
    bm = bmesh.new()
    v = [
        bm.verts.new((mx - 2.9, py - 0.45, 0.56 + 6.50)),
        bm.verts.new((mx + 2.9, py - 0.45, 0.56 + 6.50)),
        bm.verts.new((mx, py - 0.45, 0.56 + 8.15)),
        bm.verts.new((mx - 2.9, py + 0.85, 0.56 + 6.50)),
        bm.verts.new((mx + 2.9, py + 0.85, 0.56 + 6.50)),
        bm.verts.new((mx, py + 0.85, 0.56 + 8.15)),
    ]
    bm.faces.new((v[0], v[1], v[2]))
    bm.faces.new((v[3], v[5], v[4]))
    bm.faces.new((v[0], v[3], v[4], v[1]))
    bm.faces.new((v[0], v[2], v[5], v[3]))
    bm.faces.new((v[1], v[4], v[5], v[2]))
    _link_obj("pediment", _finalize_bm(bm), mat=m_sand)
    # TUM crest medallion inside pediment
    add_cyl("ped_seal", 0.52, 0.14, (mx, py - 0.48, 0.56 + 7.12), m_tum_blue,
            verts=16, rot=(math.pi * 0.5, 0, 0))
    add_torus("ped_ring", 0.54, 0.06, (mx, py - 0.54, 0.56 + 7.12), m_gold,
              major_seg=16, minor_seg=6, rot=(math.pi * 0.5, 0, 0))

    # Tall arched central entrance
    add_door("tum_entry", 2.0, 3.25, (mx, 0.2 - md * 0.5, 0.56), face="-Y",
             frame_mat=m_stone, leaf_mat=m_bronze, glass_mat=m_glass, handle_mat=m_gold,
             double=True, arched=True)

    # Flanking neoclassical recessed windows
    for wx in (-5.05, 2.25):
        add_window(f"tw1_{wx}", 1.25, 1.95, (wx, 0.2 - md * 0.5, 2.55), face="-Y",
                   frame_mat=m_frame, glass_mat=m_glass, sill_mat=m_stone, cols=2, rows=2, arched=True)
        add_window(f"tw2_{wx}", 1.25, 1.85, (wx, 0.2 - md * 0.5, 5.45), face="-Y",
                   frame_mat=m_frame, glass_mat=m_glass, sill_mat=m_stone, cols=2, rows=2)

    # Rear windows
    for wx in (-4.8, -2.5, -0.3, 2.0):
        add_window(f"tb_{wx}", 1.35, 1.85, (wx, 0.2 + md * 0.5, 2.55), face="+Y",
                   frame_mat=m_frame, glass_mat=m_glass, sill_mat=m_stone, cols=2, rows=2)
        add_window(f"tb2_{wx}", 1.35, 1.85, (wx, 0.2 + md * 0.5, 5.45), face="+Y",
                   frame_mat=m_frame, glass_mat=m_glass, sill_mat=m_stone, cols=2, rows=2)

    # Domed glass Audimax annex (right side)
    ax, ay = 4.65, 0.65
    add_cyl("aud_base", 2.45, 3.2, (ax, ay, 0.56 + 1.6), m_stone, verts=16)
    add_cyl("aud_drum", 2.25, 1.35, (ax, ay, 0.56 + 3.85), m_aud_glass, verts=16)
    add_sphere("aud_dome", 2.28, (ax, ay, 0.56 + 4.45), m_aud_glass, segs=16, rings=8, scale=(1, 1, 0.68))
    add_torus("aud_ring", 2.28, 0.10, (ax, ay, 0.56 + 4.48), m_frame, major_seg=16, minor_seg=6)
    add_cyl("aud_finial", 0.10, 0.85, (ax, ay, 0.56 + 6.25), m_gold, verts=8, r_top=0.02)

    # Slate clock tower rising behind central pediment
    add_box("clock_tower", (2.3, 2.3, 4.4), (mx, 1.35, 0.56 + mh + 2.4), m_sand, bevel=0.03)
    add_cyl("tower_spire", 1.72, 2.65, (mx, 1.35, 0.56 + mh + 5.92), m_slate, verts=4, rot=(0, 0, math.pi * 0.25), r_top=0.08)
    add_cyl("clock_face", 0.72, 0.10, (mx, 1.35 - 1.18, 0.56 + mh + 3.05), m_white, verts=16, rot=(math.pi * 0.5, 0, 0))
    add_torus("clock_rim", 0.74, 0.06, (mx, 1.35 - 1.22, 0.56 + mh + 3.05), m_gold, major_seg=16, minor_seg=6, rot=(math.pi * 0.5, 0, 0))
    add_box("clock_h1", (0.06, 0.05, 0.42), (mx, 1.35 - 1.25, 0.56 + mh + 3.22), m_bronze)
    add_box("clock_h2", (0.34, 0.05, 0.06), (mx + 0.16, 1.35 - 1.25, 0.56 + mh + 3.05), m_bronze)

    # Two blue TUM flags flanking front entrance
    for fx in (-5.4, 2.55):
        add_cyl(f"fp_{fx}", 0.05, 5.2, (fx, -4.4, 2.6), m_frame, verts=8)
        add_box(f"fl_{fx}", (1.15, 0.05, 0.68), (fx + 0.60, -4.4, 4.75), m_tum_blue)
        add_box(f"flw_{fx}", (0.82, 0.06, 0.18), (fx + 0.60, -4.4, 4.75), m_white)

    apply_and_export("tum")


# ==============================================================================
# 5. HOTEL — Grand Hotel „Goldener Schlüssel“
# ==============================================================================

def build_hotel():
    clear_scene()
    m_cream = mat_plaster("hotel_cream", "#f2e8d5", rough=0.80)
    m_burg = mat_plaster("hotel_burgundy", "#6e2230", rough=0.72)
    m_gold = mat_metal("hotel_gold", "#d9a93b", rough=0.22, metallic=0.88)
    m_slate = mat_roof("hotel_slate", "#374151", rough=0.68)
    m_stone = mat_stone("hotel_stone", "#8f8d88", rough=0.84)
    m_glass = mat_glass("hotel_glass", "#274156", rough=0.14, metallic=0.28)
    m_warm_win = mat_glass("hotel_warm", "#f5d08a", rough=0.16, metallic=0.10,
                           emission_hex="#f59e0b", emission_strength=0.45)
    m_red_carpet = mat_plaster("red_carpet", "#a61c2c", rough=0.88)
    m_lamp = mat_glow("marquee_lamp", "#fef3c7", strength=2.6)
    m_iron = mat_metal("cellar_iron", "#23272e", rough=0.42, metallic=0.80)

    w, d, h = 11.4, 8.2, 8.6
    fy = -d * 0.5
    add_box("plinth", (w + 0.2, d + 0.2, 0.45), (0, 0, 0.225), m_stone, bevel=0.02)
    add_box("ground_band", (w, d, 2.75), (0, 0, 0.45 + 1.375), m_burg, bevel=0.03)
    add_box("upper_body", (w, d, h - 2.75), (0, 0, 0.45 + 2.75 + (h - 2.75) * 0.5), m_cream, bevel=0.03)
    # Gold cornice & band trim
    add_box("mid_band", (w + 0.28, d + 0.28, 0.22), (0, 0, 3.22), m_gold, bevel=0.02)
    add_box("top_cornice", (w + 0.46, d + 0.46, 0.34), (0, 0, 0.45 + h + 0.08), m_gold, bevel=0.02)
    # Mansard-style slate hip roof
    add_hip_roof("mansard_roof", w, d, 0.45 + h + 0.22, 0.45 + h + 2.25, (0, 0), m_slate, eave=0.25)

    # Gold-trimmed projecting bay windows on floors 2 & 3
    for bx in (-3.25, 3.25):
        add_box(f"bay_{bx}", (1.95, 0.72, 4.95), (bx, fy - 0.34, 6.05), m_cream, bevel=0.03)
        add_box(f"bay_trim_{bx}", (2.10, 0.84, 0.22), (bx, fy - 0.36, 8.55), m_gold, bevel=0.02)
        for wz in (4.85, 7.25):
            add_window(f"bw_{bx}_{wz}", 1.35, 1.45, (bx, fy - 0.70, wz), face="-Y",
                       frame_mat=m_gold, glass_mat=m_warm_win, sill_mat=m_gold, cols=2)
    # Center upper windows
    for wz in (4.85, 7.25):
        add_window(f"cw_{wz}", 1.65, 1.50, (0, fy, wz), face="-Y",
                   frame_mat=m_gold, glass_mat=m_glass, sill_mat=m_gold, cols=2, arched=(wz > 6))
        # Rear windows
        for rx in (-3.2, 0, 3.2):
            add_window(f"bk_{rx}_{wz}", 1.45, 1.45, (rx, d * 0.5, wz), face="+Y",
                       frame_mat=m_gold, glass_mat=m_glass, sill_mat=m_stone, cols=2)

    # Grand double entrance, red carpet & burgundy/gold marquee canopy
    add_door("hotel_door", 2.15, 2.65, (0, fy, 0.08), face="-Y",
             frame_mat=m_gold, leaf_mat=m_glass, handle_mat=m_gold, double=True, arched=True)
    add_box("marquee", (4.1, 2.2, 0.36), (0, fy - 1.15, 3.10), m_burg, bevel=0.03)
    add_box("marquee_trim", (4.2, 2.3, 0.12), (0, fy - 1.15, 3.30), m_gold, bevel=0.02)
    for lx in (-1.65, -0.55, 0.55, 1.65):
        add_sphere(f"mlamp_{lx}", 0.12, (lx, fy - 2.12, 2.86), m_lamp, segs=8, rings=6)
    add_box("red_carpet", (2.15, 2.8, 0.05), (0, fy - 1.45, 0.06), m_red_carpet)
    for px in (-1.15, 1.15):
        add_cyl(f"bollard_{px}", 0.06, 0.85, (px, fy - 2.65, 0.425), m_gold, verts=8)
        add_sphere(f"bollard_t_{px}", 0.09, (px, fy - 2.65, 0.88), m_gold, segs=8, rings=6)

    # Ground flanking windows
    for wx in (-3.35, 3.35):
        add_window(f"hg_{wx}", 1.75, 1.65, (wx, fy, 1.65), face="-Y",
                   frame_mat=m_gold, glass_mat=m_warm_win, sill_mat=m_stone, cols=2)

    # Giant rooftop golden 3D KEY sculpture!
    kz = 0.45 + h + 2.55
    add_box("key_pedestal", (1.8, 0.55, 0.55), (0, fy + 1.0, kz - 0.55), m_burg, bevel=0.03)
    # Key shaft
    add_cyl("key_shaft", 0.16, 3.4, (0.35, fy + 1.0, kz + 0.35), m_gold, verts=12, rot=(0, math.pi * 0.5, 0))
    # Key bow (ornate ring left)
    add_torus("key_bow", 0.72, 0.16, (-1.65, fy + 1.0, kz + 0.35), m_gold, major_seg=18, minor_seg=8, rot=(math.pi * 0.5, 0, 0))
    add_torus("key_bow_in", 0.38, 0.08, (-1.65, fy + 1.0, kz + 0.35), m_gold, major_seg=12, minor_seg=6, rot=(math.pi * 0.5, 0, 0))
    # Key teeth (right)
    add_box("key_t1", (0.28, 0.16, 0.65), (1.72, fy + 1.0, kz - 0.04), m_gold)
    add_box("key_t2", (0.22, 0.16, 0.48), (1.28, fy + 1.0, kz + 0.02), m_gold)

    # Right side cellar stairs enclosure (Viktor's armory entrance!)
    add_box("cellar_wall", (1.35, 2.85, 0.85), (w * 0.5 + 0.68, -0.5, 0.42), m_stone, bevel=0.02)
    add_box("cellar_pit", (1.05, 2.5, 0.12), (w * 0.5 + 0.68, -0.5, 0.82), m_iron)
    for sx in (0.18, 1.24):
        add_rod(f"cr_{sx}", (w * 0.5 + sx, -1.85, 1.15), (w * 0.5 + sx, 0.85, 1.15), 0.035, m_iron, verts=6)
        for py in (-1.8, -0.5, 0.8):
            add_cyl(f"cp_{sx}_{py}", 0.035, 0.72, (w * 0.5 + sx, py, 0.82), m_iron, verts=6)

    apply_and_export("hotel")


# ==============================================================================
# 6. OKTOBERFEST — Beer Tent + Circus Tent + Rotating Ferris Wheel (spinWheel)
# ==============================================================================

def build_oktoberfest():
    clear_scene()
    m_bav_blue = mat_plaster("bav_blue", "#1f6fb2", rough=0.74)
    m_bav_white = mat_plaster("bav_white", "#f8fafc", rough=0.74)
    m_wood = mat_wood("tent_wood", "#8d5b34", rough=0.80)
    m_red = mat_plaster("circus_red", "#dc2626", rough=0.72)
    m_gold = mat_metal("fest_gold", "#eab308", rough=0.25, metallic=0.82)
    m_steel = mat_metal("wheel_steel", "#e2e8f0", rough=0.28, metallic=0.80)
    m_foam = mat_plaster("beer_foam", "#fef9e7", rough=0.68)
    m_ground = mat_stone("wiesn_gravel", "#c2b69e", rough=0.90)
    m_glass = mat_glass("tent_win", "#33526e", rough=0.16, metallic=0.22)
    m_cyan = mat_plaster("gond_cyan", "#06b6d4", rough=0.45)
    m_orange = mat_plaster("gond_orange", "#f97316", rough=0.45)

    # Festival gravel pad (15.6 x 11.4 m)
    add_box("wiesn_pad", (15.6, 11.4, 0.08), (0, -0.2, 0.04), m_ground, bevel=0.01)

    # 1. Bavarian Beer Tent Hall (left)
    tx, ty, tw, td, te = -3.4, -0.3, 7.6, 6.8, 3.6
    add_box("beer_hall", (tw, td, te), (tx, ty, 0.08 + te * 0.5), m_bav_white, bevel=0.03)
    # Timber frame vertical beams
    for bx in (tx - 3.6, tx - 1.8, tx + 1.8, tx + 3.6):
        add_box(f"beam_{bx}", (0.22, td + 0.14, te), (bx, ty, 0.08 + te * 0.5), m_wood)
    # Pitched blue-and-white striped tent roof (ridge along Y so front gable faces -Y!)
    add_gable_roof("beer_roof", tw, td, 0.08 + te, 6.65, (tx, ty),
                   m_bav_blue, m_bav_blue, eave_x=0.35, eave_y=0.35, thick=0.18,
                   mat_trim=m_bav_white, ridge_axis="Y")
    # Alternating Bavarian diamond panels on front gable
    for i in (-1.6, 0.0, 1.6):
        add_box(f"bav_dm_{i}", (0.72, 0.12, 0.72), (tx + i, ty - td * 0.5 - 0.04, 4.45),
                m_bav_white, rot=(0, math.pi * 0.25, 0))
    # Front awning + wide wooden beer hall entrance
    add_awning("beer_awning", 5.2, 1.35, (tx, ty - td * 0.5, 2.85), face="-Y",
               mat_a=m_bav_blue, mat_b=m_bav_white, stripes=8, drop=0.32)
    add_door("beer_door", 2.2, 2.35, (tx, ty - td * 0.5, 0.08), face="-Y",
             frame_mat=m_wood, leaf_mat=m_wood, handle_mat=m_gold, double=True)
    # 3D Golden Beer Stein sign above awning!
    add_cyl("stein_body", 0.36, 0.72, (tx, ty - td * 0.5 - 0.36, 5.55), m_gold, verts=12)
    add_cyl("stein_foam", 0.40, 0.22, (tx, ty - td * 0.5 - 0.36, 5.95), m_foam, verts=10)
    add_torus("stein_hdl", 0.24, 0.06, (tx + 0.40, ty - td * 0.5 - 0.36, 5.55), m_gold, major_seg=10, minor_seg=5, rot=(math.pi * 0.5, 0, 0))

    # Windows on beer hall sides
    for wy in (-2.0, 0.0, 2.0):
        add_window(f"bh_wl_{wy}", 1.15, 1.25, (tx - tw * 0.5, ty + wy, 2.0), face="-X",
                   frame_mat=m_wood, glass_mat=m_glass, cols=2)

    # 2. Red-and-white striped Circus Tent (front-right-center)
    cx, cy = 2.1, -2.15
    for i in range(12):
        ang = i * (2.0 * math.pi / 12.0)
        cm = m_red if i % 2 == 0 else m_bav_white
        r = 2.45
        p1 = (cx + math.cos(ang) * r, cy + math.sin(ang) * r)
        p2 = (cx + math.cos(ang + 2 * math.pi / 12) * r, cy + math.sin(ang + 2 * math.pi / 12) * r)
        bm = bmesh.new()
        v0 = bm.verts.new((p1[0], p1[1], 0.08))
        v1 = bm.verts.new((p2[0], p2[1], 0.08))
        v2 = bm.verts.new((p2[0], p2[1], 2.55))
        v3 = bm.verts.new((p1[0], p1[1], 2.55))
        bm.faces.new((v0, v1, v2, v3))
        _link_obj(f"circ_w{i}", _finalize_bm(bm), mat=cm)
        bm2 = bmesh.new()
        t0 = bm2.verts.new((p1[0] * 1.04 - cx * 0.04, p1[1] * 1.04 - cy * 0.04, 2.50))
        t1 = bm2.verts.new((p2[0] * 1.04 - cx * 0.04, p2[1] * 1.04 - cy * 0.04, 2.50))
        t2 = bm2.verts.new((cx, cy, 4.95))
        bm2.faces.new((t0, t1, t2))
        _link_obj(f"circ_r{i}", _finalize_bm(bm2), mat=cm)
    add_cyl("circ_finial", 0.06, 0.95, (cx, cy, 5.35), m_gold, verts=8)
    add_box("circ_flag", (0.72, 0.05, 0.36), (cx + 0.36, cy, 5.65), m_bav_blue)

    # 3. 3D Rotating FERRIS WHEEL (back-right) — hub object strictly named `spinWheel`!
    hx, hy, hz = 4.65, 2.65, 5.35
    wr = 3.85
    # Static A-frame support legs
    for dy_sgn in (-0.65, 0.65):
        for dx_sgn in (-2.05, 2.05):
            add_rod(f"fw_leg_{dy_sgn}_{dx_sgn}",
                    (hx + dx_sgn, hy + dy_sgn, 0.08), (hx, hy + dy_sgn, hz),
                    0.12, m_steel, verts=8)
    # Axle hub shaft (static)
    add_cyl("fw_axle", 0.22, 1.55, (hx, hy, hz), m_gold, verts=12, rot=(math.pi * 0.5, 0, 0))

    # Rotating hub Empty strictly named `spinWheel`!
    # Wheel lies in Blender X-Z plane (front faces -Y -> Three +Z), so Three.js rotation.z spins it cleanly!
    hub = bpy.data.objects.new("spinWheel", None)
    bpy.context.scene.collection.objects.link(hub)
    hub.location = (hx, hy, hz)
    hub.rotation_euler = (0, 0, 0)

    for dy_sgn in (-0.36, 0.36):
        add_torus(f"fw_rim_{dy_sgn}", wr, 0.11, (0, dy_sgn, 0), m_steel,
                  major_seg=24, minor_seg=6, rot=(math.pi * 0.5, 0, 0), parent=hub)
        add_torus(f"fw_rim_in_{dy_sgn}", wr * 0.62, 0.07, (0, dy_sgn, 0), m_gold,
                  major_seg=18, minor_seg=5, rot=(math.pi * 0.5, 0, 0), parent=hub)
    n_gond = 10
    g_mats = [m_red, m_bav_blue, m_gold, m_cyan, m_orange]
    for i in range(n_gond):
        ang = i * (2.0 * math.pi / n_gond)
        gx = math.cos(ang) * wr
        gz = math.sin(ang) * wr
        for dy_sgn in (-0.36, 0.36):
            add_rod(f"fw_sp_{i}_{dy_sgn}", (0, dy_sgn, 0), (gx, dy_sgn, gz), 0.045, m_steel, verts=5, parent=hub)
        # Gondola cabin mounted between twin rims
        add_box(f"fw_gond_{i}", (0.68, 0.62, 0.72), (gx, 0, gz), g_mats[i % 5], bevel=0.06, parent=hub)
        add_box(f"fw_gcap_{i}", (0.72, 0.66, 0.10), (gx, 0, gz + 0.38), m_bav_white, parent=hub)

    apply_and_export("oktoberfest", exclude_ancestor="spinWheel")


# ==============================================================================
# 7. BANK — Großbank Marienplatz (Columns + Vault-Wheel Pediment + Copper Dome)
# ==============================================================================

def build_bank():
    clear_scene()
    m_stone = mat_stone("bank_stone", "#d8d5cc", rough=0.78)
    m_granite = mat_stone("bank_granite", "#8c8f91", rough=0.84)
    m_copper = mat_metal("verdigris_copper", "#4f8b7a", rough=0.45, metallic=0.58)
    m_brass = mat_metal("bank_brass", "#d4a63a", rough=0.22, metallic=0.88)
    m_glass = mat_glass("bank_glass", "#1e3246", rough=0.14, metallic=0.30)

    w, d, h = 12.2, 8.6, 6.9
    fy = -d * 0.5
    # Stepped granite plinth + front grand staircase
    add_box("plinth", (w + 0.8, d + 0.8, 0.72), (0, -0.1, 0.36), m_granite, bevel=0.03)
    for si in range(3):
        add_box(f"step_{si}", (7.2 - si * 0.3, 1.9 - si * 0.45, 0.22),
                (0, fy - 0.85 + si * 0.22, 0.11 + si * 0.20), m_granite)

    # Main masonry hall
    add_box("body", (w, d - 1.0, h), (0, 0.5, 0.72 + h * 0.5), m_stone, bevel=0.04)
    add_box("cornice", (w + 0.55, d + 0.45, 0.42), (0, 0.1, 0.72 + h + 0.18), m_stone, bevel=0.03)
    add_box("parapet", (w + 0.2, d - 0.6, 0.68), (0, 0.4, 0.72 + h + 0.68), m_stone, bevel=0.02)

    # 4 monumental fluted columns framing the portico
    py = fy - 0.35
    for cx in (-3.25, -1.08, 1.08, 3.25):
        add_cyl(f"col_b_{cx}", 0.54, 0.36, (cx, py, 0.90), m_granite, verts=10)
        add_cyl(f"col_{cx}", 0.42, 6.1, (cx, py, 0.72 + 3.25), m_stone, verts=12, r_top=0.37)
        add_box(f"col_c_{cx}", (1.02, 1.02, 0.34), (cx, py, 0.72 + 6.45), m_stone)
    add_box("architrave", (7.9, 1.85, 0.62), (0, py + 0.45, 0.72 + 6.86), m_stone, bevel=0.02)

    # Triangular pediment with golden circular VAULT-WHEEL relief!
    bm = bmesh.new()
    v = [
        bm.verts.new((-4.15, py - 0.48, 0.72 + 7.15)),
        bm.verts.new((4.15, py - 0.48, 0.72 + 7.15)),
        bm.verts.new((0, py - 0.48, 0.72 + 9.25)),
        bm.verts.new((-4.15, py + 1.25, 0.72 + 7.15)),
        bm.verts.new((4.15, py + 1.25, 0.72 + 7.15)),
        bm.verts.new((0, py + 1.25, 0.72 + 9.25)),
    ]
    bm.faces.new((v[0], v[1], v[2]))
    bm.faces.new((v[3], v[5], v[4]))
    bm.faces.new((v[0], v[3], v[4], v[1]))
    bm.faces.new((v[0], v[2], v[5], v[3]))
    bm.faces.new((v[1], v[4], v[5], v[2]))
    _link_obj("pediment", _finalize_bm(bm), mat=m_stone)
    # Golden circular vault-wheel relief
    vz = 0.72 + 7.98
    add_torus("vault_rim", 0.68, 0.09, (0, py - 0.56, vz), m_brass, major_seg=16, minor_seg=6, rot=(math.pi * 0.5, 0, 0))
    add_cyl("vault_hub", 0.18, 0.18, (0, py - 0.56, vz), m_brass, verts=10, rot=(math.pi * 0.5, 0, 0))
    for i in range(6):
        a = i * math.pi / 3.0
        add_rod(f"v_sp_{i}", (0, py - 0.56, vz), (math.cos(a) * 0.64, py - 0.56, vz + math.sin(a) * 0.64),
                0.045, m_brass, verts=6)

    # Armored brass arched entrance door
    add_door("bank_door", 2.15, 3.25, (0, 0.5 - (d - 1.0) * 0.5, 0.72), face="-Y",
             frame_mat=m_granite, leaf_mat=m_brass, glass_mat=m_glass, handle_mat=m_granite,
             double=True, arched=True)
    # Tall flanking barred arched windows
    for wx in (-4.85, 4.85):
        add_window(f"bw_f_{wx}", 1.42, 3.45, (wx, 0.5 - (d - 1.0) * 0.5, 3.75), face="-Y",
                   frame_mat=m_granite, glass_mat=m_glass, sill_mat=m_granite, cols=2, rows=2,
                   arched=True, barred=True)
    for rx in (-3.6, 0.0, 3.6):
        add_window(f"bw_b_{rx}", 1.55, 3.15, (rx, 0.5 + (d - 1.0) * 0.5, 3.75), face="+Y",
                   frame_mat=m_granite, glass_mat=m_glass, sill_mat=m_granite, cols=2, rows=2, arched=True)

    # Oxidized green copper dome + gilded finial
    dz = 0.72 + h + 0.95
    add_cyl("dome_drum", 2.75, 1.35, (0, 0.85, dz + 0.65), m_stone, verts=16)
    add_sphere("copper_dome", 2.68, (0, 0.85, dz + 1.25), m_copper, segs=16, rings=9, scale=(1, 1, 0.78))
    add_cyl("lantern", 0.65, 1.15, (0, 0.85, dz + 3.45), m_copper, verts=8)
    add_cyl("dome_spire", 0.14, 1.45, (0, 0.85, dz + 4.45), m_brass, verts=8, r_top=0.02)

    apply_and_export("bank")


# ==============================================================================
# 8. CARETERIA — Careteria & Impro-Theater
# ==============================================================================

def build_careteria():
    clear_scene()
    m_ochre = mat_plaster("care_ochre", "#d9a441", rough=0.80)
    m_trim = mat_plaster("care_cream", "#f4ebd7", rough=0.78)
    m_terra = mat_roof("care_terra", "#b25238", rough=0.72)
    m_red = mat_plaster("theater_red", "#c62828", rough=0.72)
    m_white = mat_plaster("theater_white", "#f8fafc", rough=0.75)
    m_dark = mat_metal("truss_dark", "#272b33", rough=0.38, metallic=0.75)
    m_curtain = mat_plaster("velvet_curt", "#6b1522", rough=0.86)
    m_wood = mat_wood("cafe_wood", "#6b4328", rough=0.78)
    m_glass = mat_glass("care_glass", "#2b465e", rough=0.14, metallic=0.25)
    m_spot = mat_glow("stage_spot", "#fef08a", strength=3.0)
    m_pave = mat_stone("terrace_stone", "#b4b0a5", rough=0.86)

    w, d, h = 10.2, 7.6, 7.4
    fy = -d * 0.5
    add_box("terrace", (12.0, 9.6, 0.08), (0, -0.8, 0.04), m_pave, bevel=0.01)
    add_box("body", (w, d, h), (0, 0.2, 0.08 + h * 0.5), m_ochre, bevel=0.03)
    add_box("cornice", (w + 0.4, d + 0.4, 0.30), (0, 0.2, 0.08 + h), m_trim, bevel=0.02)
    add_gable_roof("roof", w, d, 0.08 + h + 0.14, 0.08 + h + 2.15, (0, 0.2),
                   m_ochre, m_terra, eave_x=0.32, eave_y=0.32, thick=0.16, mat_trim=m_dark)

    # Scalloped red-white theater awning spanning front entrance
    add_awning("theater_awning", 7.8, 1.55, (-0.4, fy + 0.2, 3.05), face="-Y",
               mat_a=m_red, mat_b=m_white, stripes=10, drop=0.45)

    # Theater entrance & ticket window
    add_door("theater_door", 1.75, 2.45, (-1.8, fy + 0.2, 0.08), face="-Y",
             frame_mat=m_trim, leaf_mat=m_wood, glass_mat=m_glass, double=True)
    add_window("cafe_front_w", 2.8, 1.65, (1.85, fy + 0.2, 1.55), face="-Y",
               frame_mat=m_trim, glass_mat=m_glass, sill_mat=m_trim, cols=3)

    # Small protruding lit stage balcony w/ spotlight truss!
    by = fy - 0.55
    add_box("stage_deck", (3.8, 1.45, 0.22), (-1.4, by, 3.62), m_dark, bevel=0.02)
    add_box("stage_back", (3.6, 0.16, 2.55), (-1.4, fy + 0.22, 4.92), m_curtain)
    # Truss frame overhead
    for sx in (-3.1, 0.3):
        add_cyl(f"tr_p_{sx}", 0.055, 2.85, (sx, by - 0.55, 5.05), m_dark, verts=6)
    add_rod("tr_top", (-3.15, by - 0.55, 6.45), (0.35, by - 0.55, 6.45), 0.065, m_dark, verts=6)
    for lx in (-2.4, -1.4, -0.4):
        add_cyl(f"spot_{lx}", 0.12, 0.22, (lx, by - 0.52, 6.26), m_dark, verts=8, rot=(0.45, 0, 0))
        add_sphere(f"sbulb_{lx}", 0.09, (lx, by - 0.44, 6.16), m_spot, segs=8, rings=6)

    # Upper windows
    add_window("u_win_r", 1.95, 1.45, (2.35, fy + 0.2, 5.35), face="-Y",
               frame_mat=m_trim, glass_mat=m_glass, sill_mat=m_trim, shutters_mat=m_red, cols=2)
    for rx in (-2.6, 0.0, 2.6):
        add_window(f"bk_{rx}", 1.35, 1.40, (rx, d * 0.5 + 0.2, 5.25), face="+Y",
                   frame_mat=m_trim, glass_mat=m_glass, cols=2)

    # Outdoor umbrella café tables
    add_bistro_table("tbl_1", (2.35, fy - 1.75, 0.08), umb_mat=m_red, umb_mat2=m_white)
    add_bistro_table("tbl_2", (4.35, fy - 0.95, 0.08), umb_mat=m_white, umb_mat2=m_red)

    apply_and_export("careteria")


# ==============================================================================
# 9. JUWELIER — Navy & Cream Parisian Corner Boutique + Glowing Cyan Diamond
# ==============================================================================

def build_juwelier():
    clear_scene()
    m_navy = mat_plaster("juw_navy", "#1d2b44", rough=0.58)
    m_cream = mat_plaster("juw_cream", "#efe6d4", rough=0.80)
    m_gold = mat_metal("juw_gold", "#d4a93a", rough=0.20, metallic=0.90)
    m_slate = mat_roof("juw_slate", "#323b47", rough=0.66)
    m_velvet = mat_plaster("red_velvet", "#9b1c2c", rough=0.88)
    m_glass = mat_glass("juw_glass", "#1d3552", rough=0.12, metallic=0.22, alpha=0.65)
    m_diamond = mat_glow("cyan_diamond", "#38bdf8", strength=3.2, rough=0.12)
    m_gem_small = mat_glow("small_gem", "#e0f2fe", strength=2.0)

    w, d, h = 9.4, 7.6, 7.6
    fy = -d * 0.5
    # Ground navy boutique storefront + cream upper stories
    add_box("ground_navy", (w, d, 3.35), (0, 0, 1.675), m_navy, bevel=0.03)
    add_box("gold_band", (w + 0.24, d + 0.24, 0.20), (0, 0, 3.42), m_gold, bevel=0.02)
    add_box("upper_cream", (w, d, h - 3.35), (0, 0, 3.45 + (h - 3.35) * 0.5), m_cream, bevel=0.03)
    add_box("cornice", (w + 0.36, d + 0.36, 0.28), (0, 0, h + 0.14), m_gold, bevel=0.02)
    add_hip_roof("mansard", w, d, h + 0.25, h + 2.05, (0, 0), m_slate, eave=0.22)

    # Gilded arched display vitrines with red velvet plinths & gems inside!
    for vx in (-2.75, 2.75):
        add_box(f"vit_back_{vx}", (2.15, 0.12, 2.25), (vx, fy + 0.42, 1.62), m_velvet)
        add_box(f"vit_plinth_{vx}", (1.65, 0.42, 0.72), (vx, fy + 0.18, 0.85), m_velvet, bevel=0.02)
        add_ico(f"vit_gem_{vx}", 0.18, (vx, fy + 0.18, 1.40), m_gem_small, subdiv=0, rot=(0, 0, 0.4))
        add_window(f"vit_w_{vx}", 2.15, 2.05, (vx, fy, 1.72), face="-Y",
                   frame_mat=m_gold, glass_mat=m_glass, sill_mat=m_gold, arched=True, cols=1)

    # Center brass-framed boutique entrance door
    add_door("juw_door", 1.55, 2.65, (0, fy, 0.04), face="-Y",
             frame_mat=m_gold, leaf_mat=m_glass, handle_mat=m_gold, double=True, arched=True)

    # Upper Parisian windows
    for wx in (-2.75, 0.0, 2.75):
        add_window(f"jw_u_{wx}", 1.32, 1.85, (wx, fy, 5.55), face="-Y",
                   frame_mat=m_gold, glass_mat=m_glass, sill_mat=m_gold, cols=2)
        add_window(f"jw_b_{wx}", 1.32, 1.65, (wx, d * 0.5, 5.55), face="+Y",
                   frame_mat=m_gold, glass_mat=m_glass, sill_mat=m_cream, cols=2)

    # Glowing faceted 3D CYAN DIAMOND crest above entrance!
    dz = 4.25
    add_box("dm_bracket", (1.25, 0.42, 0.24), (0, fy - 0.28, dz - 0.82), m_gold, bevel=0.02)
    bm = bmesh.new()
    top = bm.verts.new((0, 0, 0.52))
    bot = bm.verts.new((0, 0, -0.78))
    ring = [bm.verts.new((math.cos(i * math.pi / 4) * 0.72, math.sin(i * math.pi / 4) * 0.72, 0.16)) for i in range(8)]
    for i in range(8):
        ni = (i + 1) % 8
        bm.faces.new((ring[i], ring[ni], top))
        bm.faces.new((ring[ni], ring[i], bot))
    _link_obj("cyan_diamond_crest", _finalize_bm(bm), loc=(0, fy - 0.52, dz + 0.15), mat=m_diamond)

    apply_and_export("juwelier")


# ==============================================================================
# 10. MEDIAMARKT — Bold Crimson-Red Electronics Superstore
# ==============================================================================

def build_mediamarkt():
    clear_scene()
    m_red = mat_plaster("mm_crimson", "#dc2626", rough=0.45)
    m_white = mat_plaster("mm_white", "#f8fafc", rough=0.52)
    m_dark = mat_metal("mm_charcoal", "#1f2937", rough=0.42, metallic=0.55)
    m_silver = mat_metal("mm_silver", "#cbd5e1", rough=0.28, metallic=0.80)
    m_glass = mat_glass("mm_glass", "#33546e", rough=0.14, metallic=0.30)
    m_pave = mat_stone("mm_plaza", "#7b8087", rough=0.88)
    m_glow = mat_glow("mm_sign_glow", "#fef2f2", strength=2.2)

    w, d, h = 13.4, 8.8, 5.8
    fy = -d * 0.5
    add_box("plaza", (14.4, 10.4, 0.08), (0, -0.6, 0.04), m_pave, bevel=0.01)
    add_box("plinth", (w + 0.12, d + 0.12, 0.34), (0, 0.1, 0.21), m_dark)
    add_box("main_box", (w, d, h), (0, 0.1, 0.08 + h * 0.5), m_red, bevel=0.04)
    add_box("coping", (w + 0.24, d + 0.24, 0.26), (0, 0.1, 0.08 + h + 0.10), m_dark, bevel=0.02)

    # Crisp white-red cantilevered entrance cube projecting forward!
    add_box("entry_cube", (6.2, 2.45, 4.45), (0, fy - 0.85, 2.30), m_white, bevel=0.04)
    add_box("entry_red_band", (6.3, 2.52, 0.92), (0, fy - 0.85, 3.85), m_red, bevel=0.02)
    add_box("entry_glow_bar", (4.8, 0.10, 0.42), (0, fy - 2.12, 3.85), m_glow)
    # Automatic glass sliding doors
    add_box("auto_glass", (3.65, 0.12, 2.48), (0, fy - 2.02, 1.32), m_glass)
    for mx in (-1.82, -0.62, 0.62, 1.82):
        add_box(f"ad_m_{mx}", (0.10, 0.18, 2.52), (mx, fy - 2.04, 1.34), m_silver)
    # Safety bollards
    for bx in (-2.5, -1.9, 1.9, 2.5):
        add_cyl(f"bol_{bx}", 0.08, 0.85, (bx, fy - 2.55, 0.50), m_dark, verts=8)

    # Storefront side display glazing
    for sx in (-4.8, 4.8):
        add_window(f"mm_win_{sx}", 2.6, 2.4, (sx, fy + 0.1, 1.85), face="-Y",
                   frame_mat=m_dark, glass_mat=m_glass, sill_mat=m_dark, cols=2)

    # Shopping cart bay (front-left)
    cbx, cby = -4.95, fy - 1.35
    add_box("cart_roof", (2.8, 1.6, 0.10), (cbx, cby, 2.15), m_silver)
    for cx in (-1.25, 1.25):
        for cy in (-0.65, 0.65):
            add_cyl(f"cp_{cx}_{cy}", 0.04, 2.08, (cbx + cx, cby + cy, 1.12), m_dark, verts=6)
    for i in range(4):
        add_box(f"cart_{i}", (0.55, 0.45, 0.62), (cbx - 0.8 + i * 0.42, cby, 0.52), m_silver, bevel=0.02)

    # Rooftop AC / HVAC units
    for ax in (-3.6, 0.5, 3.8):
        add_box(f"hvac_{ax}", (2.15, 1.55, 0.92), (ax, 1.2, h + 0.64), m_silver, bevel=0.03)
        add_cyl(f"hfan_{ax}", 0.48, 0.14, (ax, 1.2, h + 1.14), m_dark, verts=12)

    apply_and_export("mediamarkt")


# ==============================================================================
# 11. MCFIT — Charcoal/Yellow/Red Gym + Rooftop Barbell + Outdoor Boxing Ring
# ==============================================================================

def build_mcfit():
    clear_scene()
    m_char = mat_plaster("mc_charcoal", "#2e3338", rough=0.72)
    m_yel = mat_metal("mc_yellow", "#eab308", rough=0.30, metallic=0.25)
    m_red = mat_metal("mc_red", "#dc2626", rough=0.32, metallic=0.25)
    m_blue = mat_metal("mc_blue", "#2563eb", rough=0.38, metallic=0.15)
    m_white = mat_plaster("mc_white", "#f1f5f9", rough=0.70)
    m_steel = mat_metal("mc_steel", "#94a3b8", rough=0.22, metallic=0.88)
    m_iron = mat_metal("mc_iron", "#181a1f", rough=0.35, metallic=0.82)
    m_glass = mat_glass("mc_glass", "#fde68a", rough=0.14, metallic=0.20,
                        emission_hex="#f59e0b", emission_strength=0.38)
    m_pad = mat_stone("mc_pad", "#4b5563", rough=0.88)

    add_box("ground", (14.4, 10.2, 0.08), (0, -0.4, 0.04), m_pad, bevel=0.01)

    # Main gym box (left/center)
    gw, gd, gh = 9.0, 7.6, 5.9
    gx, gy = -2.2, 0.5
    fy = gy - gd * 0.5
    add_box("gym_body", (gw, gd, gh), (gx, gy, 0.08 + gh * 0.5), m_char, bevel=0.04)
    # Yellow & red signature fascia bands
    add_box("band_yel", (gw + 0.22, gd + 0.22, 0.55), (gx, gy, gh - 0.15), m_yel, bevel=0.02)
    add_box("band_red", (gw + 0.24, gd + 0.24, 0.26), (gx, gy, gh - 0.55), m_red)

    # Tall illuminated glass weight-room facade
    add_box("gym_glass", (gw - 1.2, 0.08, 3.85), (gx, fy - 0.03, 2.25), m_glass)
    for mx in (-5.9, -4.1, -2.2, -0.3, 1.5):
        add_box(f"gm_{mx}", (0.12, 0.16, 3.95), (mx, fy - 0.05, 2.25), m_iron)
    add_door("gym_door", 1.8, 2.35, (gx, fy, 0.08), face="-Y",
             frame_mat=m_yel, leaf_mat=m_iron, handle_mat=m_steel, double=True)

    # Giant rooftop 3D BARBELL emblem!
    bz = gh + 1.55
    for sx in (-1.35, 1.35):
        add_cyl(f"bb_sup_{sx}", 0.08, 1.55, (gx + sx, gy - 1.2, gh + 0.78), m_steel, verts=8)
    add_cyl("bb_bar", 0.12, 5.2, (gx, gy - 1.2, bz), m_steel, verts=10, rot=(0, math.pi * 0.5, 0))
    for px in (-2.15, -1.78, 1.78, 2.15):
        r = 0.85 if abs(px) < 2.0 else 0.65
        add_cyl(f"bb_pl_{px}", r, 0.22, (gx + px, gy - 1.2, bz), m_iron, verts=14, rot=(0, math.pi * 0.5, 0))
        add_torus(f"bb_rim_{px}", r, 0.05, (gx + px, gy - 1.2, bz), m_yel, major_seg=14, minor_seg=5, rot=(0, math.pi * 0.5, 0))

    # Attached outdoor BOXING RING (right side)
    rx, ry, rs = 4.65, -0.35, 4.1
    add_box("ring_base", (rs, rs, 0.68), (rx, ry, 0.42), m_char, bevel=0.03)
    add_box("ring_mat", (rs - 0.2, rs - 0.2, 0.08), (rx, ry, 0.80), m_white)
    # 4 corner posts + red/white/blue ropes
    hs = rs * 0.45
    post_cols = [m_red, m_blue, m_white, m_red]
    corners = [(-hs, -hs), (hs, -hs), (hs, hs), (-hs, hs)]
    for i, (cx, cy) in enumerate(corners):
        add_cyl(f"rp_{i}", 0.10, 1.38, (rx + cx, ry + cy, 1.48), post_cols[i], verts=8)
    rope_mats = [m_red, m_white, m_blue]
    for ri, rz in enumerate((1.15, 1.52, 1.88)):
        for i in range(4):
            ni = (i + 1) % 4
            p1 = (rx + corners[i][0], ry + corners[i][1], rz)
            p2 = (rx + corners[ni][0], ry + corners[ni][1], rz)
            add_rod(f"rope_{ri}_{i}", p1, p2, 0.038, rope_mats[ri], verts=6)
    # Corner steps up to ring
    add_box("ring_step", (0.85, 0.55, 0.36), (rx, ry - rs * 0.5 - 0.26, 0.26), m_steel)

    apply_and_export("mcfit")


# ==============================================================================
# 12. HAFENPUB — Weathered Dark-Brick Pub + Portholes + Anchor + Life Buoy
# ==============================================================================

def build_hafenpub():
    clear_scene()
    m_brick = mat_plaster("harbor_brick", "#6d3b32", rough=0.86)
    m_slate = mat_roof("harbor_slate", "#2f3742", rough=0.72)
    m_wood = mat_wood("veranda_wood", "#6b472b", rough=0.82)
    m_plank = mat_wood("saloon_wood", "#4e301d", rough=0.78)
    m_brass = mat_metal("porthole_brass", "#c89b3c", rough=0.26, metallic=0.86)
    m_rust = mat_metal("anchor_rust", "#5c3426", rough=0.68, metallic=0.65)
    m_red = mat_plaster("buoy_red", "#dc2626", rough=0.65)
    m_white = mat_plaster("buoy_white", "#f8fafc", rough=0.68)
    m_glass = mat_glass("pub_glass", "#f5c26b", rough=0.16, metallic=0.20,
                        emission_hex="#d97706", emission_strength=0.42)
    m_lamp = mat_glow("brass_lamp", "#fef08a", strength=2.4)

    w, d, h = 9.8, 6.8, 5.2
    fy = -d * 0.5
    # Raised wooden porch veranda
    add_box("veranda", (w + 0.8, 2.2, 0.42), (0, fy - 1.0, 0.21), m_wood, bevel=0.02)
    add_box("v_step", (2.8, 0.72, 0.20), (0, fy - 2.38, 0.10), m_wood)
    # Main dark brick pub
    add_box("body", (w, d, h), (0, 0.2, 0.42 + h * 0.5), m_brick, bevel=0.04)
    add_gable_roof("roof", w, d, 0.42 + h, 0.42 + h + 2.55, (0, 0.2),
                   m_brick, m_slate, eave_x=0.38, eave_y=0.45, thick=0.18, mat_trim=m_rust)
    add_box("chimney", (0.85, 0.85, 2.1), (3.1, 1.3, 0.42 + h + 2.35), m_brick, bevel=0.02)

    # Porch overhang roof + timber posts + railings
    add_box("porch_roof", (w + 1.0, 2.45, 0.16), (0, fy - 0.95, 3.35), m_slate, rot=(0.22, 0, 0), bevel=0.02)
    for px in (-4.8, -1.65, 1.65, 4.8):
        add_cyl(f"pp_{px}", 0.09, 2.75, (px, fy - 1.92, 1.78), m_wood, verts=8)
    for rx in (-3.22, 3.22):
        add_box(f"pr_{rx}", (3.0, 0.10, 0.10), (rx, fy - 1.92, 1.25), m_wood)
        for j in range(-2, 3):
            add_cyl(f"pk_{rx}_{j}", 0.04, 0.82, (rx + j * 0.6, fy - 1.92, 0.82), m_wood, verts=6)

    # Saloon double door + warm brass porch lanterns
    add_door("saloon_door", 1.75, 2.32, (0, fy + 0.2, 0.42), face="-Y",
             frame_mat=m_wood, leaf_mat=m_plank, handle_mat=m_brass, double=True)
    for lx in (-1.35, 1.35):
        add_sphere(f"plamp_{lx}", 0.14, (lx, fy + 0.02, 2.55), m_lamp, segs=8, rings=6)

    # Iconic BRASS PORTHOLE circular windows!
    for wx in (-3.15, 3.15):
        add_cyl(f"ph_gl_{wx}", 0.62, 0.08, (wx, fy + 0.16, 1.95), m_glass, verts=16, rot=(math.pi * 0.5, 0, 0))
        add_torus(f"ph_rm_{wx}", 0.64, 0.10, (wx, fy + 0.12, 1.95), m_brass, major_seg=16, minor_seg=6, rot=(math.pi * 0.5, 0, 0))
        add_window(f"pub_u_{wx}", 1.15, 1.15, (wx, fy + 0.18, 4.25), face="-Y",
                   frame_mat=m_wood, glass_mat=m_glass, cols=2)
    add_window("pub_bk", 2.0, 1.35, (0, d * 0.5 + 0.2, 2.25), face="+Y",
               frame_mat=m_wood, glass_mat=m_glass, cols=2)

    # Giant rusty 3D SHIP ANCHOR mounted above the saloon door!
    az = 4.65
    ay = fy - 0.12
    add_cyl("anc_shank", 0.11, 1.95, (0, ay, az), m_rust, verts=8)
    add_cyl("anc_stock", 0.08, 1.25, (0, ay, az + 0.65), m_rust, verts=8, rot=(0, math.pi * 0.5, 0))
    add_torus("anc_ring", 0.22, 0.05, (0, ay, az + 1.05), m_brass, major_seg=12, minor_seg=5, rot=(math.pi * 0.5, 0, 0))
    for sgn in (-1, 1):
        add_rod(f"anc_arm_{sgn}", (0, ay, az - 0.92), (sgn * 0.78, ay, az - 0.42), 0.10, m_rust, verts=7)
        add_cyl(f"anc_fl_{sgn}", 0.16, 0.34, (sgn * 0.84, ay, az - 0.28), m_rust, verts=4, rot=(0, sgn * 0.65, 0), r_top=0.02)

    # Red-and-white life buoy hanging on wall
    bx, by, bz = -4.25, fy + 0.06, 2.25
    add_torus("buoy_w", 0.44, 0.11, (bx, by, bz), m_white, major_seg=16, minor_seg=6, rot=(math.pi * 0.5, 0, 0))
    for a in (0, math.pi * 0.5, math.pi, math.pi * 1.5):
        add_box(f"buoy_r_{a}", (0.18, 0.24, 0.18), (bx + math.cos(a) * 0.44, by, bz + math.sin(a) * 0.44), m_red)

    # Clustered oak beer barrels on veranda
    add_barrel("brl_1", (3.65, fy - 1.2, 0.86))
    add_barrel("brl_2", (4.35, fy - 1.15, 0.86))
    add_barrel("brl_3", (4.0, fy - 1.2, 1.72))

    apply_and_export("hafenpub")


# ==============================================================================
# 13. POLIZEI — Bavarian Blue-and-White Police Headquarters
# ==============================================================================

def build_polizei():
    clear_scene()
    m_white = mat_plaster("pol_white", "#f1f5f9", rough=0.72)
    m_blue = mat_metal("pol_blue", "#1d4ed8", rough=0.32, metallic=0.25)
    m_dark = mat_metal("pol_dark", "#1e293b", rough=0.40, metallic=0.60)
    m_gold = mat_metal("pol_gold", "#eab308", rough=0.22, metallic=0.88)
    m_silver = mat_metal("pol_silver", "#cbd5e1", rough=0.26, metallic=0.82)
    m_glass = mat_glass("pol_glass", "#1e3a5f", rough=0.14, metallic=0.30)
    m_lightbar = mat_glow("pol_lightbar", "#3b82f6", strength=3.6, rough=0.15)
    m_red_glow = mat_glow("pol_beacon", "#ef4444", strength=3.2)
    m_red = mat_plaster("boom_red", "#dc2626", rough=0.60)

    w, d, h = 11.4, 8.2, 7.2
    fy = -d * 0.5
    add_box("plinth", (w + 0.2, d + 0.2, 0.42), (0, 0.2, 0.21), m_dark)
    add_box("body", (w, d, h), (0, 0.2, 0.42 + h * 0.5), m_white, bevel=0.04)
    # Bavarian blue patrol stripes around building
    add_box("stripe_1", (w + 0.14, d + 0.14, 0.58), (0, 0.2, 3.25), m_blue)
    add_box("stripe_2", (w + 0.14, d + 0.14, 0.34), (0, 0.2, 7.18), m_blue)
    add_box("roof_cap", (w + 0.28, d + 0.28, 0.24), (0, 0.2, 0.42 + h + 0.08), m_dark, bevel=0.02)

    # Recessed glass entrance portal under canopy + GLOWING BLUE LIGHTBAR
    add_door("pol_entry", 2.35, 2.55, (0, fy + 0.22, 0.08), face="-Y",
             frame_mat=m_blue, leaf_mat=m_glass, handle_mat=m_silver, double=True, step_mat=m_dark)
    add_box("pol_canopy", (4.2, 1.85, 0.24), (0, fy - 0.65, 3.05), m_blue, bevel=0.02)
    add_box("lightbar", (2.65, 0.32, 0.26), (0, fy - 1.38, 3.30), m_lightbar, bevel=0.05)

    # Golden Bavarian star shield emblem above canopy
    add_cyl("shield_base", 0.65, 0.14, (0, fy + 0.14, 4.78), m_blue, verts=6, rot=(math.pi * 0.5, 0, 0))
    add_torus("shield_rim", 0.68, 0.08, (0, fy + 0.08, 4.78), m_gold, major_seg=6, minor_seg=5, rot=(math.pi * 0.5, 0, 0))
    add_cyl("shield_star", 0.38, 0.18, (0, fy + 0.06, 4.78), m_gold, verts=6, rot=(math.pi * 0.5, 0, 0))

    # Symmetrical ribbon windows
    for wx in (-3.65, 3.65):
        add_window(f"pw1_{wx}", 2.25, 1.35, (wx, fy + 0.2, 1.85), face="-Y",
                   frame_mat=m_dark, glass_mat=m_glass, sill_mat=m_blue, cols=3)
        add_window(f"pw2_{wx}", 2.25, 1.35, (wx, fy + 0.2, 5.15), face="-Y",
                   frame_mat=m_dark, glass_mat=m_glass, sill_mat=m_blue, cols=3)
    for rx in (-3.6, 0, 3.6):
        add_window(f"pb_{rx}", 2.15, 1.35, (rx, d * 0.5 + 0.2, 5.15), face="+Y",
                   frame_mat=m_dark, glass_mat=m_glass, cols=3)

    # Rooftop radio antenna mast with red beacon tip
    mz = 0.42 + h + 0.15
    add_cyl("ant_mast", 0.08, 4.2, (3.2, 1.4, mz + 2.1), m_silver, verts=6, r_top=0.03)
    add_box("ant_dish", (0.85, 0.18, 0.12), (3.2, 1.4, mz + 2.8), m_silver)
    add_box("ant_dish2", (0.18, 0.85, 0.12), (3.2, 1.4, mz + 3.4), m_silver)
    add_sphere("ant_beacon", 0.14, (3.2, 1.4, mz + 4.28), m_red_glow, segs=8, rings=6)

    # Parking boom barrier (front-right corner)
    add_box("boom_post", (0.36, 0.36, 1.15), (4.65, fy - 1.35, 0.58), m_blue, bevel=0.02)
    for i in range(5):
        add_box(f"boom_s{i}", (0.58, 0.08, 0.12), (5.0 + i * 0.58, fy - 1.35, 0.98),
                m_red if i % 2 == 0 else m_white)

    apply_and_export("polizei")


# ==============================================================================
# 14. KREDITHAI — Dark Anthracite & Bordeaux Back-Alley Finance Office
# ==============================================================================

def build_kredithai():
    clear_scene()
    m_anth = mat_plaster("kh_anthracite", "#2d3138", rough=0.80)
    m_bord = mat_plaster("kh_bordeaux", "#5b2333", rough=0.76)
    m_iron = mat_metal("kh_iron", "#17191d", rough=0.45, metallic=0.84)
    m_gold = mat_metal("kh_gold", "#d4a63a", rough=0.22, metallic=0.88)
    m_glass = mat_glass("kh_glass", "#1c242e", rough=0.18, metallic=0.25)
    m_amber = mat_glow("kh_amber", "#f59e0b", strength=1.8)

    w, d, h = 9.6, 7.2, 6.8
    fy = -d * 0.5
    add_box("plinth", (w + 0.16, d + 0.16, 0.38), (0, 0, 0.19), m_iron)
    add_box("ground_b", (w, d, 3.0), (0, 0, 1.88), m_bord, bevel=0.03)
    add_box("upper_b", (w, d, h - 3.0), (0, 0, 3.38 + (h - 3.0) * 0.5), m_anth, bevel=0.03)
    add_box("cornice", (w + 0.42, d + 0.42, 0.34), (0, 0, h + 0.45), m_iron, bevel=0.02)

    # Barred ground-floor windows & louvered shuttered upper windows
    for wx in (-2.9, 2.9):
        add_window(f"kg_{wx}", 1.65, 1.55, (wx, fy, 1.85), face="-Y",
                   frame_mat=m_iron, glass_mat=m_glass, sill_mat=m_iron, barred=True, cols=2)
        add_window(f"ku_{wx}", 1.55, 1.55, (wx, fy, 5.25), face="-Y",
                   frame_mat=m_iron, glass_mat=m_glass, sill_mat=m_gold, shutters_mat=m_bord, cols=2)
    add_window("ku_mid", 1.45, 1.55, (0, fy, 5.25), face="-Y",
               frame_mat=m_gold, glass_mat=m_glass, sill_mat=m_gold, cols=2)

    # Heavy wrought-iron security gate over recessed door
    add_door("kh_door", 1.45, 2.38, (0, fy + 0.08, 0.08), face="-Y",
             frame_mat=m_iron, leaf_mat=m_iron, handle_mat=m_gold, step_mat=m_anth)
    for gx in (-0.65, -0.32, 0.0, 0.32, 0.65):
        add_cyl(f"gate_b_{gx}", 0.028, 2.42, (gx, fy - 0.16, 1.30), m_iron, verts=6)
    add_box("gate_top", (1.62, 0.08, 0.08), (0, fy - 0.16, 2.50), m_iron)

    # Amber sconce lamps
    for lx in (-1.35, 1.35):
        add_sphere(f"sc_{lx}", 0.11, (lx, fy - 0.18, 2.35), m_amber, segs=8, rings=6)

    # Corner security camera pod
    add_rod("cam_arm", (w * 0.5 - 0.15, fy - 0.1, 3.65), (w * 0.5 + 0.35, fy - 0.55, 3.65), 0.04, m_iron, verts=6)
    add_box("cam_body", (0.28, 0.44, 0.22), (w * 0.5 + 0.35, fy - 0.55, 3.55), m_iron, rot=(0.25, 0, -0.4))

    # Gilded currency emblem (coin crest + bars) above entrance!
    add_cyl("coin_disc", 0.72, 0.14, (0, fy - 0.16, 3.75), m_gold, verts=16, rot=(math.pi * 0.5, 0, 0))
    add_torus("coin_rim", 0.74, 0.08, (0, fy - 0.22, 3.75), m_gold, major_seg=16, minor_seg=6, rot=(math.pi * 0.5, 0, 0))
    for bz in (3.62, 3.88):
        add_box(f"eur_bar_{bz}", (0.72, 0.12, 0.09), (-0.06, fy - 0.24, bz), m_anth)

    apply_and_export("kredithai")


# ==============================================================================
# 15. BRAUKUECHE — Industrial Red-Brick Brewery + Copper Kettle + Smokestack
# ==============================================================================

def build_braukueche():
    clear_scene()
    m_brick = mat_plaster("br_red_brick", "#8c3f32", rough=0.86)
    m_stone = mat_stone("br_stone", "#b4afa4", rough=0.82)
    m_copper = mat_metal("br_copper", "#d97742", rough=0.20, metallic=0.92)
    m_slate = mat_roof("br_slate", "#374151", rough=0.72)
    m_wood = mat_wood("br_wood", "#6e4427", rough=0.80)
    m_iron = mat_metal("br_iron", "#262a30", rough=0.42, metallic=0.80)
    m_glass = mat_glass("br_glass", "#fde68a", rough=0.14, metallic=0.22, alpha=0.42)

    w, d, h = 11.4, 8.2, 6.2
    fy = -d * 0.5
    add_box("plinth", (w + 0.18, d + 0.18, 0.42), (0, 0, 0.21), m_stone, bevel=0.02)
    add_box("body", (w, d, h), (0, 0, 0.42 + h * 0.5), m_brick, bevel=0.04)
    add_gable_roof("roof", w, d, 0.42 + h, 0.42 + h + 2.65, (0, 0),
                   m_brick, m_slate, eave_x=0.35, eave_y=0.35, thick=0.18, mat_trim=m_iron)

    # Large projecting bay window displaying gleaming COPPER BREW KETTLE inside!
    kx = -2.25
    add_box("kettle_room", (4.4, 1.35, 3.85), (kx, fy - 0.55, 2.35), m_iron, bevel=0.02)
    add_box("kettle_glass", (4.0, 0.08, 3.25), (kx, fy - 1.24, 2.35), m_glass)
    # Gleaming copper brew kettle visible inside bay window!
    add_cyl("kettle_base", 1.22, 1.35, (kx, fy - 0.35, 1.45), m_copper, verts=16)
    add_sphere("kettle_dome", 1.24, (kx, fy - 0.35, 2.15), m_copper, segs=16, rings=9, scale=(1, 1, 0.85))
    add_cyl("kettle_pipe", 0.28, 1.85, (kx, fy - 0.35, 3.45), m_copper, verts=10)
    add_rod("k_pipe_side", (kx + 0.9, fy - 0.35, 2.2), (kx + 1.65, fy - 0.35, 3.6), 0.14, m_copper, verts=8)

    # Wooden entry awning over arched oak brewery doors
    add_door("br_door", 1.85, 2.65, (2.65, fy, 0.08), face="-Y",
             frame_mat=m_stone, leaf_mat=m_wood, handle_mat=m_iron, double=True, arched=True)
    add_box("br_awning", (2.85, 1.35, 0.14), (2.65, fy - 0.65, 3.25), m_wood, rot=(0.24, 0, 0), bevel=0.02)

    # Upper factory windows
    for wx in (-3.2, -0.4, 2.65):
        add_window(f"bu_{wx}", 1.45, 1.45, (wx, fy, 5.15), face="-Y",
                   frame_mat=m_iron, glass_mat=m_glass, sill_mat=m_stone, cols=3, rows=2)

    # Stacked oak beer barrels out front
    add_barrel("b_brl1", (4.35, fy - 1.0, 0.44))
    add_barrel("b_brl2", (5.05, fy - 0.95, 0.44))
    add_barrel("b_brl3", (4.7, fy - 0.98, 1.30))

    # Tall tapered red-brick smokestack chimney with iron bands!
    add_cyl("smokestack", 0.92, 11.4, (4.35, 2.4, 5.7), m_brick, verts=12, r_top=0.58)
    for bz in (4.5, 7.2, 9.8):
        r_at = 0.92 - (0.34 * bz / 11.4)
        add_torus(f"ss_band_{bz}", r_at + 0.04, 0.05, (4.35, 2.4, bz), m_iron, major_seg=12, minor_seg=5)
    add_cyl("ss_crown", 0.66, 0.36, (4.35, 2.4, 11.35), m_iron, verts=12)

    apply_and_export("braukueche")


# ==============================================================================
# 16. FESTIVAL — Isle of Summer & Gleis 44 Tensile Stage + DJ Booth + Truss
# ==============================================================================

def build_festival():
    clear_scene()
    m_timber = mat_wood("fest_deck", "#7b5334", rough=0.80)
    m_cyan = mat_glow("neon_cyan", "#22d3ee", strength=2.6, rough=0.22)
    m_mag = mat_glow("neon_mag", "#e879f9", strength=2.6, rough=0.22)
    m_sail_c = mat_plaster("sail_cyan", "#06b6d4", rough=0.55)
    m_sail_m = mat_plaster("sail_mag", "#c026d3", rough=0.55)
    m_truss = mat_metal("alu_truss", "#cbd5e1", rough=0.24, metallic=0.88)
    m_spk = mat_plaster("speaker_blk", "#181a1f", rough=0.72)
    m_dj = mat_metal("dj_black", "#1f2937", rough=0.35, metallic=0.60)
    m_spot_y = mat_glow("fest_amber", "#fde047", strength=3.0)

    # Wide timber dance floor deck + front steps
    add_box("dance_floor", (14.2, 9.6, 0.42), (0, -0.2, 0.21), m_timber, bevel=0.03)
    add_box("deck_trim_f", (14.3, 0.14, 0.14), (0, -5.05, 0.35), m_cyan)
    add_box("stage_riser", (8.2, 4.4, 0.72), (0, 1.85, 0.78), m_dj, bevel=0.03)
    add_box("stage_edge", (8.26, 0.12, 0.14), (0, -0.36, 1.08), m_mag)

    # 4 tall aluminum stage masts + sweeping tensile neon-cyan & magenta canopy sails!
    mast_pos = [(-5.4, 4.0, 7.6), (5.4, 4.0, 7.6), (-5.8, -1.8, 5.4), (5.8, -1.8, 5.4)]
    for i, (mx, my, mh) in enumerate(mast_pos):
        add_cyl(f"mast_{i}", 0.16, mh, (mx, my, mh * 0.5 + 0.42), m_truss, verts=8)
    # Layered curved-feel tensile sail slabs
    add_box("sail_cyan_l", (7.4, 6.2, 0.12), (-2.3, 1.2, 6.65), m_sail_c, rot=(0.24, -0.22, 0.08), bevel=0.03)
    add_box("sail_mag_r", (7.4, 6.2, 0.12), (2.3, 1.2, 6.85), m_sail_m, rot=(0.24, 0.22, -0.08), bevel=0.03)

    # Overhead aluminum lighting truss spanning front of stage
    add_rod("truss_bar", (-4.8, -0.2, 5.65), (4.8, -0.2, 5.65), 0.14, m_truss, verts=6)
    for i, lx in enumerate((-3.6, -1.8, 0.0, 1.8, 3.6)):
        m = [m_cyan, m_mag, m_spot_y][i % 3]
        add_cyl(f"lcan_{i}", 0.18, 0.34, (lx, -0.2, 5.38), m_dj, verts=8, rot=(0.4, 0, 0))
        add_sphere(f"lbulb_{i}", 0.14, (lx, -0.1, 5.22), m, segs=8, rings=6)

    # Dual tall speaker line-array towers flanking stage
    for sgn in (-1, 1):
        sx = sgn * 4.85
        add_box(f"sub_{sgn}", (1.35, 1.15, 1.35), (sx, 0.2, 1.12), m_spk, bevel=0.03)
        for j in range(4):
            add_box(f"la_{sgn}_{j}", (1.15, 0.68, 0.42), (sx, 0.15 - j * 0.04, 2.15 + j * 0.52),
                    m_spk, rot=(0.06 * j, 0, 0), bevel=0.02)
            add_box(f"lag_{sgn}_{j}", (1.02, 0.06, 0.28), (sx, -0.20 - j * 0.04, 2.15 + j * 0.52),
                    m_cyan if sgn < 0 else m_mag)

    # Central elevated DJ booth table with glowing LED front strip
    add_box("dj_booth", (2.85, 1.15, 1.15), (0, 1.25, 1.72), m_dj, bevel=0.03)
    add_box("dj_led", (2.65, 0.08, 0.42), (0, 0.65, 1.72), m_cyan)
    add_box("dj_mixer", (1.65, 0.68, 0.12), (0, 1.25, 2.34), m_truss)
    for tx in (-0.52, 0.52):
        add_cyl(f"tt_{tx}", 0.22, 0.08, (tx, 1.25, 2.42), m_mag, verts=12)

    apply_and_export("festival")


# ==============================================================================
# 17. PFANDHAUS — Dark-Green & Gold Pawnshop + 3 Iconic Golden Spheres
# ==============================================================================

def build_pfandhaus():
    clear_scene()
    m_green = mat_plaster("pf_emerald", "#1f4b3e", rough=0.72)
    m_cream = mat_plaster("pf_cream", "#e8e0cf", rough=0.82)
    m_gold = mat_metal("pf_gold", "#d4a646", rough=0.18, metallic=0.92)
    m_iron = mat_metal("pf_iron", "#1e2228", rough=0.45, metallic=0.84)
    m_slate = mat_roof("pf_slate", "#374151", rough=0.70)
    m_wood = mat_wood("pf_door_wood", "#3c2618", rough=0.72)
    m_glass = mat_glass("pf_glass", "#233a45", rough=0.16, metallic=0.25)

    w, d, h = 9.4, 7.2, 6.8
    fy = -d * 0.5
    add_box("ground_gr", (w, d, 3.25), (0, 0, 1.625), m_green, bevel=0.03)
    add_box("gold_belt", (w + 0.22, d + 0.22, 0.20), (0, 0, 3.30), m_gold, bevel=0.02)
    add_box("upper_cr", (w, d, h - 3.25), (0, 0, 3.35 + (h - 3.25) * 0.5), m_cream, bevel=0.03)
    add_gable_roof("roof", w, d, h + 0.12, h + 2.25, (0, 0),
                   m_cream, m_slate, eave_x=0.30, eave_y=0.32, thick=0.16, mat_trim=m_iron)

    # Wrought-iron barred display windows
    for wx in (-2.75, 2.75):
        add_window(f"pf_w_{wx}", 1.85, 1.75, (wx, fy, 1.72), face="-Y",
                   frame_mat=m_gold, glass_mat=m_glass, sill_mat=m_gold, barred=True, cols=2)
        add_window(f"pf_u_{wx}", 1.35, 1.45, (wx, fy, 5.15), face="-Y",
                   frame_mat=m_green, glass_mat=m_glass, sill_mat=m_cream, shutters_mat=m_green, cols=2)
    add_window("pf_um", 1.35, 1.45, (0, fy, 5.15), face="-Y",
               frame_mat=m_green, glass_mat=m_glass, sill_mat=m_cream, cols=2)

    add_door("pf_door", 1.35, 2.38, (0, fy, 0.06), face="-Y",
             frame_mat=m_gold, leaf_mat=m_wood, handle_mat=m_gold, glass_strip=True, step_mat=m_cream)

    # Ornate wrought-iron hanging bracket with the 3 ICONIC GOLDEN SPHERES (Gold-Giesing)!
    bx, bz = 1.65, 3.65
    add_rod("br_h", (bx, fy, bz), (bx, fy - 1.35, bz), 0.045, m_iron, verts=6)
    add_rod("br_diag", (bx, fy, bz - 0.65), (bx, fy - 0.95, bz), 0.032, m_iron, verts=6)
    # Triangle bar holding the 3 spheres
    by = fy - 1.12
    add_rod("sph_st1", (bx, by, bz), (bx, by, bz - 0.48), 0.03, m_iron, verts=6)
    add_rod("sph_st2", (bx, by - 0.34, bz - 0.48), (bx, by + 0.34, bz - 0.48), 0.03, m_iron, verts=6)
    add_sphere("gold_orb_l", 0.24, (bx, by - 0.32, bz - 0.72), m_gold, segs=12, rings=8)
    add_sphere("gold_orb_r", 0.24, (bx, by + 0.32, bz - 0.72), m_gold, segs=12, rings=8)
    add_sphere("gold_orb_b", 0.26, (bx, by, bz - 1.12), m_gold, segs=12, rings=8)

    apply_and_export("pfandhaus")


# ==============================================================================
# 18. FLOHMARKT — Open-Air Plaza w/ 4 Striped Canopy Stalls + Bike Rack
# ==============================================================================

def build_flohmarkt():
    clear_scene()
    m_cobble = mat_stone("fm_cobble", "#9b968d", rough=0.90)
    m_wood = mat_wood("fm_wood", "#8c5c34", rough=0.82)
    m_white = mat_plaster("fm_white", "#f8fafc", rough=0.78)
    m_red = mat_plaster("fm_red", "#dc2626", rough=0.72)
    m_blue = mat_plaster("fm_blue", "#2563eb", rough=0.72)
    m_yel = mat_plaster("fm_yel", "#eab308", rough=0.72)
    m_grn = mat_plaster("fm_grn", "#16a34a", rough=0.72)
    m_metal = mat_metal("fm_metal", "#475569", rough=0.35, metallic=0.75)
    m_bulb = mat_glow("fm_bulb", "#fef08a", strength=2.6)

    # Cobblestone open-air plaza
    add_box("plaza", (13.6, 9.8, 0.08), (0, 0, 0.04), m_cobble, bevel=0.01)

    # 4 colorful striped canopy stalls!
    stalls = [
        (-3.6, 1.9, m_red),
        (3.6, 1.9, m_blue),
        (-3.6, -2.0, m_yel),
        (3.6, -2.0, m_grn),
    ]
    for i, (sx, sy, col_mat) in enumerate(stalls):
        sw, sd, sh = 4.2, 2.7, 2.65
        # Corner timber poles
        for px in (-sw * 0.46, sw * 0.46):
            for py in (-sd * 0.46, sd * 0.46):
                add_cyl(f"sp_{i}_{px}_{py}", 0.055, sh, (sx + px, sy + py, sh * 0.5 + 0.08), m_wood, verts=6)
        # Striped pitched tent roof (6 stripes)
        for st in range(6):
            ox = -sw * 0.5 + (st + 0.5) * (sw / 6.0)
            sm = col_mat if st % 2 == 0 else m_white
            add_box(f"stf_{i}_{st}", (sw / 6.0 + 0.01, sd * 0.62, 0.06),
                    (sx + ox, sy - sd * 0.28, sh + 0.36), sm, rot=(0.38, 0, 0))
            add_box(f"stb_{i}_{st}", (sw / 6.0 + 0.01, sd * 0.62, 0.06),
                    (sx + ox, sy + sd * 0.28, sh + 0.36), sm, rot=(-0.38, 0, 0))
        # Wooden browsing table + colorful crates & boxes
        add_box(f"tbl_{i}", (3.4, 1.05, 0.78), (sx, sy - 0.55, 0.47), m_wood, bevel=0.02)
        for bi, bmat in enumerate((col_mat, m_white, m_wood)):
            add_box(f"crate_{i}_{bi}", (0.62, 0.52, 0.36), (sx - 0.95 + bi * 0.95, sy - 0.55, 1.04), bmat, bevel=0.015)

    # Clothing rack with hanging colorful garments (center back)
    rx, ry = 0.0, 2.35
    for sx in (-1.05, 1.05):
        add_cyl(f"cr_p_{sx}", 0.038, 1.85, (rx + sx, ry, 1.0), m_metal, verts=6)
    add_rod("cr_bar", (rx - 1.05, ry, 1.85), (rx + 1.05, ry, 1.85), 0.038, m_metal, verts=6)
    for gi, gm in enumerate((m_red, m_blue, m_yel, m_grn, m_white)):
        add_box(f"garm_{gi}", (0.14, 0.42, 0.85), (rx - 0.72 + gi * 0.36, ry, 1.38), gm, bevel=0.02)

    # 3D Bicycle rack with 2 parked tiny bikes (center front)
    for ri in range(4):
        bx = -0.75 + ri * 0.50
        add_torus(f"fbr_{ri}", 0.34, 0.03, (bx, -3.55, 0.34), m_metal, major_seg=10, minor_seg=5, rot=(math.pi * 0.5, 0, math.pi * 0.5))
    add_bicycle("fm_bk1", (-0.50, -3.55, 0.08), rot_z=math.pi * 0.5 + 0.06, frame_mat=m_red)
    add_bicycle("fm_bk2", (0.50, -3.55, 0.08), rot_z=math.pi * 0.5 - 0.08, frame_mat=m_blue)

    # Festive warm bulb string across center plaza
    p1, p2 = (-1.6, -0.5, 3.1), (1.6, -0.5, 3.1)
    add_rod("fm_wire", p1, p2, 0.018, m_metal, verts=5)
    for bi in range(5):
        t = (bi + 0.5) / 5.0
        add_sphere(f"fmb_{bi}", 0.09, (p1[0] + (p2[0] - p1[0]) * t, p1[1], 2.95 - 0.16 * math.sin(t * math.pi)),
                   m_bulb, segs=6, rings=5)

    apply_and_export("flohmarkt")


# ==============================================================================
# 19. CAFE_SCHWABING — Café Luitpold (Jugendstil Cream/Gold + Emerald Awning)
# ==============================================================================

def build_cafe_schwabing():
    clear_scene()
    m_cream = mat_plaster("cl_cream", "#f3ecd9", rough=0.78)
    m_gold = mat_metal("cl_gold", "#cca14a", rough=0.24, metallic=0.84)
    m_emerald = mat_plaster("cl_emerald", "#166534", rough=0.68)
    m_slate = mat_roof("cl_slate", "#3d4652", rough=0.70)
    m_stone = mat_stone("cl_terrace", "#c8c2b4", rough=0.85)
    m_glass = mat_glass("cl_glass", "#fae0a8", rough=0.14, metallic=0.20,
                        emission_hex="#f59e0b", emission_strength=0.35)
    m_umb = mat_plaster("cl_umb_cream", "#faf5e8", rough=0.76)

    w, d, h = 11.2, 7.6, 7.4
    fy = -d * 0.5
    add_box("terrace", (12.6, 10.2, 0.08), (0, -0.9, 0.04), m_stone, bevel=0.01)
    add_box("body", (w, d, h), (0, 0.4, 0.08 + h * 0.5), m_cream, bevel=0.04)
    # Ornate Jugendstil cornice + balustraded parapet
    add_box("cornice", (w + 0.44, d + 0.44, 0.34), (0, 0.4, 0.08 + h + 0.08), m_gold, bevel=0.02)
    add_box("parapet", (w + 0.12, d + 0.12, 0.62), (0, 0.4, 0.08 + h + 0.54), m_cream, bevel=0.02)
    add_hip_roof("roof", w - 0.3, d - 0.3, 0.08 + h + 0.80, 0.08 + h + 2.35, (0, 0.4), m_slate, eave=0.18)

    # Fluted pilasters along front facade
    for px in (-5.1, -2.0, 2.0, 5.1):
        add_box(f"pil_{px}", (0.44, 0.24, h - 0.2), (px, fy + 0.32, 0.08 + h * 0.5), m_cream, bevel=0.02)
        add_box(f"pil_cap_{px}", (0.58, 0.34, 0.26), (px, fy + 0.30, 0.08 + h - 0.18), m_gold)

    # Tall arched ground-floor café windows
    for wx in (-3.55, 3.55):
        add_window(f"cl_g_{wx}", 2.25, 2.65, (wx, fy + 0.4, 1.85), face="-Y",
                   frame_mat=m_gold, glass_mat=m_glass, sill_mat=m_gold, cols=2, arched=True)
    add_door("cl_door", 1.95, 2.85, (0, fy + 0.4, 0.08), face="-Y",
             frame_mat=m_gold, leaf_mat=m_glass, handle_mat=m_gold, double=True, arched=True)

    # Upper windows
    for wx in (-3.55, 0.0, 3.55):
        add_window(f"cl_u_{wx}", 1.65, 1.85, (wx, fy + 0.4, 5.45), face="-Y",
                   frame_mat=m_gold, glass_mat=m_glass, sill_mat=m_gold, cols=2, arched=True)
        add_window(f"cl_b_{wx}", 1.55, 1.75, (wx, d * 0.5 + 0.4, 5.45), face="+Y",
                   frame_mat=m_gold, glass_mat=m_glass, cols=2)

    # Emerald-green & gold scalloped awning
    add_awning("cl_awning", 10.6, 1.65, (0, fy + 0.4, 3.55), face="-Y",
               mat_a=m_emerald, mat_b=m_gold, stripes=14, drop=0.38)

    # Marble bistro tables with cream umbrellas on front terrace
    for i, tx in enumerate((-3.8, 0.0, 3.8)):
        ty = fy - 2.35 if i != 1 else fy - 2.95
        add_bistro_table(f"cl_tbl_{i}", (tx, ty, 0.08), umb_mat=m_umb, umb_mat2=m_emerald)

    # Potted palms flanking grand double door
    for px in (-1.65, 1.65):
        add_cyl(f"pot_{px}", 0.34, 0.58, (px, fy - 0.35, 0.37), m_emerald, verts=10, r_top=0.40)
        add_tree(f"palm_{px}", (px, fy - 0.35, 0.62), h=2.4, style="palm")

    apply_and_export("cafe_schwabing")


# ==============================================================================
# 20. BAHNWAERTER_THIEL — Stacked Containers + Stairs + Festoons + U-Bahn Car!
# ==============================================================================

def _add_container(name, size, loc, mat, rot_z=0.0, accent_mat=None):
    sx, sy, sz = size
    root = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(root)
    root.location = loc
    root.rotation_euler = (0, 0, rot_z)
    add_box(f"{name}_box", (sx, sy, sz), (0, 0, 0), mat, bevel=0.03, parent=root)
    # Corrugation vertical ribs along front/back faces
    n_ribs = max(6, int(sx / 0.55))
    for i in range(n_ribs):
        rx = -sx * 0.44 + sx * 0.88 * (i / (n_ribs - 1))
        for sy_sgn in (-1, 1):
            add_box(f"{name}_rb_{i}_{sy_sgn}", (0.10, 0.07, sz - 0.24),
                    (rx, sy_sgn * (sy * 0.5 + 0.02), 0), mat, parent=root)
    if accent_mat:
        add_box(f"{name}_graf", (sx * 0.46, 0.09, sz * 0.56), (sx * 0.12, -sy * 0.5 - 0.03, 0.04), accent_mat, parent=root)
    return root


def build_bahnwaerter_thiel():
    clear_scene()
    m_mag = mat_plaster("bt_magenta", "#db2777", rough=0.68)
    m_cyan = mat_plaster("bt_cyan", "#0891b2", rough=0.68)
    m_yel = mat_plaster("bt_yellow", "#eab308", rough=0.68)
    m_olive = mat_plaster("bt_olive", "#657548", rough=0.76)
    m_steel = mat_metal("bt_steel", "#374151", rough=0.45, metallic=0.80)
    m_ub_white = mat_plaster("ubahn_white", "#f1f5f9", rough=0.42)
    m_ub_blue = mat_metal("ubahn_blue", "#1d4ed8", rough=0.35, metallic=0.25)
    m_glass = mat_glass("ubahn_glass", "#1f3242", rough=0.14, metallic=0.32)
    m_gravel = mat_stone("bt_gravel", "#6e6a64", rough=0.92)
    m_bulb = mat_glow("bt_festoon", "#fef08a", strength=2.8)

    add_box("yard", (14.2, 9.8, 0.08), (0, -0.2, 0.04), m_gravel, bevel=0.01)

    # Bottom tier shipping containers
    _add_container("c_mag", (6.2, 2.55, 2.65), (-2.8, 0.8, 1.40), m_mag, accent_mat=m_yel)
    _add_container("c_olive", (6.2, 2.55, 2.65), (3.4, 1.2, 1.40), m_olive, rot_z=0.12, accent_mat=m_cyan)
    _add_container("c_cyan_low", (2.6, 5.2, 2.65), (-5.0, -1.8, 1.40), m_cyan, accent_mat=m_mag)

    # Second tier stacked containers (slightly cantilevered & playful!)
    _add_container("c_yel", (6.2, 2.55, 2.65), (-2.2, 0.8, 4.05), m_yel, rot_z=-0.06, accent_mat=m_mag)
    _add_container("c_cyan_hi", (5.8, 2.55, 2.65), (3.1, 0.95, 4.05), m_cyan, rot_z=0.05, accent_mat=m_yel)

    # Exterior steel staircase connecting courtyard up to 2nd tier terrace
    for si in range(9):
        t = si / 8.0
        add_box(f"st_{si}", (1.15, 0.34, 0.10), (-1.8 + t * 2.8, -1.85 + t * 1.15, 0.28 + t * 2.55), m_steel)
    add_rod("st_str_l", (-1.8, -2.02, 0.16), (1.0, -0.87, 2.75), 0.065, m_steel, verts=6)
    add_rod("st_str_r", (-1.8, -1.68, 0.16), (1.0, -0.53, 2.75), 0.065, m_steel, verts=6)
    add_rod("st_rail_l", (-1.8, -2.02, 1.10), (1.0, -0.87, 3.65), 0.035, m_steel, verts=6)
    add_rod("st_rail_r", (-1.8, -1.68, 1.10), (1.0, -0.53, 3.65), 0.035, m_steel, verts=6)

    # Tilted classic white & blue MUNICH U-BAHN RAILCAR perched dramatically on top!
    ub = bpy.data.objects.new("ubahn_car", None)
    bpy.context.scene.collection.objects.link(ub)
    ub.location = (-0.25, 0.95, 6.75)
    ub.rotation_euler = (0.04, -0.07, -0.18)
    add_box("ub_body", (7.8, 2.65, 2.75), (0, 0, 0), m_ub_white, bevel=0.14, segs=2, parent=ub)
    add_box("ub_blue_band", (7.84, 2.70, 0.88), (0, 0, -0.82), m_ub_blue, bevel=0.05, parent=ub)
    # Windows along front & back sides
    for wx in (-2.7, -1.35, 0.0, 1.35, 2.7):
        for sy_sgn in (-1, 1):
            add_box(f"ub_w_{wx}_{sy_sgn}", (1.02, 0.08, 0.98), (wx, sy_sgn * 1.34, 0.32), m_glass, parent=ub)
    # Windshield front nose
    add_box("ub_wind", (0.10, 2.15, 1.15), (-3.91, 0, 0.38), m_glass, parent=ub)
    # Silver roof vent pods
    for vx in (-1.8, 1.8):
        add_box(f"ub_vt_{vx}", (1.2, 0.9, 0.24), (vx, 0, 1.46), m_steel, parent=ub)

    # Warm festoon bulb string across the courtyard (supported by both poles!)
    add_cyl("fest_pole_l", 0.06, 4.3, (-4.8, -3.5, 2.15), m_steel, verts=6)
    add_cyl("fest_pole", 0.06, 4.6, (5.2, -3.5, 2.3), m_steel, verts=6)
    p1, p2 = (-4.8, -3.5, 4.2), (5.2, -3.5, 4.4)
    add_rod("fest_wire", p1, p2, 0.02, m_steel, verts=5)
    for bi in range(9):
        t = (bi + 0.5) / 9.0
        px = p1[0] + (p2[0] - p1[0]) * t
        pz = p1[2] + (p2[2] - p1[2]) * t - 0.38 * math.sin(t * math.pi)
        add_sphere(f"bt_b_{bi}", 0.11, (px, -3.5, pz), m_bulb, segs=6, rings=5)

    apply_and_export("bahnwaerter_thiel")


# ==============================================================================
# 21. SONEBITE — Dance Studio Loft (Slate Brick + Neon Pink/Cyan + Pole/Barre)
# ==============================================================================

def build_sonebite():
    clear_scene()
    m_slate = mat_plaster("sb_slate_brick", "#374151", rough=0.80)
    m_dark = mat_metal("sb_frame", "#181a1f", rough=0.35, metallic=0.72)
    m_wood = mat_wood("sb_studio_floor", "#c9925a", rough=0.42)
    m_chrome = mat_metal("sb_chrome", "#e2e8f0", rough=0.14, metallic=0.95)
    m_pink = mat_glow("sb_neon_pink", "#ec4899", strength=3.4, rough=0.18)
    m_cyan = mat_glow("sb_neon_cyan", "#22d3ee", strength=3.2, rough=0.18)
    m_glass = mat_glass("sb_glass", "#1e293b", rough=0.12, metallic=0.22, alpha=0.32)
    m_warm_in = mat_glow("sb_inner_light", "#fce7f3", strength=1.5)
    m_planter = mat_stone("sb_planter", "#4b5563", rough=0.84)
    m_leaf = mat_foliage("sb_bamboo", "#3f7d40", rough=0.80)

    w, d, h = 11.4, 8.2, 6.2
    fy = -d * 0.5
    # Warm honey-wood studio floor visible through double-height glass front
    add_box("studio_floor", (w - 0.3, d - 0.3, 0.24), (0, 0, 0.12), m_wood)
    # Outer slate brick shell (open front for glass loft window)
    add_box("back_wall", (w, 0.36, h), (0, d * 0.5 - 0.18, h * 0.5), m_slate, bevel=0.03)
    add_box("left_wall", (0.36, d, h), (-w * 0.5 + 0.18, 0, h * 0.5), m_slate, bevel=0.03)
    add_box("right_wall", (0.36, d, h), (w * 0.5 - 0.18, 0, h * 0.5), m_slate, bevel=0.03)
    add_box("front_header", (w, 0.42, 0.85), (0, fy + 0.18, h - 0.42), m_slate, bevel=0.03)
    add_box("roof_slab", (w + 0.36, d + 0.36, 0.34), (0, 0, h + 0.14), m_dark, bevel=0.02)

    # Interior glowing ceiling strip lights
    for ly in (-1.2, 1.4):
        add_box(f"clight_{ly}", (7.2, 0.22, 0.08), (-1.2, ly, h - 0.18), m_warm_in)

    # Interior dance-studio props visible through glass front!
    # Vertical chrome dance pole
    add_cyl("dance_pole", 0.06, h - 0.4, (-2.6, -0.8, (h - 0.4) * 0.5 + 0.24), m_chrome, verts=12)
    # Wall-mounted ballet barre on back wall
    add_rod("ballet_barre", (-4.6, 2.2, 1.25), (1.8, 2.2, 1.25), 0.045, m_wood, verts=8)
    for bx in (-4.0, -2.0, 0.0, 1.5):
        add_rod(f"bbr_{bx}", (bx, 2.2, 1.25), (bx, 3.8, 1.25), 0.03, m_chrome, verts=6)

    # Double-height panoramic studio glass front + steel mullions
    gx = -1.35
    add_box("studio_glass", (7.6, 0.08, h - 1.05), (gx, fy + 0.10, 0.24 + (h - 1.05) * 0.5), m_glass)
    for mx in (-5.15, -2.65, -0.15, 2.35):
        add_box(f"sm_{mx}", (0.12, 0.18, h - 0.85), (mx, fy + 0.10, 0.24 + (h - 0.85) * 0.5), m_dark)
    add_box("sm_tr", (7.6, 0.18, 0.10), (gx, fy + 0.10, 3.15), m_dark)

    # Sleek neon PINK & CYAN architectural frame accents!
    add_box("neon_top_p", (7.8, 0.14, 0.14), (gx, fy - 0.04, h - 0.82), m_pink)
    add_box("neon_l_c", (0.14, 0.14, h - 0.85), (-5.22, fy - 0.04, 0.24 + (h - 0.85) * 0.5), m_cyan)
    add_box("neon_r_p", (0.14, 0.14, h - 0.85), (2.42, fy - 0.04, 0.24 + (h - 0.85) * 0.5), m_pink)
    add_box("neon_roof_c", (w + 0.42, 0.12, 0.10), (0, fy - 0.22, h + 0.16), m_cyan)

    # Side steel entry door under sleek neon-edged canopy (right front)
    add_box("entry_wall", (3.0, 0.36, h - 0.85), (3.95, fy + 0.18, 0.24 + (h - 0.85) * 0.5), m_slate)
    add_door("sb_door", 1.35, 2.38, (3.95, fy + 0.04, 0.04), face="-Y",
             frame_mat=m_dark, leaf_mat=m_dark, handle_mat=m_chrome, glass_strip=True)
    add_box("sb_canopy", (2.45, 1.35, 0.12), (3.95, fy - 0.65, 2.95), m_dark, bevel=0.02)
    add_box("sb_can_neon", (2.48, 0.08, 0.08), (3.95, fy - 1.34, 2.95), m_pink)

    # Rooftop skylight monitor seated cleanly on curb
    add_box("skylight_base", (5.8, 3.0, 0.62), (-0.8, 0.4, h + 0.56), m_dark, bevel=0.02)
    add_box("skylight_gl", (5.4, 2.6, 0.14), (-0.8, 0.4, h + 0.92), m_glass)
    add_box("skylight_ridge", (5.5, 0.14, 0.18), (-0.8, 0.4, h + 0.98), m_dark)
    add_box("skylight_neon", (5.84, 0.08, 0.08), (-0.8, -1.12, h + 0.86), m_cyan)

    # Planter boxes with stylized bamboo stalks flanking studio
    for px in (-5.2, 5.2):
        add_box(f"pl_{px}", (1.05, 0.75, 0.62), (px, fy - 0.55, 0.31), m_planter, bevel=0.02)
        for bi in (-0.25, 0.0, 0.25):
            add_cyl(f"bm_{px}_{bi}", 0.045, 1.55, (px + bi, fy - 0.55, 1.15), m_leaf, verts=6)
            add_ico(f"bl_{px}_{bi}", 0.22, (px + bi, fy - 0.55, 1.85), m_leaf, subdiv=1, scale=(1, 0.7, 1.3))

    apply_and_export("sonebite")


# ==============================================================================
# MAIN DISPATCH
# ==============================================================================

BUILDERS = [
    ("sendling", build_sendling),
    ("bleriot", build_bleriot),
    ("autohaus", build_autohaus),
    ("tum", build_tum),
    ("hotel", build_hotel),
    ("oktoberfest", build_oktoberfest),
    ("bank", build_bank),
    ("careteria", build_careteria),
    ("juwelier", build_juwelier),
    ("mediamarkt", build_mediamarkt),
    ("mcfit", build_mcfit),
    ("hafenpub", build_hafenpub),
    ("polizei", build_polizei),
    ("kredithai", build_kredithai),
    ("braukueche", build_braukueche),
    ("festival", build_festival),
    ("pfandhaus", build_pfandhaus),
    ("flohmarkt", build_flohmarkt),
    ("cafe_schwabing", build_cafe_schwabing),
    ("bahnwaerter_thiel", build_bahnwaerter_thiel),
    ("sonebite", build_sonebite),
]


def main():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    selected = set(args) if args else None
    print(f"Building {len(selected) if selected else len(BUILDERS)} special buildings -> {OUT_DIR}")
    for name, fn in BUILDERS:
        if selected and name not in selected:
            continue
        fn()
    print("DONE!")


if __name__ == "__main__":
    main()
