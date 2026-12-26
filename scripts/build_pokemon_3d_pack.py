#!/usr/bin/env python3
"""
Project Love Fighter v3.5.0 — All 21 Pokémon Palworld-Toon 3D GLB Pack Builder (Blender 4.0)

Builds all 21 articulated, smooth-shaded, matte-plush PBR Pokémon `.glb` assets into:
  public/assets/models/pokemon/<id>.glb

Conventions:
  - Exact IDs from POKEMON_ORDER in src/core/pokemonSystem.js
  - Orientation: Blender -Y forward -> export_yup=True maps to Three.js +Z forward
  - Grounded: Blender z = 0 (Three.js y = 0)
  - Articulated pivot hierarchy (Empty nodes positioned at anatomical joints):
      Body, Head, Arm_L, Arm_R, Leg_L, Leg_R, Tail, Ear_L, Ear_R
      + special nodes: Flame, Bulb, Shell, HairTuft, SkullMask, Bone, Spikes, Neck
  - Glossy dark eyes with crisp white catchlight spheres (or expressive sleepy eyelids)
  - Lean target size: ~25–140 KB per GLB
"""

import math
import os
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

OUT_DIR = "/home/antigravity/project-love-fighter/public/assets/models/pokemon"
os.makedirs(OUT_DIR, exist_ok=True)

_MAT_CACHE = {}


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = "METRIC"
    _MAT_CACHE.clear()


def hex_to_linear(hex_col):
    c = hex_col.lstrip("#")
    return tuple((int(c[i : i + 2], 16) / 255.0) ** 2.2 for i in (0, 2, 4))


def mat(
    hex_col,
    name=None,
    roughness=0.66,
    metallic=0.0,
    coat=0.0,
    emission_hex=None,
    emission_strength=0.0,
    spec=0.38,
):
    key = (hex_col.lower(), round(roughness, 2), round(metallic, 2), round(coat, 2), (emission_hex or "").lower(), round(emission_strength, 2))
    if key in _MAT_CACHE:
        return _MAT_CACHE[key]
    m = bpy.data.materials.new(name=name or f"M_{hex_col.lstrip('#')}")
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*hex_to_linear(hex_col), 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = spec
    if coat > 0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
        if "Coat Roughness" in bsdf.inputs:
            bsdf.inputs["Coat Roughness"].default_value = 0.08
    if emission_hex and emission_strength > 0 and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*hex_to_linear(emission_hex), 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    _MAT_CACHE[key] = m
    return m


# Common plush / eye materials helpers
def eye_white():
    return mat("#F8FAFC", "EyeWhite", roughness=0.14, coat=0.7, spec=0.6)


def eye_dark(hex_col="#141821"):
    return mat(hex_col, f"EyeDark_{hex_col}", roughness=0.08, coat=0.95, spec=0.85)


def catchlight():
    return mat("#FFFFFF", "Catchlight", roughness=0.04, emission_hex="#FFFFFF", emission_strength=0.45, spec=0.9)


def make_empty(name, loc=(0, 0, 0), parent=None):
    emp = bpy.data.objects.new(name, None)
    emp.empty_display_size = 0.05
    emp.location = Vector(loc)
    bpy.context.scene.collection.objects.link(emp)
    if parent is not None:
        emp.parent = parent
    return emp


def _finalize_bm(bm, name, material, parent=None, loc=(0, 0, 0), rot=(0, 0, 0)):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = True
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot, "XYZ")
    obj.data.materials.append(material)
    bpy.context.scene.collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent
    return obj


def add_sphere(name, radius, material, parent=None, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), seg=18, rings=12):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=radius)
    sm = Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0))
    bmesh.ops.transform(bm, matrix=sm, verts=bm.verts)
    return _finalize_bm(bm, name, material, parent, loc, rot)


def add_capsule(name, r1, r2, length, material, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), seg=16, rings=5):
    """Smooth tapered capsule along local +Z from z=0 (r1) to z=length (r2)."""
    bm = bmesh.new()
    pts = []
    # bottom cap
    for i in range(rings):
        t = (i / rings) * (math.pi * 0.5)
        z = r1 * (1.0 - math.cos(t)) - r1 * 0.0
        # shift so bottom sits at z=-r1*0.0 -> actually make hemisphere centered at z=0
        pts.append((r1 * math.sin(t), -r1 * math.cos(t)))
    # middle taper
    mid_steps = 4
    for i in range(mid_steps + 1):
        u = i / mid_steps
        pts.append((r1 + (r2 - r1) * u, u * length))
    # top cap
    for i in range(1, rings + 1):
        t = (i / rings) * (math.pi * 0.5)
        pts.append((r2 * math.cos(t), length + r2 * math.sin(t)))

    ring_verts = []
    for rad, z in pts:
        if rad < 1e-4:
            v = bm.verts.new((0.0, 0.0, z))
            ring_verts.append([v])
        else:
            rv = []
            for s in range(seg):
                a = (s / seg) * math.tau
                rv.append(bm.verts.new((math.cos(a) * rad, math.sin(a) * rad, z)))
            ring_verts.append(rv)

    for i in range(len(ring_verts) - 1):
        a = ring_verts[i]
        b = ring_verts[i + 1]
        if len(a) == 1 and len(b) > 1:
            for s in range(seg):
                bm.faces.new((a[0], b[(s + 1) % seg], b[s]))
        elif len(a) > 1 and len(b) == 1:
            for s in range(seg):
                bm.faces.new((a[s], a[(s + 1) % seg], b[0]))
        elif len(a) > 1 and len(b) > 1:
            for s in range(seg):
                s2 = (s + 1) % seg
                bm.faces.new((a[s], a[s2], b[s2], b[s]))

    return _finalize_bm(bm, name, material, parent, loc, rot)


def add_cone(name, r1, r2, height, material, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), seg=16, scale=(1, 1, 1), base_at_zero=True):
    """Smooth tapered cone along local +Z."""
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=True,
        segments=seg,
        radius1=r1,
        radius2=r2,
        depth=height,
    )
    if base_at_zero:
        bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, height * 0.5))
    if scale != (1, 1, 1):
        bmesh.ops.transform(bm, matrix=Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0)), verts=bm.verts)
    return _finalize_bm(bm, name, material, parent, loc, rot)


def add_tube(name, points, radii, material, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), seg=12, cap=True, flat_x=1.0, flat_y=1.0):
    """Smooth swept tubular mesh along 3D polyline points with per-point radii."""
    bm = bmesh.new()
    n = len(points)
    pts = [Vector(p) for p in points]
    rings = []
    prev_up = Vector((0, 0, 1))

    for i in range(n):
        if i == 0:
            tan = (pts[1] - pts[0]).normalized()
        elif i == n - 1:
            tan = (pts[-1] - pts[-2]).normalized()
        else:
            tan = (pts[i + 1] - pts[i - 1]).normalized()
        if tan.length < 1e-5:
            tan = Vector((0, 0, 1))
        if abs(tan.dot(prev_up)) > 0.96:
            alt = Vector((1, 0, 0)) if abs(tan.x) < 0.8 else Vector((0, 1, 0))
            side = tan.cross(alt).normalized()
        else:
            side = tan.cross(prev_up).normalized()
        up = side.cross(tan).normalized()
        prev_up = up

        rad = radii[i] if isinstance(radii, (list, tuple)) else radii
        rv = []
        for s in range(seg):
            a = (s / seg) * math.tau
            offset = side * (math.cos(a) * rad * flat_x) + up * (math.sin(a) * rad * flat_y)
            rv.append(bm.verts.new(pts[i] + offset))
        rings.append(rv)

    for i in range(n - 1):
        a = rings[i]
        b = rings[i + 1]
        for s in range(seg):
            s2 = (s + 1) % seg
            bm.faces.new((a[s], a[s2], b[s2], b[s]))

    if cap:
        c0 = bm.verts.new(pts[0])
        for s in range(seg):
            bm.faces.new((c0, rings[0][(s + 1) % seg], rings[0][s]))
        c1 = bm.verts.new(pts[-1])
        for s in range(seg):
            bm.faces.new((c1, rings[-1][s], rings[-1][(s + 1) % seg]))

    return _finalize_bm(bm, name, material, parent, loc, rot)


def add_rounded_fin(name, pts_2d, thickness, material, parent=None, loc=(0, 0, 0), rot=(0, 0, 0)):
    """Extruded flat stylized shape in XZ plane (for Pikachu tail, fins, crests, ears)."""
    bm = bmesh.new()
    front = [bm.verts.new((x, -thickness * 0.5, z)) for (x, z) in pts_2d]
    back = [bm.verts.new((x, thickness * 0.5, z)) for (x, z) in pts_2d]
    bm.faces.new(front)
    bm.faces.new(list(reversed(back)))
    m = len(pts_2d)
    for i in range(m):
        j = (i + 1) % m
        bm.faces.new((front[i], back[i], back[j], front[j]))
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(thickness * 0.35, 0.015), segments=2, affect="EDGES", clamp_overlap=True)
    return _finalize_bm(bm, name, material, parent, loc, rot)


def add_torus_arc(name, major_r, minor_r, start_ang, end_ang, material, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), steps=12, seg=10):
    pts = []
    for i in range(steps + 1):
        u = i / steps
        a = start_ang + (end_ang - start_ang) * u
        pts.append((math.cos(a) * major_r, 0.0, math.sin(a) * major_r))
    return add_tube(name, pts, minor_r, material, parent, loc, rot, seg=seg)


def add_eye_pair(parent, x_off, y_front, z_pos, rx=0.068, rz=0.082, iris_hex=None, pupil_scale=0.62, tilt_z=0.0, yaw=0.18, catch_scale=0.34, open_sclera=True, sleepy_lid_hex=None, catch_offset=(0.018, 0.024)):
    """Adds glossy adorable pair of eyes facing -Y with crisp white catchlights."""
    for side in (-1, 1):
        sx = side * x_off
        tag = "L" if side > 0 else "R"
        ez_rot = (0.0, side * tilt_z, side * -yaw)
        # Base sclera or dark glossy button
        if open_sclera:
            add_sphere(f"EyeW_{tag}", 1.0, eye_white(), parent, (sx, y_front, z_pos), (rx, rx * 0.45, rz), ez_rot, seg=14, rings=10)
            if iris_hex:
                add_sphere(
                    f"EyeI_{tag}", 1.0, mat(iris_hex, roughness=0.12, coat=0.85, spec=0.7),
                    parent, (sx - side * rx * 0.05, y_front - rx * 0.34, z_pos - rz * 0.04),
                    (rx * 0.72, rx * 0.28, rz * 0.78), ez_rot, seg=12, rings=8
                )
            add_sphere(
                f"EyeP_{tag}", 1.0, eye_dark(),
                parent, (sx - side * rx * 0.06, y_front - rx * 0.48, z_pos - rz * 0.04),
                (rx * pupil_scale * 0.78, rx * 0.22, rz * pupil_scale * 0.85), ez_rot, seg=12, rings=8
            )
            add_sphere(
                f"EyeC_{tag}", rx * catch_scale, catchlight(),
                parent, (sx + catch_offset[0], y_front - rx * 0.62, z_pos + catch_offset[1]),
                (1.0, 0.55, 1.0), seg=8, rings=6
            )
        else:
            add_sphere(f"EyeB_{tag}", 1.0, eye_dark(), parent, (sx, y_front, z_pos), (rx, rx * 0.55, rz), ez_rot, seg=14, rings=10)
            add_sphere(
                f"EyeC_{tag}", rx * catch_scale, catchlight(),
                parent, (sx + catch_offset[0], y_front - rx * 0.52, z_pos + catch_offset[1]),
                (1.0, 0.55, 1.0), seg=8, rings=6
            )
        if sleepy_lid_hex:
            # Iconic half-closed upper eyelid (Die Maus!)
            add_sphere(
                f"EyeLid_{tag}", 1.0, mat(sleepy_lid_hex, roughness=0.66),
                parent, (sx, y_front - rx * 0.14, z_pos + rz * 0.44),
                (rx * 1.08, rx * 0.62, rz * 0.66), ez_rot, seg=14, rings=8
            )


def add_smile_tube(parent, y_front, z_pos, width=0.14, dip=0.04, r=0.011, color="#231815"):
    pts = [
        (-width, y_front + width * 0.25, z_pos + dip * 0.4),
        (-width * 0.5, y_front + width * 0.04, z_pos - dip * 0.7),
        (0.0, y_front - 0.008, z_pos - dip),
        (width * 0.5, y_front + width * 0.04, z_pos - dip * 0.7),
        (width, y_front + width * 0.25, z_pos + dip * 0.4),
    ]
    return add_tube("Mouth", pts, r, mat(color, roughness=0.55), parent, seg=8)


def add_open_mouth(parent, y_front, z_pos, w=0.09, h=0.06, outer="#5C1D24", tongue="#F07B8E"):
    add_sphere("MouthIn", 1.0, mat(outer, roughness=0.6), parent, (0, y_front, z_pos), (w, w * 0.4, h), seg=12, rings=8)
    add_sphere("Tongue", 1.0, mat(tongue, roughness=0.55), parent, (0, y_front - w * 0.18, z_pos - h * 0.35), (w * 0.68, w * 0.32, h * 0.42), seg=10, rings=8)


def add_claws(parent, count, x_center, y_front, z_pos, spacing=0.036, r=0.014, length=0.045, color="#F8FAFC", rot_x=-math.pi * 0.45):
    for i in range(count):
        off = (i - (count - 1) * 0.5) * spacing
        add_cone(f"Claw_{i}", r, 0.002, length, mat(color, roughness=0.45), parent, (x_center + off, y_front, z_pos), (rot_x, 0, 0), seg=8)


def scale_and_ground_hierarchy(root_objs, target_height):
    """Scale geometry directly in world space so every node/empty stays scale=(1,1,1) and min Z = 0."""
    bpy.context.view_layer.update()
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    pts = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    h = mx.z - mn.z
    s = target_height / h if h > 1e-4 else 1.0
    cx = (mn.x + mx.x) * 0.5
    cy = (mn.y + mx.y) * 0.5
    min_z = mn.z

    # Scale mesh vertex positions and object locations directly (preserves unit scale everywhere!)
    for obj in bpy.context.scene.objects:
        if obj.parent is None:
            obj.location = Vector(((obj.location.x - cx) * s, (obj.location.y - cy) * s, (obj.location.z - min_z) * s))
        else:
            obj.location = obj.location * s
        if obj.type == "MESH":
            sm = Matrix.Scale(s, 4)
            obj.data.transform(sm)
            obj.data.update()
    bpy.context.view_layer.update()


def export_pokemon_glb(poke_id, target_height):
    roots = [o for o in bpy.context.scene.objects if o.parent is None]
    scale_and_ground_hierarchy(roots, target_height)
    out_path = os.path.join(OUT_DIR, f"{poke_id}.glb")
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_texcoords=False,
        export_normals=True,
        export_materials="EXPORT",
    )
    size_kb = os.path.getsize(out_path) / 1024.0
    print(f"  [OK] {poke_id:10s} -> {size_kb:6.1f} KB (height {target_height:.2f} m)")


# ==============================================================================
# 1. BISASAM (#001) — Teal-mint quadruped + dorsal green garlic bulb
# ==============================================================================
def build_bisasam():
    mint = mat("#69C2B3", roughness=0.66)
    spot = mat("#2B6E68", roughness=0.70)
    bulb_g = mat("#67B052", roughness=0.64)
    bulb_d = mat("#4A8A39", roughness=0.68)

    body = make_empty("Body", (0, 0, 0.34))
    add_sphere("Torso", 0.30, mint, body, (0, 0.04, 0), (1.02, 1.18, 0.86), seg=20, rings=14)
    # Spots
    for x, y, z, r in [(-0.21, 0.14, 0.13, 0.075), (0.22, -0.02, 0.11, 0.06), (0.14, 0.24, 0.16, 0.055), (-0.17, -0.10, 0.14, 0.045)]:
        add_sphere("Spot", r, spot, body, (x, y, z), (1.0, 1.0, 0.45), (0.25, x * 2.0, 0), seg=10, rings=8)

    bulb = make_empty("Bulb", (0, 0.10, 0.22), body)
    add_sphere("BulbCore", 0.24, bulb_g, bulb, (0, 0, 0.13), (1.05, 1.10, 1.08), seg=18, rings=12)
    for ang in (0, math.tau / 3, 2 * math.tau / 3):
        px, py = math.cos(ang) * 0.11, math.sin(ang) * 0.11
        add_cone("BulbTip", 0.17, 0.015, 0.30, bulb_d if ang > 0 else bulb_g, bulb, (px, py, 0.14), (py * 1.4, -px * 1.4, ang), seg=12)

    head = make_empty("Head", (0, -0.25, 0.14), body)
    add_sphere("Skull", 0.26, mint, head, (0, -0.05, 0.02), (1.12, 0.96, 0.88), seg=20, rings=14)
    add_sphere("ForeSpot", 0.065, spot, head, (0.04, -0.16, 0.21), (1.2, 0.9, 0.35), (0.4, 0.1, 0.2), seg=10, rings=8)
    add_sphere("ForeSpot2", 0.04, spot, head, (-0.10, -0.18, 0.19), (1.0, 0.8, 0.32), (0.45, -0.2, 0), seg=8, rings=6)
    for side, nm in ((1, "Ear_L"), (-1, "Ear_R")):
        ear = make_empty(nm, (side * 0.18, -0.02, 0.18), head)
        add_cone(f"{nm}_m", 0.095, 0.018, 0.16, mint, ear, (0, 0, 0), (0.08, side * 0.25, 0), seg=12, scale=(0.8, 1.0, 1.0))
    add_eye_pair(head, 0.145, -0.255, 0.045, rx=0.064, rz=0.080, iris_hex="#B91C3C", pupil_scale=0.58, tilt_z=-0.12, yaw=0.35)
    add_open_mouth(head, -0.28, -0.075, w=0.115, h=0.055)
    for side in (-1, 1):
        add_cone("Fang", 0.016, 0.002, 0.032, mat("#FFFFFF", roughness=0.3), head, (side * 0.085, -0.285, -0.055), (math.pi, 0, 0), seg=6)

    for nm, loc in [("Arm_L", (0.22, -0.18, -0.04)), ("Arm_R", (-0.22, -0.18, -0.04)), ("Leg_L", (0.21, 0.20, -0.04)), ("Leg_R", (-0.21, 0.20, -0.04))]:
        limb = make_empty(nm, loc, body)
        add_capsule(f"{nm}_m", 0.095, 0.082, 0.26, mint, limb, (0, 0, -0.22), (0, 0, 0), seg=14)
        add_claws(limb, 3, 0, -0.08, -0.26, spacing=0.042, r=0.015, length=0.042)


# ==============================================================================
# 2. GLUMANDA (#004) — Warm orange bipedal lizard + glowing tail flame
# ==============================================================================
def build_glumanda():
    org = mat("#EE7F3C", roughness=0.64)
    crm = mat("#F5E1A4", roughness=0.70)
    fl_o = mat("#F9531E", roughness=0.35, emission_hex="#FF6A00", emission_strength=1.5)
    fl_y = mat("#FDE047", roughness=0.28, emission_hex="#FFE047", emission_strength=1.9)

    body = make_empty("Body", (0, 0, 0.44))
    add_sphere("Torso", 0.24, org, body, (0, 0, 0), (0.98, 0.90, 1.24), seg=18, rings=14)
    add_sphere("Belly", 0.21, crm, body, (0, -0.08, -0.03), (0.86, 0.72, 1.06), seg=16, rings=12)

    head = make_empty("Head", (0, -0.04, 0.30), body)
    add_sphere("Skull", 0.23, org, head, (0, -0.02, 0.14), (1.02, 1.02, 1.02), seg=20, rings=14)
    add_sphere("Snout", 0.15, org, head, (0, -0.14, 0.08), (1.06, 0.92, 0.68), seg=16, rings=10)
    add_eye_pair(head, 0.115, -0.20, 0.16, rx=0.062, rz=0.078, iris_hex="#0D7377", pupil_scale=0.6, yaw=0.28)
    add_open_mouth(head, -0.245, 0.055, w=0.095, h=0.048)

    for side, nm in ((1, "Arm_L"), (-1, "Arm_R")):
        arm = make_empty(nm, (side * 0.21, -0.04, 0.14), body)
        add_capsule(f"{nm}_m", 0.068, 0.050, 0.24, org, arm, (0, 0, 0), (0.25, side * 1.25, 0), seg=12)
        add_claws(arm, 3, side * 0.24, -0.04, 0.06, spacing=0.025, r=0.011, length=0.032)

    for side, nm in ((1, "Leg_L"), (-1, "Leg_R")):
        leg = make_empty(nm, (side * 0.16, 0.02, -0.18), body)
        add_sphere(f"{nm}_hip", 0.115, org, leg, (0, 0, -0.06), (0.85, 1.0, 1.15), seg=14, rings=10)
        add_capsule(f"{nm}_foot", 0.075, 0.068, 0.16, org, leg, (0, -0.05, -0.22), (0, 0, 0), seg=12)
        add_claws(leg, 3, 0, -0.13, -0.22, spacing=0.032, r=0.013, length=0.038)

    tail = make_empty("Tail", (0, 0.17, -0.14), body)
    tpts = [(0, 0, 0), (0, 0.18, -0.04), (0, 0.34, 0.04), (0, 0.44, 0.22), (0, 0.48, 0.38)]
    add_tube("Tail_m", tpts, [0.095, 0.075, 0.056, 0.038, 0.022], org, tail, seg=12)
    add_tube("Tail_stripe", [(p[0], p[1] - 0.02, p[2] - 0.03) for p in tpts[:4]], [0.065, 0.05, 0.038, 0.026], crm, tail, seg=10)
    flame = make_empty("Flame", (0, 0.48, 0.41), tail)
    add_sphere("FlameOuter", 0.095, fl_o, flame, (0, 0, 0.04), (0.85, 0.85, 1.35), seg=12, rings=10)
    add_cone("FlameTip", 0.078, 0.008, 0.20, fl_o, flame, (0, 0, 0.08), (0, 0, 0), seg=10)
    add_sphere("FlameInner", 0.062, fl_y, flame, (0, -0.015, 0.02), (0.78, 0.78, 1.18), seg=10, rings=8)


# ==============================================================================
# 3. SCHIGGY (#007) — Sky-blue turtle + brown/cream shell + curly tail
# ==============================================================================
def build_schiggy():
    blue = mat("#66B9D9", roughness=0.62)
    shell_b = mat("#9C5221", roughness=0.64)
    shell_w = mat("#F1F5F9", roughness=0.68)
    belly_c = mat("#F5E3A8", roughness=0.70)

    body = make_empty("Body", (0, 0, 0.38))
    add_sphere("Torso", 0.24, blue, body, (0, 0, 0), (1.02, 0.96, 1.10), seg=18, rings=12)

    shell = make_empty("Shell", (0, 0.04, 0.0), body)
    add_sphere("ShellBack", 0.27, shell_b, shell, (0, 0.08, 0), (0.98, 0.72, 1.12), seg=18, rings=12)
    add_sphere("ShellRim", 0.28, shell_w, shell, (0, 0.02, 0), (1.02, 0.36, 1.14), seg=18, rings=10)
    add_sphere("ShellFront", 0.24, belly_c, shell, (0, -0.10, -0.02), (0.96, 0.56, 1.06), seg=16, rings=12)

    head = make_empty("Head", (0, -0.04, 0.27), body)
    add_sphere("Skull", 0.24, blue, head, (0, -0.02, 0.14), (1.04, 1.02, 0.98), seg=20, rings=14)
    add_eye_pair(head, 0.115, -0.225, 0.15, rx=0.062, rz=0.078, iris_hex="#8B1E2E", pupil_scale=0.6, yaw=0.25)
    add_open_mouth(head, -0.25, 0.045, w=0.095, h=0.046)

    for side, nm in ((1, "Arm_L"), (-1, "Arm_R")):
        arm = make_empty(nm, (side * 0.23, -0.08, 0.12), body)
        add_capsule(f"{nm}_m", 0.072, 0.052, 0.22, blue, arm, (0, 0, 0), (0.45, side * 1.15, 0), seg=12)
    for side, nm in ((1, "Leg_L"), (-1, "Leg_R")):
        leg = make_empty(nm, (side * 0.16, -0.02, -0.18), body)
        add_capsule(f"{nm}_m", 0.095, 0.075, 0.20, blue, leg, (0, 0, -0.16), (0, 0, 0), seg=12)
        add_claws(leg, 3, 0, -0.08, -0.17, spacing=0.032, r=0.012, length=0.03, color="#66B9D9")

    tail = make_empty("Tail", (0, 0.22, -0.14), body)
    tpts = []
    trads = []
    for i in range(11):
        u = i / 10.0
        a = u * math.tau * 1.15
        r_swirl = 0.13 * (1.0 - 0.55 * u)
        tpts.append((0.0, 0.14 + math.sin(a) * r_swirl * 0.9, 0.08 + math.cos(a + math.pi) * r_swirl))
        trads.append(0.085 - 0.038 * u)
    add_tube("Tail_m", [(0, 0, 0)] + tpts, [0.095] + trads, blue, tail, seg=12)


# ==============================================================================
# 4. PIKACHU (#025) — Bright yellow mouse + red cheeks + black-tipped ears + bolt tail
# ==============================================================================
def build_pikachu():
    yel = mat("#F8D431", roughness=0.64)
    blk = mat("#1C1917", roughness=0.62)
    red = mat("#EF4444", roughness=0.58)
    brn = mat("#7C4319", roughness=0.68)

    body = make_empty("Body", (0, 0, 0.34))
    add_sphere("Torso", 0.23, yel, body, (0, 0, 0), (0.98, 0.88, 1.16), seg=18, rings=14)
    # Brown back stripes
    for dz in (0.04, -0.06):
        add_sphere("Stripe", 0.08, brn, body, (0, 0.17, dz), (1.7, 0.45, 0.42), seg=10, rings=6)

    head = make_empty("Head", (0, -0.02, 0.24), body)
    add_sphere("Skull", 0.22, yel, head, (0, -0.02, 0.12), (1.10, 0.96, 0.96), seg=20, rings=14)
    for side, nm in ((1, "Ear_L"), (-1, "Ear_R")):
        ear = make_empty(nm, (side * 0.14, 0.0, 0.28), head)
        add_capsule(f"{nm}_y", 0.062, 0.030, 0.22, yel, ear, (0, 0, 0), (0.08, side * 0.48, 0), seg=12)
        add_cone(f"{nm}_t", 0.032, 0.005, 0.10, blk, ear, (side * 0.11, 0.02, 0.20), (0.08, side * 0.50, 0), seg=12)
    # Red cheeks
    for side in (-1, 1):
        add_sphere(f"Cheek_{side}", 0.062, red, head, (side * 0.165, -0.155, 0.065), (1.0, 0.55, 0.92), (0, 0, side * -0.5), seg=12, rings=8)
    add_eye_pair(head, 0.105, -0.215, 0.14, rx=0.048, rz=0.052, open_sclera=False, yaw=0.22, catch_scale=0.38)
    add_sphere("Nose", 0.016, blk, head, (0, -0.242, 0.10), (1.2, 0.8, 0.7), seg=8, rings=6)
    add_smile_tube(head, -0.228, 0.065, width=0.075, dip=0.026, r=0.009)

    for side, nm in ((1, "Arm_L"), (-1, "Arm_R")):
        arm = make_empty(nm, (side * 0.19, -0.04, 0.10), body)
        add_capsule(f"{nm}_m", 0.062, 0.042, 0.20, yel, arm, (0, 0, 0), (0.55, side * 1.15, 0), seg=12)
    for side, nm in ((1, "Leg_L"), (-1, "Leg_R")):
        leg = make_empty(nm, (side * 0.14, -0.02, -0.20), body)
        add_capsule(f"{nm}_m", 0.065, 0.048, 0.16, yel, leg, (0, -0.02, -0.08), (-1.45, side * 0.18, 0), seg=12)

    tail = make_empty("Tail", (0, 0.18, -0.12), body)
    bolt = [
        (-0.02, 0.0), (0.06, 0.10), (-0.01, 0.14), (0.14, 0.30),
        (0.03, 0.34), (0.20, 0.56), (0.00, 0.62), (-0.12, 0.36),
        (-0.01, 0.32), (-0.10, 0.14), (-0.02, 0.10), (-0.05, 0.0),
    ]
    add_rounded_fin("Tail_bolt", bolt, 0.034, yel, tail, (0, 0.04, 0), (0.35, 0, math.pi * 0.5))
    add_rounded_fin("Tail_base", [(-0.03, -0.01), (0.05, 0.09), (-0.02, 0.13), (-0.07, 0.01)], 0.042, brn, tail, (0, 0.04, 0), (0.35, 0, math.pi * 0.5))


# ==============================================================================
# 5. PUMMELUFF (#039) — Cute pink balloon sphere + hair curl + giant teal eyes
# ==============================================================================
def build_pummeluff():
    pnk = mat("#F5B8C8", roughness=0.68)
    ear_in = mat("#2B3442", roughness=0.68)

    body = make_empty("Body", (0, 0, 0.44))
    add_sphere("Torso", 0.38, pnk, body, (0, 0, 0), (1.03, 0.96, 0.96), seg=22, rings=16)

    head = make_empty("Head", (0, 0, 0.12), body)
    tuft = make_empty("HairTuft", (0, -0.14, 0.28), head)
    add_sphere("CurlMain", 0.14, pnk, tuft, (0, 0, 0), (0.86, 0.85, 1.0), seg=14, rings=10)
    add_torus_arc("CurlSwirl", 0.095, 0.042, -0.5, math.pi * 1.4, pnk, tuft, (0.02, -0.08, -0.02), (0, 0, 0))

    for side, nm in ((1, "Ear_L"), (-1, "Ear_R")):
        ear = make_empty(nm, (side * 0.25, 0.02, 0.20), head)
        add_cone(f"{nm}_m", 0.13, 0.018, 0.22, pnk, ear, (0, 0, 0), (0.06, side * 0.55, 0), seg=12, scale=(0.9, 0.55, 1.0))
        add_cone(f"{nm}_i", 0.08, 0.01, 0.14, ear_in, ear, (side * 0.01, -0.045, 0.02), (0.06, side * 0.55, 0), seg=10, scale=(0.85, 0.35, 1.0))

    add_eye_pair(body, 0.16, -0.34, 0.06, rx=0.105, rz=0.112, iris_hex="#15889E", pupil_scale=0.62, yaw=0.35, catch_scale=0.36, catch_offset=(0.03, 0.038))
    add_open_mouth(body, -0.37, -0.09, w=0.085, h=0.062)

    for side, nm in ((1, "Arm_L"), (-1, "Arm_R")):
        arm = make_empty(nm, (side * 0.33, -0.06, -0.04), body)
        add_capsule(f"{nm}_m", 0.075, 0.038, 0.18, pnk, arm, (0, 0, 0), (0.2, side * 1.35, 0), seg=12)
    for side, nm in ((1, "Leg_L"), (-1, "Leg_R")):
        leg = make_empty(nm, (side * 0.16, -0.04, -0.32), body)
        add_sphere(f"{nm}_m", 0.11, pnk, leg, (0, -0.05, -0.04), (0.72, 1.32, 0.52), (0, 0, side * -0.25), seg=12, rings=8)


# ==============================================================================
# 6. MAUZI (#052) — Cream cat + gold forehead Koban coin + whiskers + curly tail
# ==============================================================================
def build_mauzi():
    crm = mat("#F4E8C1", roughness=0.66)
    brn = mat("#A45B2A", roughness=0.68)
    drk = mat("#2B2320", roughness=0.64)
    gld = mat("#F5C533", roughness=0.25, metallic=0.72, coat=0.5)

    body = make_empty("Body", (0, 0, 0.38))
    add_sphere("Torso", 0.19, crm, body, (0, 0, 0), (0.94, 0.88, 1.18), seg=16, rings=12)

    head = make_empty("Head", (0, -0.02, 0.28), body)
    add_sphere("Skull", 0.25, crm, head, (0, -0.02, 0.12), (1.18, 0.92, 0.88), seg=20, rings=14)
    # Gold Koban coin
    add_sphere("Coin", 0.088, gld, head, (0, -0.225, 0.24), (0.58, 0.25, 1.22), (-0.25, 0, 0), seg=14, rings=10)
    # Dark ears with peach inner
    for side, nm in ((1, "Ear_L"), (-1, "Ear_R")):
        ear = make_empty(nm, (side * 0.20, 0.0, 0.25), head)
        add_cone(f"{nm}_m", 0.105, 0.018, 0.19, drk, ear, (0, 0, 0), (0.05, side * 0.35, 0), seg=12, scale=(0.9, 0.45, 1.0))
        add_cone(f"{nm}_i", 0.068, 0.01, 0.12, mat("#F3B78E", roughness=0.68), ear, (side * 0.01, -0.038, 0.02), (0.05, side * 0.35, 0), seg=10, scale=(0.85, 0.28, 1.0))
    # Cheek & top whiskers
    for side in (-1, 1):
        for dz, tilt in ((0.12, 0.14), (0.05, -0.10)):
            add_tube(f"Whisk_{side}", [(side * 0.22, -0.16, dz), (side * 0.40, -0.14, dz + tilt * 0.4)], [0.015, 0.005], crm, head, seg=6)
        add_tube(f"WhiskT_{side}", [(side * 0.08, -0.14, 0.30), (side * 0.14, -0.12, 0.46)], [0.015, 0.005], crm, head, seg=6)

    add_eye_pair(head, 0.12, -0.23, 0.115, rx=0.066, rz=0.082, pupil_scale=0.35, yaw=0.22, catch_scale=0.26)
    add_smile_tube(head, -0.24, 0.035, width=0.11, dip=0.016, r=0.009)

    for side, nm in ((1, "Arm_L"), (-1, "Arm_R")):
        arm = make_empty(nm, (side * 0.17, -0.02, 0.10), body)
        add_capsule(f"{nm}_m", 0.052, 0.044, 0.24, crm, arm, (0, 0, 0), (0.45, side * 1.15, 0), seg=12)
        add_sphere(f"{nm}_paw", 0.062, crm, arm, (side * 0.24, -0.05, 0.08), (1.0, 1.0, 0.9), seg=10, rings=8)
    for side, nm in ((1, "Leg_L"), (-1, "Leg_R")):
        leg = make_empty(nm, (side * 0.12, 0, -0.16), body)
        add_capsule(f"{nm}_m", 0.054, 0.046, 0.20, crm, leg, (0, 0, -0.16), (0, 0, 0), seg=12)
        add_sphere(f"{nm}_ft", 0.072, brn, leg, (0, -0.06, -0.18), (0.85, 1.38, 0.56), seg=12, rings=8)

    tail = make_empty("Tail", (0, 0.16, -0.10), body)
    tpts = [(0, 0, 0), (0.04, 0.20, 0.04), (0.12, 0.34, 0.20), (0.12, 0.36, 0.38), (0.05, 0.30, 0.44), (0.02, 0.22, 0.34)]
    add_tube("Tail_m", tpts[:3], [0.048, 0.044, 0.042], crm, tail, seg=10)
    add_tube("Tail_tip", tpts[2:], [0.044, 0.052, 0.056, 0.048], brn, tail, seg=10)


# ==============================================================================
# 7. ENTON (#054) — Golden duck holding its head + wide bill + 3 hair strands
# ==============================================================================
def build_enton():
    yel = mat("#F5C342", roughness=0.65)
    bill = mat("#EFE1C2", roughness=0.66)
    blk = mat("#1C1917", roughness=0.62)

    body = make_empty("Body", (0, 0, 0.38))
    add_sphere("Torso", 0.28, yel, body, (0, 0, 0), (1.02, 0.96, 1.12), seg=18, rings=14)

    head = make_empty("Head", (0, -0.02, 0.28), body)
    add_sphere("Skull", 0.23, yel, head, (0, 0, 0.14), (1.0, 0.98, 1.0), seg=20, rings=14)
    # 3 iconic hair tufts
    for tx, rot_y in ((-0.04, -0.35), (0.0, 0.0), (0.04, 0.35)):
        add_capsule(f"Hair_{tx}", 0.018, 0.008, 0.13, blk, head, (tx, 0.0, 0.35), (0.15, rot_y, 0), seg=8)
    # Flat duck bill
    add_sphere("Bill", 0.16, bill, head, (0, -0.22, 0.07), (1.08, 1.16, 0.38), (0.28, 0, 0), seg=16, rings=10)
    for side in (-1, 1):
        add_sphere(f"Nostril_{side}", 0.012, blk, head, (side * 0.036, -0.24, 0.125), (1.0, 0.6, 0.6), seg=6, rings=6)
    add_eye_pair(head, 0.10, -0.20, 0.19, rx=0.068, rz=0.064, pupil_scale=0.22, yaw=0.20, catch_scale=0.0)

    # Arms raised slightly holding its temples (signature pose!)
    for side, nm in ((1, "Arm_L"), (-1, "Arm_R")):
        arm = make_empty(nm, (side * 0.24, -0.02, 0.16), body)
        add_capsule(f"{nm}_m", 0.075, 0.052, 0.26, yel, arm, (0, 0, 0), (0.12, side * 0.25, 0), seg=12)

    for side, nm in ((1, "Leg_L"), (-1, "Leg_R")):
        leg = make_empty(nm, (side * 0.14, 0.0, -0.27), body)
        add_sphere(f"{nm}_ft", 0.12, bill, leg, (0, -0.08, -0.04), (0.95, 1.25, 0.35), (0, 0, side * -0.22), seg=12, rings=8)

    tail = make_empty("Tail", (0, 0.22, -0.14), body)
    add_cone("Tail_m", 0.085, 0.014, 0.24, yel, tail, (0, 0, 0), (-1.1, 0, 0), seg=10)


# ==============================================================================
# 8. FUKANO (#058) — Cute striped orange puppy + fluffy cream mane & tail
# ==============================================================================
def build_fukano():
    org = mat("#EC7D32", roughness=0.66)
    crm = mat("#F5E7C1", roughness=0.72)
    strp = mat("#27272A", roughness=0.64)
    ear_in = mat("#6B3A1E", roughness=0.70)

    body = make_empty("Body", (0, 0, 0.42))
    add_sphere("Torso", 0.25, org, body, (0, 0.06, 0), (0.92, 1.38, 0.90), seg=18, rings=12)
    # Tiger stripes on back
    for dy in (-0.06, 0.10, 0.24):
        add_sphere("Stripe", 0.09, strp, body, (0, dy, 0.15), (2.1, 0.38, 0.65), seg=10, rings=6)

    tuft = make_empty("HairTuft", (0, -0.22, 0.04), body)
    add_sphere("Mane", 0.19, crm, tuft, (0, -0.04, 0.0), (1.06, 0.78, 1.15), seg=14, rings=10)
    add_cone("ManeSpike", 0.10, 0.018, 0.18, crm, tuft, (0, -0.14, -0.14), (2.8, 0, 0), seg=10)

    head = make_empty("Head", (0, -0.26, 0.22), body)
    add_sphere("Skull", 0.22, org, head, (0, -0.04, 0.10), (1.06, 0.98, 0.94), seg=20, rings=14)
    add_sphere("Muzzle", 0.135, crm, head, (0, -0.20, 0.02), (1.16, 0.85, 0.70), seg=14, rings=10)
    add_sphere("Nose", 0.042, strp, head, (0, -0.295, 0.065), (1.25, 0.82, 0.75), seg=10, rings=8)
    add_cone("HeadTuft", 0.12, 0.016, 0.26, crm, head, (0, -0.06, 0.24), (0.65, 0, 0), seg=12, scale=(0.82, 1.0, 1.0))
    for side, nm in ((1, "Ear_L"), (-1, "Ear_R")):
        ear = make_empty(nm, (side * 0.19, 0.02, 0.20), head)
        add_sphere(f"{nm}_m", 0.12, org, ear, (side * 0.05, 0, -0.02), (0.85, 0.45, 0.95), (0, side * 0.35, 0), seg=12, rings=8)
        add_sphere(f"{nm}_i", 0.085, ear_in, ear, (side * 0.045, -0.035, -0.02), (0.8, 0.35, 0.85), (0, side * 0.35, 0), seg=10, rings=6)
    add_eye_pair(head, 0.105, -0.215, 0.13, rx=0.054, rz=0.064, iris_hex="#3B2314", pupil_scale=0.65, yaw=0.25)
    add_open_mouth(head, -0.27, -0.02, w=0.075, h=0.042)

    for nm, loc in [("Arm_L", (0.17, -0.18, -0.06)), ("Arm_R", (-0.17, -0.18, -0.06)), ("Leg_L", (0.16, 0.24, -0.06)), ("Leg_R", (-0.16, 0.24, -0.06))]:
        limb = make_empty(nm, loc, body)
        add_capsule(f"{nm}_m", 0.082, 0.066, 0.30, org, limb, (0, 0, -0.28), (0, 0, 0), seg=12)
        add_claws(limb, 2, 0, -0.065, -0.32, spacing=0.032, r=0.011, length=0.032)

    tail = make_empty("Tail", (0, 0.36, 0.06), body)
    add_sphere("Tail_p1", 0.18, crm, tail, (0, 0.14, 0.18), (0.85, 1.05, 1.15), (0.4, 0, 0), seg=14, rings=10)
    add_cone("Tail_tip", 0.12, 0.02, 0.18, crm, tail, (0, 0.20, 0.32), (0.65, 0, 0), seg=10)


# ==============================================================================
# 9. ABRA (#063) — Meditating yellow/brown psychic fox with closed eyes
# ==============================================================================
def build_abra():
    yel = mat("#EFC93E", roughness=0.65)
    crm = mat("#F5E7BA", roughness=0.70)
    brn = mat("#7A4E33", roughness=0.68)
    drk = mat("#231C18", roughness=0.64)

    body = make_empty("Body", (0, 0, 0.42))
    add_sphere("Torso", 0.19, yel, body, (0, 0, -0.02), (0.88, 0.80, 1.18), seg=16, rings=12)
    # Brown shoulder armor hugging torso neatly
    add_sphere("ChestArmor", 0.175, brn, body, (0, -0.02, 0.13), (1.02, 0.88, 0.50), seg=14, rings=10)

    head = make_empty("Head", (0, -0.02, 0.26), body)
    add_sphere("Skull", 0.24, yel, head, (0, -0.02, 0.12), (1.16, 0.96, 0.86), seg=18, rings=12)
    add_sphere("Snout", 0.135, crm, head, (0, -0.18, 0.05), (0.98, 0.96, 0.58), seg=14, rings=10)
    for side, nm in ((1, "Ear_L"), (-1, "Ear_R")):
        ear = make_empty(nm, (side * 0.18, 0.02, 0.24), head)
        add_cone(f"{nm}_m", 0.095, 0.014, 0.22, yel, ear, (0, 0, 0), (0.05, side * 0.35, 0), seg=12, scale=(0.82, 0.48, 1.0))
        add_cone(f"{nm}_i", 0.058, 0.008, 0.14, crm, ear, (side * 0.01, -0.032, 0.02), (0.05, side * 0.35, 0), seg=10, scale=(0.75, 0.32, 1.0))
    # Crisp closed serene eyes & gentle smile on outer front surface
    for side in (-1, 1):
        add_tube(f"ClosedEye_{side}", [(side * 0.045, -0.255, 0.148), (side * 0.11, -0.248, 0.158), (side * 0.175, -0.205, 0.142)], 0.015, drk, head, seg=6)
    add_smile_tube(head, -0.302, 0.042, width=0.072, dip=0.022, r=0.011)

    for side, nm in ((1, "Arm_L"), (-1, "Arm_R")):
        arm = make_empty(nm, (side * 0.16, -0.02, 0.14), body)
        add_sphere(f"{nm}_sh", 0.078, brn, arm, (side * 0.02, 0, 0), (1.02, 0.9, 0.72), seg=12, rings=8)
        add_capsule(f"{nm}_m", 0.048, 0.040, 0.23, yel, arm, (side * 0.03, -0.04, -0.04), (1.35, side * -0.45, 0), seg=10)
    for side, nm in ((1, "Leg_L"), (-1, "Leg_R")):
        leg = make_empty(nm, (side * 0.14, -0.02, -0.16), body)
        add_capsule(f"{nm}_m", 0.078, 0.054, 0.26, yel, leg, (0, -0.02, -0.06), (1.25, side * 0.75, 0), seg=12)

    tail = make_empty("Tail", (0, 0.14, -0.12), body)
    tpts = [(0, 0, 0), (0, 0.22, -0.04), (0, 0.38, 0.16), (0, 0.44, 0.42)]
    add_tube("Tail_m", tpts, [0.115, 0.095, 0.065, 0.022], yel, tail, seg=12)
    add_sphere("TailBand", 0.088, brn, tail, (0, 0.36, 0.18), (0.95, 0.95, 0.45), (0.65, 0, 0), seg=10, rings=8)


# ==============================================================================
# 10. MACHOLLO (#066) — Muscular slate-blue fighter + 3 brown head ridges
# ==============================================================================
def build_machollo():
    blu = mat("#7CA4B5", roughness=0.64)
    rdg = mat("#9D795B", roughness=0.68)

    body = make_empty("Body", (0, 0, 0.56))
    add_sphere("Torso", 0.26, blu, body, (0, 0, 0.02), (1.02, 0.88, 1.24), seg=18, rings=14)
    add_sphere("Chest", 0.23, blu, body, (0, -0.06, 0.16), (1.16, 0.82, 0.72), seg=16, rings=10)

    head = make_empty("Head", (0, -0.02, 0.34), body)
    add_sphere("Skull", 0.22, blu, head, (0, -0.02, 0.16), (1.02, 0.98, 1.04), seg=18, rings=14)
    # 3 iconic head ridges
    for rx, h in ((-0.085, 0.13), (0.0, 0.18), (0.085, 0.13)):
        add_sphere(f"Ridge_{rx}", 0.09, rdg, head, (rx, 0.0, 0.34 + h * 0.15), (0.30, 1.45, 0.88 + h), (0.1, 0, 0), seg=12, rings=8)
    add_eye_pair(head, 0.105, -0.20, 0.17, rx=0.060, rz=0.072, iris_hex="#5A636C", pupil_scale=0.58, tilt_z=0.14, yaw=0.25)
    add_smile_tube(head, -0.22, 0.07, width=0.11, dip=0.022, r=0.011, color="#FFFFFF")

    for side, nm in ((1, "Arm_L"), (-1, "Arm_R")):
        arm = make_empty(nm, (side * 0.25, -0.02, 0.19), body)
        add_sphere(f"{nm}_sh", 0.115, blu, arm, (side * 0.02, 0, 0), (1.02, 0.95, 0.92), seg=14, rings=10)
        add_capsule(f"{nm}_m", 0.080, 0.070, 0.26, blu, arm, (side * 0.03, 0, -0.02), (0.65, side * 1.95, 0), seg=12)
        add_sphere(f"{nm}_fist", 0.105, blu, arm, (side * 0.21, -0.18, -0.12), (1.0, 1.0, 0.95), seg=12, rings=8)
    for side, nm in ((1, "Leg_L"), (-1, "Leg_R")):
        leg = make_empty(nm, (side * 0.17, 0.0, -0.22), body)
        add_capsule(f"{nm}_m", 0.108, 0.085, 0.28, blu, leg, (0, 0, -0.26), (0, 0, 0), seg=12)
        add_sphere(f"{nm}_ft", 0.105, blu, leg, (0, -0.06, -0.28), (0.95, 1.32, 0.54), seg=12, rings=8)

    tail = make_empty("Tail", (0, 0.20, -0.16), body)
    add_cone("Tail_m", 0.095, 0.015, 0.30, blu, tail, (0, 0, 0), (-1.15, 0, 0), seg=12)


# ==============================================================================
# 11. GENGAR (#094) — Plump purple shadow ghost + spikes + crimson eyes + wide grin
# ==============================================================================
def build_gengar():
    pur = mat("#6B5B8E", roughness=0.68)
    red = mat("#EF4444", roughness=0.22, coat=0.7, emission_hex="#EF4444", emission_strength=0.45)
    wht = mat("#F8FAFC", roughness=0.35)

    body = make_empty("Body", (0, 0, 0.58))
    add_sphere("Torso", 0.44, pur, body, (0, 0, 0), (1.06, 0.98, 1.06), seg=22, rings=16)

    for side, nm in ((1, "Ear_L"), (-1, "Ear_R")):
        ear = make_empty(nm, (side * 0.26, 0.0, 0.32), body)
        add_cone(f"{nm}_m", 0.16, 0.015, 0.36, pur, ear, (0, 0, 0), (0.05, side * 0.45, 0), seg=12, scale=(0.95, 0.65, 1.0))

    spikes = make_empty("Spikes", (0, 0.06, 0.38), body)
    for x, y, z, h, rx in [(-0.08, -0.02, 0.02, 0.18, 0.25), (0.0, -0.05, 0.04, 0.22, 0.15), (0.08, -0.02, 0.02, 0.18, 0.25), (0.0, 0.18, -0.08, 0.18, -0.85), (0.0, 0.32, -0.26, 0.18, -1.25)]:
        add_cone("Spike", 0.085, 0.012, h, pur, spikes, (x, y, z), (rx, x * 2.0, 0), seg=10)

    # Mischievous crimson eyes
    add_eye_pair(body, 0.17, -0.37, 0.14, rx=0.092, rz=0.078, open_sclera=True, iris_hex="#EF4444", pupil_scale=0.32, tilt_z=0.32, yaw=0.35, catch_scale=0.0)
    # Huge white grinning crescent
    add_sphere("GrinBg", 0.28, wht, body, (0, -0.34, -0.06), (1.05, 0.42, 0.46), (0.1, 0, 0), seg=16, rings=10)
    for sx in (-0.18, -0.09, 0.0, 0.09, 0.18):
        add_tube(f"ToothLine_{sx}", [(sx, -0.455, -0.15), (sx, -0.468, 0.03)], 0.008, mat("#23192D", roughness=0.6), body, seg=6)

    for side, nm in ((1, "Arm_L"), (-1, "Arm_R")):
        arm = make_empty(nm, (side * 0.40, -0.02, 0.02), body)
        add_capsule(f"{nm}_m", 0.14, 0.075, 0.28, pur, arm, (0, 0, 0), (0.2, side * 1.4, 0), seg=12)
    for side, nm in ((1, "Leg_L"), (-1, "Leg_R")):
        leg = make_empty(nm, (side * 0.24, 0.0, -0.34), body)
        add_capsule(f"{nm}_m", 0.13, 0.095, 0.22, pur, leg, (0, 0, -0.16), (0, 0, 0), seg=12)

    tail = make_empty("Tail", (0, 0.34, -0.26), body)
    add_cone("Tail_m", 0.14, 0.015, 0.28, pur, tail, (0, 0, 0), (-1.2, 0, 0), seg=10)


# ==============================================================================
# 12. EVOLI (#133) — Adorable brown fox + fluffy cream neck ruff & tail tip
# ==============================================================================
def build_evoli():
    brn = mat("#C48448", roughness=0.68)
    crm = mat("#F5E7C1", roughness=0.74)
    ear_d = mat("#4A2C1D", roughness=0.68)

    body = make_empty("Body", (0, 0, 0.34))
    add_sphere("Torso", 0.18, brn, body, (0, 0.04, 0), (0.88, 1.32, 0.88), seg=18, rings=12)

    tuft = make_empty("HairTuft", (0, -0.16, 0.08), body)
    add_sphere("RuffMain", 0.19, crm, tuft, (0, -0.02, 0.0), (1.08, 0.92, 0.98), seg=16, rings=10)
    add_cone("RuffFront", 0.11, 0.018, 0.18, crm, tuft, (0, -0.14, -0.10), (2.75, 0, 0), seg=10)

    head = make_empty("Head", (0, -0.20, 0.20), body)
    add_sphere("Skull", 0.19, brn, head, (0, -0.02, 0.08), (1.06, 0.96, 0.92), seg=20, rings=14)
    for side, nm in ((1, "Ear_L"), (-1, "Ear_R")):
        ear = make_empty(nm, (side * 0.13, 0.02, 0.18), head)
        add_cone(f"{nm}_m", 0.095, 0.016, 0.30, brn, ear, (0, 0, 0), (-0.08, side * 0.56, 0), seg=12, scale=(0.82, 0.38, 1.0))
        add_cone(f"{nm}_i", 0.062, 0.01, 0.22, ear_d, ear, (side * 0.01, -0.026, 0.02), (-0.08, side * 0.56, 0), seg=10, scale=(0.76, 0.24, 1.0))
    add_eye_pair(head, 0.092, -0.185, 0.095, rx=0.052, rz=0.064, iris_hex="#4A2511", pupil_scale=0.65, yaw=0.26)
    add_sphere("Nose", 0.016, ear_d, head, (0, -0.205, 0.052), (1.2, 0.8, 0.7), seg=8, rings=6)
    add_open_mouth(head, -0.195, 0.015, w=0.062, h=0.036)

    for nm, loc in [("Arm_L", (0.12, -0.14, -0.06)), ("Arm_R", (-0.12, -0.14, -0.06)), ("Leg_L", (0.11, 0.18, -0.06)), ("Leg_R", (-0.11, 0.18, -0.06))]:
        limb = make_empty(nm, loc, body)
        add_capsule(f"{nm}_m", 0.056, 0.044, 0.24, brn, limb, (0, 0, -0.22), (0, 0, 0), seg=12)

    tail = make_empty("Tail", (0, 0.26, 0.02), body)
    add_sphere("Tail_b", 0.16, brn, tail, (0, 0.14, 0.12), (0.85, 1.15, 1.15), (0.4, 0, 0), seg=14, rings=10)
    add_cone("Tail_tip", 0.12, 0.016, 0.22, crm, tail, (0, 0.22, 0.26), (0.45, 0, 0), seg=12)


# ==============================================================================
# 13. RELAXO (#143) — Giant huggable sleepy teal-navy bear + cream belly & feet
# ==============================================================================
def build_relaxo():
    teal = mat("#2B6A7E", roughness=0.72)
    crm = mat("#F4E7C8", roughness=0.74)
    pad = mat("#A17C5A", roughness=0.72)
    drk = mat("#1C242B", roughness=0.65)
    wht = mat("#F8FAFC", roughness=0.45)

    body = make_empty("Body", (0, 0, 0.72))
    add_sphere("Torso", 0.68, teal, body, (0, 0, 0), (1.06, 0.96, 1.04), seg=22, rings=16)
    add_sphere("Belly", 0.54, crm, body, (0, -0.34, -0.06), (0.96, 0.62, 0.96), seg=18, rings=14)

    head = make_empty("Head", (0, -0.04, 0.62), body)
    add_sphere("Skull", 0.36, teal, head, (0, 0, 0.14), (1.08, 0.96, 0.96), seg=20, rings=14)
    add_sphere("Face", 0.29, crm, head, (0, -0.18, 0.10), (1.02, 0.68, 0.86), seg=18, rings=12)
    for side, nm in ((1, "Ear_L"), (-1, "Ear_R")):
        ear = make_empty(nm, (side * 0.25, 0.02, 0.34), head)
        add_cone(f"{nm}_m", 0.13, 0.025, 0.22, teal, ear, (0, 0, 0), (0, side * 0.28, 0), seg=12)
    # Peaceful closed eyes
    for side in (-1, 1):
        add_tube(f"SleepEye_{side}", [(side * 0.08, -0.36, 0.18), (side * 0.16, -0.35, 0.185), (side * 0.22, -0.32, 0.175)], 0.015, drk, head, seg=6)
    add_smile_tube(head, -0.365, 0.085, width=0.14, dip=0.028, r=0.012, color="#1C242B")
    for side in (-1, 1):
        add_cone(f"Tooth_{side}", 0.022, 0.004, 0.045, wht, head, (side * 0.095, -0.36, 0.075), (0, 0, 0), seg=6)

    for side, nm in ((1, "Arm_L"), (-1, "Arm_R")):
        arm = make_empty(nm, (side * 0.56, -0.10, 0.22), body)
        add_capsule(f"{nm}_m", 0.19, 0.13, 0.44, teal, arm, (0, 0, 0), (0.65, side * 1.15, 0), seg=14)
        add_claws(arm, 4, side * 0.36, -0.26, 0.10, spacing=0.045, r=0.018, length=0.055)
    for side, nm in ((1, "Leg_L"), (-1, "Leg_R")):
        leg = make_empty(nm, (side * 0.42, -0.30, -0.44), body)
        add_sphere(f"{nm}_ft", 0.26, crm, leg, (0, -0.16, 0), (0.95, 0.55, 1.05), seg=14, rings=10)
        add_sphere(f"{nm}_pad", 0.14, pad, leg, (0, -0.28, -0.02), (0.9, 0.32, 0.95), seg=12, rings=8)
        add_claws(leg, 3, 0, -0.20, 0.25, spacing=0.09, r=0.025, length=0.065, rot_x=-0.1)


# ==============================================================================
# 14. DRATINI (#147) — Graceful sky-blue coiled serpent + white wing ears & forehead gem
# ==============================================================================
def build_dratini():
    blu = mat("#72B4E3", roughness=0.58)
    wht = mat("#EEF6FC", roughness=0.62)

    body = make_empty("Body", (0, 0, 0.08))
    # Graceful coiled base sweeping up into upright neck
    pts = []
    rads = []
    for i in range(18):
        u = i / 17.0
        ang = u * math.pi * 1.85 + 0.5
        rad = 0.42 * (1.0 - 0.55 * u)
        pts.append((math.cos(ang) * rad, math.sin(ang) * rad, 0.08 + u * 0.06))
        rads.append(0.05 + 0.11 * u)
    # Upright chest/neck curve
    neck_pts = [(0.12, -0.14, 0.16), (0.04, -0.18, 0.42), (0.0, -0.16, 0.72), (0.0, -0.10, 0.98)]
    neck_rads = [0.16, 0.145, 0.13, 0.125]
    all_pts = pts + neck_pts
    all_rads = rads + neck_rads
    add_tube("SerpentBody", all_pts, all_rads, blu, body, seg=14)
    # White belly stripe along front of upright neck
    add_tube("BellyStripe", [(p[0], p[1] - 0.08, p[2]) for p in neck_pts], [0.10, 0.095, 0.088, 0.08], wht, body, seg=10)

    head = make_empty("Head", (0, -0.10, 1.02), body)
    add_sphere("Skull", 0.21, blu, head, (0, 0, 0.08), (0.98, 1.04, 1.02), seg=18, rings=14)
    add_sphere("Snout", 0.13, wht, head, (0, -0.18, 0.01), (1.08, 0.88, 0.74), seg=14, rings=10)
    add_sphere("Gem", 0.042, wht, head, (0, -0.185, 0.19), (0.9, 0.65, 1.0), seg=10, rings=8)
    for side, nm in ((1, "Ear_L"), (-1, "Ear_R")):
        ear = make_empty(nm, (side * 0.18, 0.02, 0.14), head)
        fin_pts = [(0, 0), (side * 0.16, 0.26), (side * 0.22, 0.08), (side * 0.26, 0.04), (side * 0.16, -0.06), (0, -0.04)]
        add_rounded_fin(f"{nm}_m", fin_pts, 0.028, wht, ear, (0, 0, 0), (0, 0, side * 0.18))
    add_eye_pair(head, 0.115, -0.175, 0.105, rx=0.056, rz=0.072, iris_hex="#6D28D9", pupil_scale=0.6, yaw=0.32)

    tail = make_empty("Tail", (pts[0][0], pts[0][1], 0.10), body)
    add_cone("TailTip", 0.052, 0.008, 0.22, blu, tail, (0, 0, 0), (0.5, 0.6, 0), seg=10)


# ==============================================================================
# 15. VULPIX (#037) — Terracotta-rust fox + golden curl crest + 6 curled tails
# ==============================================================================
def build_vulpix():
    rust = mat("#C96D45", roughness=0.66)
    paw = mat("#7A3E24", roughness=0.68)
    crm = mat("#F4E1B2", roughness=0.72)
    gld = mat("#F5CF7E", roughness=0.66)

    body = make_empty("Body", (0, 0, 0.36))
    add_sphere("Torso", 0.19, rust, body, (0, 0.04, 0), (0.88, 1.32, 0.90), seg=18, rings=12)
    add_sphere("Chest", 0.14, crm, body, (0, -0.14, 0.02), (0.85, 0.65, 1.10), seg=14, rings=10)

    head = make_empty("Head", (0, -0.18, 0.20), body)
    add_sphere("Skull", 0.19, rust, head, (0, -0.02, 0.08), (1.06, 1.0, 0.92), seg=20, rings=14)
    tuft = make_empty("HairTuft", (0, -0.06, 0.24), head)
    for dx, dz, r in ((-0.07, 0.0, 0.078), (0.0, 0.04, 0.095), (0.07, 0.0, 0.078)):
        add_sphere("Curl", r, gld, tuft, (dx, -0.02, dz), (0.9, 1.1, 1.05), seg=12, rings=8)
    for side, nm in ((1, "Ear_L"), (-1, "Ear_R")):
        ear = make_empty(nm, (side * 0.14, 0.02, 0.16), head)
        add_cone(f"{nm}_m", 0.095, 0.016, 0.22, rust, ear, (0, 0, 0), (-0.05, side * 0.52, 0), seg=12, scale=(0.85, 0.45, 1.0))
        add_cone(f"{nm}_i", 0.062, 0.01, 0.15, paw, ear, (side * 0.01, -0.026, 0.02), (-0.05, side * 0.52, 0), seg=10, scale=(0.76, 0.26, 1.0))
    add_eye_pair(head, 0.095, -0.185, 0.095, rx=0.050, rz=0.056, iris_hex="#4B2E1E", pupil_scale=0.62, yaw=0.28)
    add_sphere("Nose", 0.018, mat("#231815", roughness=0.5), head, (0, -0.215, 0.062), (1.2, 0.8, 0.7), seg=8, rings=6)

    for nm, loc in [("Arm_L", (0.12, -0.14, -0.06)), ("Arm_R", (-0.12, -0.14, -0.06)), ("Leg_L", (0.11, 0.18, -0.06)), ("Leg_R", (-0.11, 0.18, -0.06))]:
        limb = make_empty(nm, loc, body)
        add_capsule(f"{nm}_m", 0.056, 0.044, 0.18, rust, limb, (0, 0, -0.16), (0, 0, 0), seg=12)
        add_capsule(f"{nm}_p", 0.046, 0.042, 0.09, paw, limb, (0, 0, -0.26), (0, 0, 0), seg=10)

    # 6 curled orange fan tails!
    tail = make_empty("Tail", (0, 0.25, 0.04), body)
    fan_angles = (-0.85, -0.5, -0.18, 0.18, 0.5, 0.85)
    for idx, fa in enumerate(fan_angles):
        z_lift = 0.26 + (1.0 - abs(fa)) * 0.14
        pts = [
            (0, 0, 0),
            (math.sin(fa) * 0.14, 0.18, z_lift * 0.55),
            (math.sin(fa) * 0.24, 0.28, z_lift),
            (math.sin(fa) * 0.20, 0.18, z_lift + 0.08),
        ]
        add_tube(f"Tail_{idx}", pts, [0.065, 0.092, 0.105, 0.072], rust, tail, seg=10)


# ==============================================================================
# 16. FLEGMON (#079) — Chubby sleepy pink hippo-otter + cream snout + white-tipped tail
# ==============================================================================
def build_flegmon():
    pnk = mat("#F09DB0", roughness=0.66)
    crm = mat("#F5E7C4", roughness=0.70)
    wht = mat("#F8FAFC", roughness=0.65)

    body = make_empty("Body", (0, 0, 0.30))
    add_sphere("Torso", 0.28, pnk, body, (0, 0.08, 0), (1.0, 1.48, 0.84), seg=18, rings=12)

    head = make_empty("Head", (0, -0.30, 0.04), body)
    add_sphere("Skull", 0.23, pnk, head, (0, -0.02, 0.08), (1.08, 1.0, 0.92), seg=18, rings=12)
    add_sphere("Snout", 0.18, crm, head, (0, -0.18, 0.02), (1.16, 0.88, 0.58), seg=16, rings=10)
    add_open_mouth(head, -0.26, -0.04, w=0.11, h=0.05)
    for side, nm in ((1, "Ear_L"), (-1, "Ear_R")):
        ear = make_empty(nm, (side * 0.18, 0.02, 0.20), head)
        add_sphere(f"{nm}_m", 0.078, pnk, ear, (0, 0, 0), (0.95, 0.45, 0.95), seg=12, rings=8)
    add_eye_pair(head, 0.105, -0.21, 0.14, rx=0.068, rz=0.064, pupil_scale=0.18, yaw=0.25, catch_scale=0.0)

    for nm, loc in [("Arm_L", (0.20, -0.16, -0.10)), ("Arm_R", (-0.20, -0.16, -0.10)), ("Leg_L", (0.19, 0.28, -0.10)), ("Leg_R", (-0.19, 0.28, -0.10))]:
        limb = make_empty(nm, loc, body)
        add_capsule(f"{nm}_m", 0.092, 0.075, 0.24, pnk, limb, (0, -0.04, -0.06), (-1.25, 0, 0), seg=12)
        add_claws(limb, 1, 0, -0.24, -0.10, spacing=0.0, r=0.024, length=0.05)

    tail = make_empty("Tail", (0, 0.44, 0.02), body)
    tpts = [(0, 0, 0), (0, 0.24, 0.14), (0, 0.32, 0.40), (0, 0.14, 0.56), (0, -0.12, 0.52)]
    add_tube("Tail_m", tpts[:4], [0.115, 0.098, 0.082, 0.066], pnk, tail, seg=12)
    add_tube("Tail_tip", tpts[3:], [0.066, 0.028], wht, tail, seg=10)


# ==============================================================================
# 17. TRAGOSSO (#104) — Cinnamon dino + ivory skull helmet + bone club
# ==============================================================================
def build_tragosso():
    brn = mat("#C8844A", roughness=0.68)
    crm = mat("#F5E7C1", roughness=0.72)
    bn = mat("#EDEAE2", roughness=0.58)
    drk = mat("#231C18", roughness=0.62)

    body = make_empty("Body", (0, 0, 0.38))
    add_sphere("Torso", 0.24, brn, body, (0, 0, 0), (0.98, 0.90, 1.14), seg=18, rings=12)
    add_sphere("Belly", 0.20, crm, body, (0, -0.08, -0.02), (0.86, 0.72, 0.96), seg=16, rings=12)
    # Little dorsal spikes
    for z in (0.14, 0.0, -0.12):
        add_cone("BackSpike", 0.048, 0.008, 0.09, brn, body, (0, 0.20, z), (-1.2, 0, 0), seg=8)

    head = make_empty("Head", (0, -0.02, 0.28), body)
    add_sphere("InnerHead", 0.19, brn, head, (0, -0.02, 0.12), (0.96, 0.96, 0.96), seg=16, rings=12)

    # Signature ivory skull helmet with visible brown eye-sockets & sparkling eyes!
    skull = make_empty("SkullMask", (0, -0.02, 0.14), head)
    add_sphere("HelmetDome", 0.23, bn, skull, (0, 0.0, 0.04), (1.06, 1.04, 0.92), seg=18, rings=12)
    add_sphere("HelmetSnout", 0.16, bn, skull, (0, -0.22, -0.05), (0.92, 1.15, 0.68), (0.15, 0, 0), seg=16, rings=10)
    for side in (-1, 1):
        add_cone(f"Horn_{side}", 0.055, 0.016, 0.19, bn, skull, (side * 0.15, 0.02, 0.16), (-0.15, side * 0.45, 0), seg=10)
        add_sphere(f"Nostril_{side}", 0.026, drk, skull, (side * 0.072, -0.355, -0.055), (0.8, 0.65, 1.1), seg=8, rings=6)
        # Warm cinnamon face peek-through inside skull eye sockets
        add_sphere(f"EyeSocket_{side}", 0.088, brn, skull, (side * 0.128, -0.175, 0.048), (1.0, 0.65, 0.88), (0, 0, side * -0.45), seg=12, rings=8)
    add_eye_pair(skull, 0.128, -0.218, 0.048, rx=0.052, rz=0.062, iris_hex="#3E2723", pupil_scale=0.62, tilt_z=0.14, yaw=0.45)

    arm_l = make_empty("Arm_L", (0.21, -0.02, 0.10), body)
    add_capsule("Arm_L_m", 0.068, 0.050, 0.22, brn, arm_l, (0, 0, 0), (0.35, 2.25, 0), seg=12)
    arm_r = make_empty("Arm_R", (-0.21, -0.02, 0.10), body)
    add_capsule("Arm_R_m", 0.068, 0.050, 0.22, brn, arm_r, (0, 0, 0), (0.55, -2.15, 0), seg=12)
    # Bone club held proudly in Arm_R!
    bone = make_empty("Bone", (-0.18, -0.10, -0.08), arm_r)
    add_capsule("BoneShaft", 0.032, 0.032, 0.36, bn, bone, (0, 0, 0), (-0.65, -0.75, 0), seg=10)
    for ex, ez in ((-0.03, 0.02), (0.03, -0.02)):
        add_sphere("BoneKnob", 0.052, bn, bone, (-0.21 + ex, -0.18, 0.21 + ez), (1, 1, 1), seg=10, rings=8)

    for side, nm in ((1, "Leg_L"), (-1, "Leg_R")):
        leg = make_empty(nm, (side * 0.15, 0.0, -0.18), body)
        add_capsule(f"{nm}_m", 0.095, 0.075, 0.20, brn, leg, (0, 0, -0.18), (0, 0, 0), seg=12)
        add_claws(leg, 1, 0, -0.09, -0.19, spacing=0.0, r=0.028, length=0.055)

    tail = make_empty("Tail", (0, 0.18, -0.14), body)
    add_cone("Tail_m", 0.095, 0.015, 0.30, brn, tail, (0, 0, 0), (-1.2, 0, 0), seg=10)


# ==============================================================================
# 18. LAPRAS (#131) — Gentle sky-blue sea giant + long neck + spiky slate shell + flippers
# ==============================================================================
def build_lapras():
    blu = mat("#5BB1DB", roughness=0.60)
    spot = mat("#2B74A0", roughness=0.64)
    crm = mat("#F5EBC4", roughness=0.68)
    shl = mat("#8F8B9C", roughness=0.68)

    body = make_empty("Body", (0, 0, 0.36))
    add_sphere("Torso", 0.56, blu, body, (0, 0.06, 0.06), (1.02, 1.42, 0.72), seg=20, rings=14)
    add_sphere("Belly", 0.50, crm, body, (0, -0.02, -0.10), (0.94, 1.38, 0.56), seg=16, rings=10)
    for x, y, z, r in [(-0.46, -0.06, 0.04, 0.08), (0.48, 0.16, 0.02, 0.09), (-0.44, 0.32, 0.02, 0.07)]:
        add_sphere("Spot", r, spot, body, (x, y, z), (0.5, 1.0, 0.9), seg=8, rings=6)

    shell = make_empty("Shell", (0, 0.24, 0.22), body)
    add_sphere("ShellDome", 0.48, shl, shell, (0, 0, 0), (1.04, 1.18, 0.80), seg=18, rings=12)
    add_sphere("ShellRim", 0.51, shl, shell, (0, 0, -0.10), (1.06, 1.22, 0.26), seg=16, rings=8)
    for sx, sy, sz in [(0, -0.18, 0.34), (-0.28, 0.02, 0.26), (0.28, 0.02, 0.26), (-0.22, 0.28, 0.20), (0.22, 0.28, 0.20), (0, 0.16, 0.32)]:
        add_cone("ShellKnob", 0.095, 0.032, 0.22, shl, shell, (sx, sy, sz), (sy * 1.1, -sx * 1.1, 0), seg=10)

    neck = make_empty("Neck", (0, -0.44, 0.16), body)
    npts = [(0, 0, 0), (0, -0.14, 0.38), (0, -0.12, 0.78), (0, -0.08, 1.02)]
    add_tube("Neck_m", npts, [0.23, 0.165, 0.145, 0.14], blu, neck, seg=14)
    add_tube("NeckFront", [(p[0], p[1] - 0.09, p[2]) for p in npts], [0.16, 0.115, 0.095, 0.088], crm, neck, seg=10)

    head = make_empty("Head", (0, -0.10, 1.06), neck)
    add_sphere("Skull", 0.22, blu, head, (0, -0.04, 0.06), (0.98, 1.08, 0.96), seg=18, rings=14)
    add_sphere("Snout", 0.15, blu, head, (0, -0.22, 0.0), (0.95, 1.05, 0.72), seg=14, rings=10)
    add_sphere("Jaw", 0.14, crm, head, (0, -0.21, -0.08), (0.92, 0.98, 0.42), seg=12, rings=8)
    add_cone("Horn", 0.056, 0.012, 0.17, blu, head, (0, -0.18, 0.22), (0.35, 0, 0), seg=10)
    for side, nm in ((1, "Ear_L"), (-1, "Ear_R")):
        ear = make_empty(nm, (side * 0.18, 0.04, 0.18), head)
        add_sphere(f"{nm}_m", 0.11, blu, ear, (0, 0, 0), (0.88, 0.52, 1.02), seg=12, rings=8)
    add_eye_pair(head, 0.115, -0.20, 0.095, rx=0.058, rz=0.066, iris_hex="#4A2E20", pupil_scale=0.62, yaw=0.35)

    for side, nm in ((1, "Arm_L"), (-1, "Arm_R")):
        flip = make_empty(nm, (side * 0.48, -0.18, -0.16), body)
        add_sphere(f"{nm}_m", 0.28, blu, flip, (side * 0.24, -0.08, -0.04), (1.35, 0.62, 0.24), (0, side * 0.18, side * -0.32), seg=12, rings=8)
    for side, nm in ((1, "Leg_L"), (-1, "Leg_R")):
        flip = make_empty(nm, (side * 0.40, 0.52, -0.18), body)
        add_sphere(f"{nm}_m", 0.22, blu, flip, (side * 0.18, 0.12, -0.04), (1.18, 0.58, 0.22), (0, side * 0.12, side * -0.85), seg=12, rings=8)


# ==============================================================================
# 19. MEW (#151) — Delicate pastel-pink psychic kitten + long ribbon tail
# ==============================================================================
def build_mew():
    pnk = mat("#F6C1D4", roughness=0.62, emission_hex="#F9A8D4", emission_strength=0.14)

    body = make_empty("Body", (0, 0, 0.46))
    add_sphere("Torso", 0.16, pnk, body, (0, 0, 0), (0.94, 0.88, 1.32), seg=18, rings=12)

    head = make_empty("Head", (0, -0.04, 0.24), body)
    add_sphere("Skull", 0.18, pnk, head, (0, 0, 0.08), (1.12, 0.96, 0.92), seg=20, rings=14)
    add_sphere("Snout", 0.10, pnk, head, (0, -0.15, 0.03), (0.92, 0.82, 0.62), seg=12, rings=8)
    for side, nm in ((1, "Ear_L"), (-1, "Ear_R")):
        ear = make_empty(nm, (side * 0.13, 0.0, 0.20), head)
        add_cone(f"{nm}_m", 0.068, 0.012, 0.13, pnk, ear, (0, 0, 0), (0.04, side * 0.35, 0), seg=10)
    add_eye_pair(head, 0.095, -0.158, 0.102, rx=0.066, rz=0.080, iris_hex="#1D8FE1", pupil_scale=0.56, yaw=0.32, catch_scale=0.38)

    for side, nm in ((1, "Arm_L"), (-1, "Arm_R")):
        arm = make_empty(nm, (side * 0.14, -0.04, 0.10), body)
        add_capsule(f"{nm}_m", 0.040, 0.026, 0.16, pnk, arm, (0, 0, 0), (0.55, side * 1.15, 0), seg=10)
    for side, nm in ((1, "Leg_L"), (-1, "Leg_R")):
        leg = make_empty(nm, (side * 0.11, 0.0, -0.14), body)
        add_sphere(f"{nm}_hip", 0.085, pnk, leg, (0, 0, -0.06), (0.85, 1.0, 1.25), seg=12, rings=8)
        add_capsule(f"{nm}_ft", 0.042, 0.032, 0.24, pnk, leg, (0, -0.02, -0.34), (0.25, 0, 0), seg=10)

    # Graceful floating S-curve ribbon tail!
    tail = make_empty("Tail", (0, 0.12, -0.12), body)
    tpts = [
        (0.0, 0.0, 0.0), (0.14, 0.24, 0.10), (0.28, 0.36, 0.32),
        (0.18, 0.30, 0.56), (-0.08, 0.22, 0.66), (-0.28, 0.16, 0.54),
        (-0.34, 0.08, 0.36),
    ]
    add_tube("Tail_m", tpts, [0.036, 0.028, 0.024, 0.022, 0.022, 0.028, 0.018], pnk, tail, seg=10)
    add_sphere("TailPaddle", 0.095, pnk, tail, (-0.34, 0.06, 0.30), (0.52, 0.22, 1.45), (0.2, 0.4, 0), seg=12, rings=8)


# ==============================================================================
# 20. DIE MAUS (#152) — Iconic German "Sendung mit der Maus"!
#     Warm orange rounded capsule body, brown ears (one perked, one folded flop!),
#     brown half-lidded smiling eyes, black oval nose, 3 whiskers per side, brown arms & legs!
# ==============================================================================
def build_die_maus():
    org = mat("#F29224", roughness=0.68)
    brn = mat("#964B1C", roughness=0.70)
    blk = mat("#1A1412", roughness=0.45)

    body = make_empty("Body", (0, 0, 0.58))
    # Classic iconic capsule/bean orange silhouette
    add_capsule("Torso", 0.27, 0.24, 0.44, org, body, (0, 0, -0.18), (0, 0, 0), seg=24, rings=8)

    head = make_empty("Head", (0, 0, 0.32), body)
    # Ears matching die_maus.png: left ear perked upright-rounded, right ear folded/drooping!
    ear_l = make_empty("Ear_L", (0.12, 0.0, 0.14), head)
    add_sphere("Ear_L_m", 0.125, brn, ear_l, (0.04, 0, 0.11), (0.88, 0.36, 1.18), (0, 0.28, 0), seg=16, rings=10)
    ear_r = make_empty("Ear_R", (-0.12, 0.0, 0.14), head)
    add_sphere("Ear_R_base", 0.098, brn, ear_r, (-0.02, 0, 0.08), (0.78, 0.35, 0.88), (0, -0.18, 0), seg=14, rings=10)
    add_sphere("Ear_R_flop", 0.112, brn, ear_r, (-0.105, -0.02, 0.065), (1.06, 0.36, 0.62), (0, 0.58, 0), seg=14, rings=10)

    # Half-lidded smiling iconic eyes
    add_eye_pair(head, 0.098, -0.232, 0.01, rx=0.068, rz=0.074, pupil_scale=0.50, open_sclera=True, sleepy_lid_hex="#964B1C", yaw=0.18, catch_scale=0.28, catch_offset=(0.015, 0.002))

    # Black oval nose + wide cheerful smile + 3 whiskers per side!
    add_sphere("Nose", 0.048, blk, body, (0, -0.278, 0.19), (1.18, 0.72, 0.86), seg=12, rings=8)
    add_smile_tube(body, -0.270, 0.105, width=0.155, dip=0.068, r=0.012, color="#1A1412")
    for side in (-1, 1):
        for dz, tilt in ((0.032, 0.05), (0.0, 0.0), (-0.032, -0.05)):
            add_tube(f"Whisk_{side}", [(side * 0.08, -0.26, 0.185 + dz), (side * 0.31, -0.21, 0.185 + dz + tilt)], [0.007, 0.003], blk, body, seg=6)

    # Brown arms angled cheerfully outward
    for side, nm in ((1, "Arm_L"), (-1, "Arm_R")):
        arm = make_empty(nm, (side * 0.24, 0.0, 0.10), body)
        add_capsule(f"{nm}_m", 0.078, 0.056, 0.32, brn, arm, (0, 0, 0), (0.08, side * 2.58, 0), seg=14)
        add_sphere(f"{nm}_paw", 0.068, brn, arm, (side * 0.17, -0.02, -0.28), (1.0, 0.85, 1.1), seg=10, rings=8)

    # Sturdy brown legs + round paws
    for side, nm in ((1, "Leg_L"), (-1, "Leg_R")):
        leg = make_empty(nm, (side * 0.135, 0.0, -0.28), body)
        add_capsule(f"{nm}_m", 0.082, 0.074, 0.26, brn, leg, (0, 0, -0.22), (0, 0, 0), seg=14)
        add_sphere(f"{nm}_ft", 0.095, brn, leg, (0, -0.07, -0.24), (0.98, 1.28, 0.56), seg=14, rings=8)

    # Cute thin brown mouse tail curving behind
    tail = make_empty("Tail", (0, 0.24, -0.24), body)
    add_tube("Tail_m", [(0, 0, 0), (0.04, 0.16, -0.02), (0.14, 0.28, 0.08), (0.18, 0.32, 0.22)], [0.026, 0.020, 0.014, 0.008], brn, tail, seg=8)


# ==============================================================================
# 21. SASKIA (#153) — Beloved plush brown monkey in light blue corduroy overalls
#     with two white buttons + wooden bead necklace + cream muzzle/ears/paws!
# ==============================================================================
def build_saskia():
    fur = mat("#8B7647", roughness=0.80)       # warm fuzzy olive-brown plush matching saskia.png
    crm = mat("#EED6B8", roughness=0.74)       # soft cream muzzle/inner-ears/hands/feet
    denim = mat("#9CC0DB", roughness=0.76)     # light blue corduroy overalls
    btn = mat("#F8FAFC", roughness=0.35)       # white buttons
    bead = mat("#B86228", roughness=0.42)      # orange-brown wooden beads
    rope = mat("#C4AE84", roughness=0.82)
    nose_m = mat("#E8A33D", roughness=0.52)    # cute warm golden button nose!

    body = make_empty("Body", (0, 0, 0.44))
    add_sphere("Torso", 0.22, fur, body, (0, 0, 0), (1.02, 0.90, 1.26), seg=18, rings=14)
    # Light-blue corduroy overalls (dungarees)!
    add_sphere("Overalls", 0.23, denim, body, (0, -0.02, -0.04), (1.06, 0.96, 0.98), seg=18, rings=12)
    add_sphere("OverallBib", 0.17, denim, body, (0, -0.14, 0.11), (0.98, 0.56, 0.72), seg=14, rings=10)
    for side in (-1, 1):
        # Straps
        add_tube(f"Strap_{side}", [(side * 0.13, -0.16, 0.20), (side * 0.14, -0.02, 0.29), (side * 0.13, 0.16, 0.12)], 0.028, denim, body, seg=8)
        # White buttons
        add_sphere(f"Btn_{side}", 0.026, btn, body, (side * 0.115, -0.225, 0.17), (1.0, 0.45, 1.0), seg=10, rings=8)

    # Wooden bead necklace!
    add_torus_arc("NeckCord", 0.165, 0.010, 0, math.tau, rope, body, (0, -0.02, 0.25), (math.pi * 0.5, 0, 0), steps=18, seg=6)
    for bx, bz in ((0.08, 0.23), (0.115, 0.205)):
        add_sphere("Bead", 0.036, bead, body, (bx, -0.165, bz), (1.0, 1.0, 1.0), seg=10, rings=8)

    head = make_empty("Head", (0, -0.02, 0.30), body)
    add_sphere("Skull", 0.22, fur, head, (0, 0, 0.14), (1.02, 0.96, 1.02), seg=20, rings=14)
    # Soft cream face mask & round muzzle
    add_sphere("FaceMask", 0.155, crm, head, (0, -0.14, 0.14), (0.92, 0.56, 0.92), seg=16, rings=12)
    add_sphere("Muzzle", 0.115, crm, head, (0, -0.19, 0.06), (1.06, 0.80, 0.72), seg=14, rings=10)
    add_sphere("Nose", 0.032, nose_m, head, (0, -0.275, 0.085), (1.18, 0.75, 0.82), seg=10, rings=8)
    for side, nm in ((1, "Ear_L"), (-1, "Ear_R")):
        ear = make_empty(nm, (side * 0.21, 0.0, 0.14), head)
        add_sphere(f"{nm}_m", 0.095, fur, ear, (side * 0.02, 0, 0), (0.92, 0.48, 0.98), seg=14, rings=10)
        add_sphere(f"{nm}_i", 0.068, crm, ear, (side * 0.02, -0.036, 0), (0.86, 0.32, 0.88), seg=12, rings=8)
    add_eye_pair(head, 0.072, -0.218, 0.175, rx=0.034, rz=0.044, open_sclera=False, yaw=0.14, catch_scale=0.38, catch_offset=(0.012, 0.016))
    add_smile_tube(head, -0.275, 0.038, width=0.062, dip=0.018, r=0.008, color="#3E2B1E")

    # Long plush monkey arms & cream hands
    for side, nm in ((1, "Arm_L"), (-1, "Arm_R")):
        arm = make_empty(nm, (side * 0.20, -0.02, 0.18), body)
        add_capsule(f"{nm}_m", 0.072, 0.060, 0.36, fur, arm, (0, 0, 0), (0.12, side * 2.86, 0), seg=12)
        add_sphere(f"{nm}_paw", 0.072, crm, arm, (side * 0.11, -0.04, -0.36), (0.95, 0.78, 1.18), seg=12, rings=8)

    # Plush monkey legs & cream feet
    for side, nm in ((1, "Leg_L"), (-1, "Leg_R")):
        leg = make_empty(nm, (side * 0.12, 0.0, -0.18), body)
        add_capsule(f"{nm}_m", 0.076, 0.066, 0.22, fur, leg, (0, 0, -0.20), (0, 0, 0), seg=12)
        add_sphere(f"{nm}_ft", 0.088, crm, leg, (0, -0.08, -0.22), (0.92, 1.32, 0.56), seg=12, rings=8)

    # Cute curved monkey tail!
    tail = make_empty("Tail", (0, 0.20, -0.14), body)
    tpts = [(0, 0, 0), (0, 0.18, -0.04), (0.04, 0.34, 0.08), (0.10, 0.36, 0.28), (0.06, 0.28, 0.38)]
    add_tube("Tail_m", tpts, [0.052, 0.044, 0.038, 0.034, 0.030], fur, tail, seg=10)


POKEMON_BUILDERS = [
    ("bisasam", build_bisasam, 1.02),
    ("glumanda", build_glumanda, 1.08),
    ("schiggy", build_schiggy, 0.88),
    ("pikachu", build_pikachu, 0.90),
    ("pummeluff", build_pummeluff, 0.98),
    ("mauzi", build_mauzi, 1.08),
    ("enton", build_enton, 1.10),
    ("fukano", build_fukano, 1.12),
    ("abra", build_abra, 1.12),
    ("machollo", build_machollo, 1.44),
    ("gengar", build_gengar, 1.48),
    ("evoli", build_evoli, 0.85),
    ("relaxo", build_relaxo, 2.08),
    ("dratini", build_dratini, 1.88),
    ("vulpix", build_vulpix, 1.02),
    ("flegmon", build_flegmon, 1.02),
    ("tragosso", build_tragosso, 1.08),
    ("lapras", build_lapras, 1.98),
    ("mew", build_mew, 0.92),
    ("die_maus", build_die_maus, 1.22),
    ("saskia", build_saskia, 1.18),
]


def main():
    print(f"=== Building {len(POKEMON_BUILDERS)} Palworld-Toon 3D Pokémon GLBs -> {OUT_DIR} ===")
    for poke_id, fn, height in POKEMON_BUILDERS:
        clear_scene()
        fn()
        export_pokemon_glb(poke_id, height)
    print("=== DONE! All 21 Pokémon GLBs exported. ===")


if __name__ == "__main__":
    main()
