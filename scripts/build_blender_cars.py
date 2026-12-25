#!/usr/bin/env python3
"""
Project Love Fighter v3.2.0 — Blender 4.0 Hard-Surface Car Sculptor (V2 Flush & Detailed)
Exports sleek, smooth, stylized GTA/Pop-Art GLB vehicles:
  - public/assets/models/ford_mustang.glb  (obsidian black S550 fastback w/ twin amber stripes, recessed grille, deep 10-spoke alloys, red calipers)
  - public/assets/models/vw_eos.glb        (steel-blue open-top convertible w/ seamless beltline, chrome A-pillar frame, tan leather cabin, pink gear knob, deep 10-spoke alloys)

Coordinate contract (after glTF export_yup=True):
  - Blender (x, y, z) -> glTF (x, z, -y)
  - Forward: +X   |   Up: +Y (tire bottoms at y = 0.0)   |   Width: Z
  - Separate wheel nodes pivoted at axle centers: Wheel_FL, Wheel_FR, Wheel_RL, Wheel_RR
"""

import math
import os
import struct
import zlib

import bmesh
import bpy
from mathutils import Vector

OUT_DIR = "/home/antigravity/project-love-fighter/public/assets/models"
TEX_DIR = "/tmp/blender_car_tex"
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(TEX_DIR, exist_ok=True)


def write_png(path, width, height, rgba_bytes):
    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)
        raw.extend(rgba_bytes[y * stride : (y + 1) * stride])
    png = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(bytes(raw), level=6))
        + chunk(b"IEND", b"")
    )
    with open(path, "wb") as f:
        f.write(png)


def make_mustang_paint_texture(path, size=1024):
    """Deep metallic obsidian black with twin crisp amber-gold racing stripes along V centerline."""
    buf = bytearray(size * size * 4)
    for y in range(size):
        v = y / (size - 1)
        dv = abs(v - 0.5)
        in_main = 0.015 <= dv <= 0.085
        in_pin = 0.094 <= dv <= 0.104
        for x in range(size):
            u = x / (size - 1)
            h = ((x * 374761393 + y * 668265263) ^ ((x * y) << 3)) & 0xFF
            flake = (h / 255.0 - 0.5) * 9.0
            sheen = math.sin(u * math.pi) * 10.0
            if in_main or in_pin:
                r = 248 + flake * 0.5 + sheen * 0.3
                g = 166 + flake * 0.4 + sheen * 0.2
                b = 20 + flake * 0.2
            else:
                r = 20 + flake + sheen * 0.6
                g = 24 + flake + sheen * 0.7
                b = 33 + flake + sheen * 0.9
            i = (y * size + x) * 4
            buf[i] = max(0, min(255, int(r)))
            buf[i + 1] = max(0, min(255, int(g)))
            buf[i + 2] = max(0, min(255, int(b)))
            buf[i + 3] = 255
    write_png(path, size, size, buf)
    return path


def make_eos_paint_texture(path, size=1024):
    buf = bytearray(size * size * 4)
    for y in range(size):
        v = y / (size - 1)
        p_v = math.sin(v * math.pi) * 14.0
        for x in range(size):
            u = x / (size - 1)
            h = ((x * 2246822519 + y * 3266489917) >> 13) & 0xFF
            flake = (h / 255.0 - 0.5) * 10.0
            pearl = p_v + math.sin(u * math.pi) * 9.0
            r = 82 + flake + pearl * 0.7
            g = 120 + flake + pearl * 0.9
            b = 158 + flake + pearl * 1.15
            i = (y * size + x) * 4
            buf[i] = max(0, min(255, int(r)))
            buf[i + 1] = max(0, min(255, int(g)))
            buf[i + 2] = max(0, min(255, int(b)))
            buf[i + 3] = 255
    write_png(path, size, size, buf)
    return path


def make_leather_texture(path, size=512):
    buf = bytearray(size * size * 4)
    for y in range(size):
        rib = math.sin((y / size) * math.pi * 16.0) * 6.0
        for x in range(size):
            h = ((x * 1597334677 + y * 3812015801) >> 16) & 0xFF
            grain = (h / 255.0 - 0.5) * 12.0
            r = 200 + grain + rib
            g = 154 + grain * 0.8 + rib * 0.75
            b = 104 + grain * 0.6 + rib * 0.55
            i = (y * size + x) * 4
            buf[i] = max(0, min(255, int(r)))
            buf[i + 1] = max(0, min(255, int(g)))
            buf[i + 2] = max(0, min(255, int(b)))
            buf[i + 3] = 255
    write_png(path, size, size, buf)
    return path


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = "METRIC"


def make_mat(name, color=(0.5, 0.5, 0.5, 1.0), metallic=0.0, roughness=0.4, emission=None, emission_strength=0.0, tex_path=None):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    mat.diffuse_color = color  # visible in Workbench too!
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = color
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission is not None and emission_strength > 0:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = emission
            bsdf.inputs["Emission Strength"].default_value = emission_strength
        elif "Emission" in bsdf.inputs:
            bsdf.inputs["Emission"].default_value = emission
    if tex_path:
        img = bpy.data.images.load(tex_path, check_existing=True)
        img.pack()
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = img
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


def set_smooth(obj):
    if obj.type != "MESH" or not obj.data.polygons:
        return
    obj.data.polygons.foreach_set("use_smooth", [True] * len(obj.data.polygons))
    obj.data.update()


def add_planar_top_uv(obj, x_min, x_max, y_min, y_max):
    me = obj.data
    uv_layer = me.uv_layers.new(name="UVMap") if not me.uv_layers else me.uv_layers.active
    dx = max(0.001, x_max - x_min)
    dy = max(0.001, y_max - y_min)
    for poly in me.polygons:
        for li in poly.loop_indices:
            vi = me.loops[li].vertex_index
            co = me.vertices[vi].co
            uv_layer.data[li].uv = ((co.x - x_min) / dx, (co.y - y_min) / dy)


def add_subsurf(obj, levels=2):
    mod = obj.modifiers.new(name="Subsurf", type="SUBSURF")
    mod.levels = levels
    mod.render_levels = levels
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)


def add_box(name, size_xyz, loc_xyz, mat, bevel=0.015, rot_xyz=(0, 0, 0), subsurf=0, parent=None):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size_xyz, verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=2, affect="EDGES", clamp_overlap=True)
    bm.to_mesh(mesh)
    bm.free()
    obj.location = loc_xyz
    obj.rotation_euler = rot_xyz
    obj.data.materials.append(mat)
    if subsurf > 0:
        add_subsurf(obj, subsurf)
    set_smooth(obj)
    if parent:
        obj.parent = parent
    return obj


def add_cyl(name, radius, depth, loc_xyz, mat, segs=24, rot_xyz=(0, 0, 0), bevel=0.0, parent=None):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=radius, radius2=radius, depth=depth)
    if bevel > 0:
        cap_edges = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-4 and abs(e.verts[0].co.z) > depth * 0.4]
        if cap_edges:
            bmesh.ops.bevel(bm, geom=cap_edges, offset=bevel, segments=2, affect="EDGES", clamp_overlap=True)
    bm.to_mesh(mesh)
    bm.free()
    obj.location = loc_xyz
    obj.rotation_euler = rot_xyz
    obj.data.materials.append(mat)
    set_smooth(obj)
    if parent:
        obj.parent = parent
    return obj


def add_quad_sheet(name, p_bl, p_br, p_tr, p_tl, thickness, mat, parent=None):
    """Builds a flush solid quad panel directly from 4 exact corner points (zero Euler-angle guesswork!)."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    pts = [Vector(p_bl), Vector(p_br), Vector(p_tr), Vector(p_tl)]
    n = (pts[1] - pts[0]).cross(pts[3] - pts[0]).normalized()
    v_front = [bm.verts.new(p + n * (thickness * 0.5)) for p in pts]
    v_back = [bm.verts.new(p - n * (thickness * 0.5)) for p in pts]
    bm.faces.new(v_front)
    bm.faces.new(list(reversed(v_back)))
    for i in range(4):
        j = (i + 1) % 4
        bm.faces.new((v_front[i], v_back[i], v_back[j], v_front[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    set_smooth(obj)
    if parent:
        obj.parent = parent
    return obj


def add_tube(name, r_outer, r_inner, depth, loc_xyz, mat, segs=32, rot_xyz=(math.pi / 2, 0, 0), parent=None):
    """Builds a genuine hollow cylinder/ring (tire sidewall + open alloy dish!) so spokes inside are 100% visible."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    hy = depth * 0.5
    rings = []
    for i in range(segs):
        a = (i / segs) * math.pi * 2.0
        c, s = math.cos(a), math.sin(a)
        v0 = bm.verts.new((c * r_outer, s * r_outer, -hy))
        v1 = bm.verts.new((c * r_outer, s * r_outer, hy))
        v2 = bm.verts.new((c * r_inner, s * r_inner, hy))
        v3 = bm.verts.new((c * r_inner, s * r_inner, -hy))
        rings.append((v0, v1, v2, v3))
    for i in range(segs):
        a0, a1, a2, a3 = rings[i]
        b0, b1, b2, b3 = rings[(i + 1) % segs]
        bm.faces.new((a0, b0, b1, a1))
        bm.faces.new((a1, b1, b2, a2))
        bm.faces.new((a2, b2, b3, a3))
        bm.faces.new((a3, b3, b0, a0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj.location = loc_xyz
    obj.rotation_euler = rot_xyz
    obj.data.materials.append(mat)
    set_smooth(obj)
    if parent:
        obj.parent = parent
    return obj


def create_lofted_shell(name, stations, mat, tex_uv_bounds=None, subsurf_levels=2, parent=None):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    rings = [[bm.verts.new((x, y, z)) for (y, z) in prof] for x, prof in stations]
    n_pts = len(rings[0])
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for j in range(n_pts):
            jn = (j + 1) % n_pts
            bm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    if subsurf_levels > 0:
        add_subsurf(obj, subsurf_levels)
    set_smooth(obj)
    if tex_uv_bounds:
        add_planar_top_uv(obj, *tex_uv_bounds)
    if parent:
        obj.parent = parent
    return obj


def build_symmetric_profile(half_pts):
    ring = list(half_pts)
    for y, z in reversed(half_pts[1:-1]):
        ring.append((-y, z))
    return ring


def create_wheel(name, center_xyz, radius, width, tire_mat, rim_mat, cap_mat, caliper_mat=None, is_left=True, parent=None):
    """True hollow-barrel deep-dish wheel with visible 10-spoke silver alloy rim, rotor, caliper & center cap."""
    pivot = bpy.data.objects.new(name, None)
    pivot.empty_display_type = "PLAIN_AXES"
    pivot.location = center_xyz
    bpy.context.collection.objects.link(pivot)
    if parent:
        pivot.parent = parent

    out_sign = 1.0 if is_left else -1.0
    rim_r = radius * 0.72

    # 1. Hollow rubber tire (OPEN center so alloy spokes & brake rotor are clearly visible!)
    add_tube(f"{name}_Tire", r_outer=radius, r_inner=rim_r * 0.99, depth=width, loc_xyz=(0, 0, 0), mat=tire_mat, segs=32, parent=pivot)
    # 2. Hollow bright silver outer rim lip ring
    add_tube(f"{name}_RimLip", r_outer=rim_r * 1.02, r_inner=rim_r * 0.87, depth=width * 0.88, loc_xyz=(0, 0, 0), mat=rim_mat, segs=32, parent=pivot)

    # 3. Recessed dark inner wheel drum backing (far inside, never blocks spokes)
    dark_drum = make_mat(f"{name}_Drum", (0.04, 0.045, 0.055, 1.0), metallic=0.6, roughness=0.5)
    add_cyl(f"{name}_BackDrum", rim_r * 0.86, width * 0.25, (0, -out_sign * (width * 0.22), 0), dark_drum, segs=24, rot_xyz=(math.pi / 2, 0, 0), parent=pivot)

    # 4. Brushed steel brake rotor disc (visible right behind spokes!)
    rotor_mat = make_mat(f"{name}_Rotor", (0.55, 0.57, 0.61, 1.0), metallic=0.92, roughness=0.32)
    add_cyl(f"{name}_Rotor", rim_r * 0.64, 0.032, (0, out_sign * (width * 0.08), 0), rotor_mat, segs=24, rot_xyz=(math.pi / 2, 0, 0), parent=pivot)

    # 5. Optional red sporty brake caliper
    if caliper_mat:
        add_box(f"{name}_Caliper", (0.14, 0.065, 0.21), (-rim_r * 0.42, out_sign * (width * 0.14), 0.06), caliper_mat, bevel=0.015, parent=pivot)

    # 6. 10 crisp proud silver alloy spokes near the outer wheel face!
    face_y = out_sign * (width * 0.34)
    for k in range(10):
        ang = (k / 10.0) * math.pi * 2.0
        sx = math.cos(ang) * rim_r * 0.46
        sz = math.sin(ang) * rim_r * 0.46
        add_box(f"{name}_Spoke_{k}", (rim_r * 0.84, 0.034, 0.038), (sx, face_y, sz), rim_mat, bevel=0.005, rot_xyz=(0, -ang, 0), parent=pivot)

    # 7. Bright hub barrel & colored center cap
    add_cyl(f"{name}_Hub", radius * 0.22, 0.055, (0, face_y, 0), rim_mat, segs=16, rot_xyz=(math.pi / 2, 0, 0), bevel=0.006, parent=pivot)
    add_cyl(f"{name}_CenterCap", radius * 0.13, 0.072, (0, face_y + out_sign * 0.01, 0), cap_mat, segs=16, rot_xyz=(math.pi / 2, 0, 0), bevel=0.005, parent=pivot)
    return pivot


def verify_and_export(root_name, out_path):
    bpy.context.view_layer.update()
    mins = Vector((1e9, 1e9, 1e9))
    maxs = Vector((-1e9, -1e9, -1e9))
    for obj in bpy.data.objects:
        if obj.type == "MESH":
            for corner in obj.bound_box:
                wc = obj.matrix_world @ Vector(corner)
                mins.x = min(mins.x, wc.x); mins.y = min(mins.y, wc.y); mins.z = min(mins.z, wc.z)
                maxs.x = max(maxs.x, wc.x); maxs.y = max(maxs.y, wc.y); maxs.z = max(maxs.z, wc.z)
    if abs(mins.z) > 1e-4:
        root = bpy.data.objects.get(root_name)
        if root:
            root.location.z -= mins.z
            bpy.context.view_layer.update()
            maxs.z -= mins.z
            mins.z = 0.0

    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
        export_texcoords=True,
        export_normals=True,
    )
    size = os.path.getsize(out_path)
    print(f"[OK] Exported {os.path.basename(out_path)}: {size/1024:.1f} KB | L={maxs.x-mins.x:.2f}m W={maxs.y-mins.y:.2f}m H={maxs.z-mins.z:.2f}m zMin={mins.z:.3f}")


# ---------------------------------------------------------------------------
# 1. FORD MUSTANG GT (Sleek S550 Fastback — Flush Windows, Grille & Deep Alloys)
# ---------------------------------------------------------------------------
def build_mustang_gt():
    reset_scene()
    paint_tex = make_mustang_paint_texture(os.path.join(TEX_DIR, "mustang_paint.png"), 1024)
    root = bpy.data.objects.new("MustangGT_Root", None)
    bpy.context.collection.objects.link(root)

    paint = make_mat("Mustang_Paint", (0.06, 0.075, 0.105, 1.0), metallic=0.65, roughness=0.22, tex_path=paint_tex)
    black_trim = make_mat("Mustang_Trim", (0.04, 0.048, 0.065, 1.0), metallic=0.25, roughness=0.55)
    amber = make_mat("Mustang_Amber", (0.96, 0.62, 0.05, 1.0), metallic=0.4, roughness=0.25)
    chrome = make_mat("Mustang_Chrome", (0.86, 0.88, 0.92, 1.0), metallic=0.95, roughness=0.14)
    glass = make_mat("Mustang_Glass", (0.08, 0.14, 0.22, 1.0), metallic=0.88, roughness=0.05)
    tire_mat = make_mat("Mustang_Tire", (0.055, 0.058, 0.066, 1.0), metallic=0.0, roughness=0.85)
    rim_mat = make_mat("Mustang_Rim", (0.78, 0.80, 0.84, 1.0), metallic=0.92, roughness=0.20)
    red_cap = make_mat("Mustang_RedCap", (0.88, 0.11, 0.11, 1.0), metallic=0.35, roughness=0.28)
    head_led = make_mat("Mustang_HeadLED", (1.0, 0.97, 0.86, 1.0), metallic=0.1, roughness=0.15, emission=(1.0, 0.94, 0.75, 1.0), emission_strength=2.6)
    tail_led = make_mat("Mustang_TailLED", (0.95, 0.10, 0.10, 1.0), metallic=0.1, roughness=0.18, emission=(0.95, 0.08, 0.08, 1.0), emission_strength=2.4)

    # Smooth sculpted lower body shell
    stations_lower = [
        (-1.95, build_symmetric_profile([(0.0, 0.27), (0.62, 0.29), (0.80, 0.42), (0.78, 0.72), (0.62, 0.86), (0.0, 0.88)])),
        (-1.70, build_symmetric_profile([(0.0, 0.22), (0.76, 0.25), (0.89, 0.44), (0.87, 0.82), (0.69, 0.94), (0.0, 0.95)])),
        (-1.22, build_symmetric_profile([(0.0, 0.21), (0.80, 0.23), (0.93, 0.50), (0.91, 0.86), (0.72, 0.96), (0.0, 0.97)])),
        (-0.62, build_symmetric_profile([(0.0, 0.21), (0.78, 0.23), (0.89, 0.48), (0.88, 0.83), (0.71, 0.92), (0.0, 0.92)])),
        (0.05,  build_symmetric_profile([(0.0, 0.21), (0.78, 0.23), (0.89, 0.48), (0.88, 0.81), (0.71, 0.89), (0.0, 0.89)])),
        (0.72,  build_symmetric_profile([(0.0, 0.21), (0.79, 0.23), (0.90, 0.48), (0.89, 0.78), (0.72, 0.86), (0.0, 0.87)])),
        (1.26,  build_symmetric_profile([(0.0, 0.21), (0.79, 0.24), (0.91, 0.46), (0.87, 0.73), (0.69, 0.80), (0.0, 0.82)])),
        (1.70,  build_symmetric_profile([(0.0, 0.21), (0.70, 0.23), (0.83, 0.40), (0.79, 0.63), (0.62, 0.70), (0.0, 0.72)])),
        (1.94,  build_symmetric_profile([(0.0, 0.22), (0.56, 0.24), (0.71, 0.36), (0.66, 0.56), (0.50, 0.63), (0.0, 0.64)])),
    ]
    create_lofted_shell("Mustang_BodyLower", stations_lower, paint, (-1.95, 1.95, -0.93, 0.93), subsurf_levels=2, parent=root)

    # Smooth fastback greenhouse cabin (stops cleanly behind the windshield glass header!)
    stations_cabin = [
        (-1.42, build_symmetric_profile([(0.0, 0.91), (0.58, 0.91), (0.55, 0.97), (0.0, 0.98)])),
        (-0.98, build_symmetric_profile([(0.0, 0.90), (0.66, 0.90), (0.57, 1.15), (0.0, 1.17)])),
        (-0.42, build_symmetric_profile([(0.0, 0.87), (0.69, 0.87), (0.56, 1.29), (0.0, 1.32)])),
        (0.14,  build_symmetric_profile([(0.0, 0.85), (0.68, 0.85), (0.55, 1.29), (0.0, 1.32)])),
        (0.32,  build_symmetric_profile([(0.0, 0.85), (0.66, 0.85), (0.55, 1.16), (0.0, 1.18)])),
    ]
    create_lofted_shell("Mustang_CabinRoof", stations_cabin, paint, (-1.95, 1.95, -0.93, 0.93), subsurf_levels=2, parent=root)

    # FLUSH Windshield, fastback rear glass, and side windows built directly from corner coords (zero paint poke-through!)
    add_quad_sheet("Mustang_Windshield", (0.86, -0.59, 0.87), (0.86, 0.59, 0.87), (0.20, 0.53, 1.29), (0.20, -0.53, 1.29), 0.036, glass, parent=root)
    add_quad_sheet("Mustang_RearGlass", (-0.46, -0.53, 1.29), (-0.46, 0.53, 1.29), (-1.34, 0.56, 0.95), (-1.34, -0.56, 0.95), 0.034, glass, parent=root)
    for side in (-1, 1):
        # Flush sleek fastback side window panel
        add_quad_sheet(
            f"Mustang_SideGlass_{side}",
            (-1.02, side * 0.67, 0.93),
            (0.62, side * 0.68, 0.88),
            (0.16, side * 0.57, 1.25),
            (-0.56, side * 0.57, 1.24),
            0.038,
            glass,
            parent=root,
        )
        # Side mirrors WITH stalks attaching cleanly to door
        add_box(f"Mustang_MirrorStalk_{side}", (0.08, 0.14, 0.05), (0.56, side * 0.86, 0.83), black_trim, bevel=0.008, parent=root)
        add_box(f"Mustang_Mirror_{side}", (0.17, 0.14, 0.10), (0.55, side * 0.95, 0.86), paint, bevel=0.024, subsurf=1, parent=root)
        # Side rocker skirts + amber racing accent stripe
        add_box(f"Mustang_Skirt_{side}", (1.72, 0.10, 0.085), (0.0, side * 0.87, 0.25), black_trim, bevel=0.018, parent=root)
        add_box(f"Mustang_SideStripe_{side}", (1.66, 0.02, 0.048), (0.0, side * 0.905, 0.36), amber, bevel=0.004, parent=root)

    # Flush hood vents tucked cleanly into hood slope
    for side in (-1, 1):
        add_box(f"Mustang_HoodVent_{side}", (0.30, 0.13, 0.024), (1.28, side * 0.31, 0.805), black_trim, bevel=0.006, rot_xyz=(0, -0.13, 0), parent=root)

    # Flush front splitter, aggressive recessed grilles & sharp tri-bar LED headlights
    add_box("Mustang_Splitter", (0.26, 1.38, 0.048), (1.82, 0.0, 0.22), black_trim, bevel=0.014, parent=root)
    add_box("Mustang_UpperGrille", (0.11, 0.80, 0.17), (1.88, 0.0, 0.54), black_trim, bevel=0.012, parent=root)
    add_box("Mustang_LowerGrille", (0.11, 0.94, 0.13), (1.87, 0.0, 0.33), black_trim, bevel=0.012, parent=root)
    for side in (-1, 1):
        add_box(f"Mustang_HLHouse_{side}", (0.16, 0.27, 0.11), (1.84, side * 0.56, 0.58), black_trim, bevel=0.012, rot_xyz=(0, 0, side * -0.22), parent=root)
        for bar in (-0.065, 0.0, 0.065):
            add_box(f"Mustang_HLBar_{side}_{bar:.3f}", (0.05, 0.028, 0.072), (1.91, side * (0.56 + bar), 0.58), head_led, bevel=0.004, parent=root)

    # Rear black deck panel, tri-bar LED taillights, sleek lip spoiler, diffuser & quad chrome exhausts
    add_box("Mustang_RearPanel", (0.09, 1.32, 0.18), (-1.90, 0.0, 0.71), black_trim, bevel=0.012, parent=root)
    for side in (-1, 1):
        for k, dy in enumerate((-0.08, 0.0, 0.08)):
            add_box(f"Mustang_TL_{side}_{k}", (0.045, 0.036, 0.13), (-1.94, side * (0.52 + dy), 0.71), tail_led, bevel=0.005, parent=root)
    add_box("Mustang_Spoiler", (0.20, 1.36, 0.055), (-1.80, 0.0, 0.93), black_trim, bevel=0.016, rot_xyz=(0, 0.18, 0), subsurf=1, parent=root)
    add_box("Mustang_Diffuser", (0.14, 1.24, 0.14), (-1.87, 0.0, 0.30), black_trim, bevel=0.018, parent=root)
    for side in (-1, 1):
        for off in (0.38, 0.51):
            add_cyl(f"Mustang_Exhaust_{side}_{off:.2f}", 0.044, 0.16, (-1.93, side * off, 0.29), chrome, segs=16, rot_xyz=(0, math.pi / 2, 0), bevel=0.005, parent=root)

    # 4 separate deep-dish hollow 10-spoke wheels with red calipers
    for w_name, wx, wy, is_l in [
        ("Wheel_FL", 1.22, 0.84, True),
        ("Wheel_FR", 1.22, -0.84, False),
        ("Wheel_RL", -1.22, 0.85, True),
        ("Wheel_RR", -1.22, -0.85, False),
    ]:
        create_wheel(w_name, (wx, wy, 0.34), 0.34, 0.25, tire_mat, rim_mat, red_cap, caliper_mat=red_cap, is_left=is_l, parent=root)

    verify_and_export("MustangGT_Root", os.path.join(OUT_DIR, "ford_mustang.glb"))


# ---------------------------------------------------------------------------
# 2. VW EOS CABRIO (Seamless Beltline, Open Tan Leather Cabin, Chrome A-Pillars)
# ---------------------------------------------------------------------------
def build_vw_eos():
    reset_scene()
    paint_tex = make_eos_paint_texture(os.path.join(TEX_DIR, "eos_paint.png"), 1024)
    leather_tex = make_leather_texture(os.path.join(TEX_DIR, "eos_leather.png"), 512)
    root = bpy.data.objects.new("VWEos_Root", None)
    bpy.context.collection.objects.link(root)

    paint = make_mat("Eos_Paint", (0.32, 0.48, 0.64, 1.0), metallic=0.60, roughness=0.22, tex_path=paint_tex)
    tan_leather = make_mat("Eos_Leather", (0.76, 0.56, 0.36, 1.0), metallic=0.0, roughness=0.62)
    dark_trim = make_mat("Eos_DarkTrim", (0.09, 0.11, 0.14, 1.0), metallic=0.15, roughness=0.60)
    chrome = make_mat("Eos_Chrome", (0.89, 0.91, 0.95, 1.0), metallic=0.95, roughness=0.12)
    glass = make_mat("Eos_Glass", (0.58, 0.78, 0.92, 1.0), metallic=0.25, roughness=0.06)
    pink_knob = make_mat("Eos_PinkKnob", (0.93, 0.28, 0.60, 1.0), metallic=0.15, roughness=0.25)
    tire_mat = make_mat("Eos_Tire", (0.06, 0.065, 0.072, 1.0), metallic=0.0, roughness=0.84)
    rim_mat = make_mat("Eos_Rim", (0.83, 0.85, 0.89, 1.0), metallic=0.92, roughness=0.19)
    head_led = make_mat("Eos_Headlight", (1.0, 0.97, 0.88, 1.0), metallic=0.1, roughness=0.15, emission=(1.0, 0.95, 0.80, 1.0), emission_strength=2.2)
    tail_red = make_mat("Eos_Taillight", (0.90, 0.11, 0.13, 1.0), metallic=0.15, roughness=0.16, emission=(0.90, 0.10, 0.10, 1.0), emission_strength=2.0)

    # Full continuous outer hull (same ring topology front to back!) + dark interior floor well above center
    stations_full = [
        (-1.86, build_symmetric_profile([(0.0, 0.26), (0.58, 0.28), (0.76, 0.42), (0.74, 0.72), (0.58, 0.83), (0.0, 0.84)])),
        (-1.55, build_symmetric_profile([(0.0, 0.22), (0.72, 0.24), (0.86, 0.46), (0.84, 0.78), (0.68, 0.86), (0.0, 0.87)])),
        (-1.02, build_symmetric_profile([(0.0, 0.21), (0.76, 0.23), (0.88, 0.48), (0.86, 0.81), (0.70, 0.86), (0.0, 0.86)])),
        (-0.82, build_symmetric_profile([(0.0, 0.21), (0.76, 0.23), (0.88, 0.48), (0.86, 0.80), (0.74, 0.80), (0.0, 0.36)])),
        (-0.10, build_symmetric_profile([(0.0, 0.21), (0.76, 0.23), (0.88, 0.48), (0.86, 0.79), (0.74, 0.79), (0.0, 0.36)])),
        (0.56,  build_symmetric_profile([(0.0, 0.21), (0.76, 0.23), (0.88, 0.48), (0.85, 0.78), (0.72, 0.81), (0.0, 0.81)])),
        (1.18,  build_symmetric_profile([(0.0, 0.21), (0.76, 0.23), (0.87, 0.46), (0.83, 0.72), (0.68, 0.78), (0.0, 0.79)])),
        (1.64,  build_symmetric_profile([(0.0, 0.21), (0.67, 0.23), (0.80, 0.40), (0.75, 0.62), (0.59, 0.68), (0.0, 0.69)])),
        (1.86,  build_symmetric_profile([(0.0, 0.23), (0.54, 0.25), (0.68, 0.36), (0.63, 0.54), (0.48, 0.60), (0.0, 0.61)])),
    ]
    create_lofted_shell("Eos_BodyShell", stations_full, paint, (-1.86, 1.86, -0.89, 0.89), subsurf_levels=2, parent=root)

    # Dark interior carpet floor covering bottom of cabin tub
    add_box("Eos_CabinFloor", (1.42, 1.32, 0.08), (-0.18, 0.0, 0.42), dark_trim, bevel=0.015, parent=root)

    # Chrome beltline trim hugging the side doors cleanly + mirror stalks
    for side in (-1, 1):
        add_box(f"Eos_BeltChrome_{side}", (1.38, 0.028, 0.028), (-0.22, side * 0.84, 0.81), chrome, bevel=0.006, parent=root)
        add_box(f"Eos_MirrorStalk_{side}", (0.08, 0.14, 0.05), (0.51, side * 0.84, 0.79), dark_trim, bevel=0.008, parent=root)
        add_box(f"Eos_Mirror_{side}", (0.16, 0.14, 0.095), (0.49, side * 0.93, 0.82), paint, bevel=0.025, subsurf=1, parent=root)

    # Flush raked windshield glass + crisp chrome A-pillar frame using exact corner coordinates!
    add_quad_sheet("Eos_WindshieldGlass", (0.70, -0.64, 0.80), (0.70, 0.64, 0.80), (0.18, 0.58, 1.24), (0.18, -0.58, 1.24), 0.028, glass, parent=root)
    add_quad_sheet("Eos_WindshieldTop", (0.20, -0.60, 1.22), (0.20, 0.60, 1.22), (0.15, 0.59, 1.265), (0.15, -0.59, 1.265), 0.045, chrome, parent=root)
    for side in (-1, 1):
        add_quad_sheet(
            f"Eos_APillar_{side}",
            (0.71, side * 0.64, 0.79),
            (0.67, side * 0.69, 0.79),
            (0.16, side * 0.62, 1.25),
            (0.19, side * 0.57, 1.25),
            0.052,
            chrome,
            parent=root,
        )

    # Open-top tan leather cabin interior (4 sculpted seats, headrests, dash, steering wheel, pink gear knob!)
    for sx, is_front in [(0.02, True), (-0.60, False)]:
        for side in (-1, 1):
            sy = side * 0.33
            add_box(f"Eos_SeatBase_{sx:.2f}_{side}", (0.42 if is_front else 0.36, 0.38, 0.12), (sx, sy, 0.49), tan_leather, bevel=0.032, subsurf=1, parent=root)
            add_box(f"Eos_SeatBack_{sx:.2f}_{side}", (0.13, 0.37, 0.42 if is_front else 0.36), (sx - 0.16, sy, 0.73), tan_leather, bevel=0.032, rot_xyz=(0, -0.22, 0), subsurf=1, parent=root)
            add_box(f"Eos_Headrest_{sx:.2f}_{side}", (0.10, 0.20, 0.14), (sx - 0.22, sy, 0.99 if is_front else 0.94), tan_leather, bevel=0.026, subsurf=1, parent=root)

    add_box("Eos_Dash", (0.36, 1.28, 0.28), (0.50, 0.0, 0.71), dark_trim, bevel=0.035, subsurf=1, parent=root)
    add_box("Eos_Console", (0.90, 0.20, 0.20), (0.02, 0.0, 0.52), dark_trim, bevel=0.02, parent=root)
    add_cyl("Eos_GearStick", 0.013, 0.13, (0.28, 0.0, 0.67), chrome, segs=10, parent=root)
    add_cyl("Eos_PinkGearKnob", 0.034, 0.044, (0.28, 0.0, 0.74), pink_knob, segs=14, bevel=0.008, parent=root)
    add_cyl("Eos_SteeringWheel", 0.15, 0.028, (0.30, 0.33, 0.85), dark_trim, segs=18, rot_xyz=(0, 1.15, 0), parent=root)

    # Subtle chrome roll-hoops behind rear headrests
    for side in (-1, 1):
        add_cyl(f"Eos_RollHoop_{side}", 0.024, 0.20, (-0.86, side * 0.33, 0.93), chrome, segs=10, parent=root)

    # Flush VW chrome grille, emblem & rounded headlights/taillights
    add_box("Eos_Grille", (0.08, 0.72, 0.14), (1.82, 0.0, 0.49), dark_trim, bevel=0.012, parent=root)
    add_box("Eos_GrilleChrome1", (0.09, 0.76, 0.022), (1.825, 0.0, 0.55), chrome, bevel=0.005, parent=root)
    add_box("Eos_GrilleChrome2", (0.09, 0.72, 0.020), (1.825, 0.0, 0.48), chrome, bevel=0.005, parent=root)
    add_cyl("Eos_FrontBadge", 0.06, 0.028, (1.86, 0.0, 0.515), chrome, segs=16, rot_xyz=(0, math.pi / 2, 0), bevel=0.004, parent=root)

    for side in (-1, 1):
        add_box(f"Eos_HL_{side}", (0.16, 0.29, 0.13), (1.79, side * 0.53, 0.54), head_led, bevel=0.036, rot_xyz=(0, 0, side * -0.22), subsurf=1, parent=root)
        add_box(f"Eos_TL_{side}", (0.10, 0.30, 0.13), (-1.81, side * 0.51, 0.66), tail_red, bevel=0.030, subsurf=1, parent=root)
        add_cyl(f"Eos_TLRing_{side}", 0.044, 0.03, (-1.855, side * 0.47, 0.66), chrome, segs=14, rot_xyz=(0, math.pi / 2, 0), parent=root)

    add_cyl("Eos_RearBadge", 0.056, 0.026, (-1.86, 0.0, 0.70), chrome, segs=16, rot_xyz=(0, math.pi / 2, 0), parent=root)
    add_cyl("Eos_Exhaust_L", 0.040, 0.14, (-1.84, 0.40, 0.27), chrome, segs=14, rot_xyz=(0, math.pi / 2, 0), parent=root)

    for w_name, wx, wy, is_l in [
        ("Wheel_FL", 1.16, 0.80, True),
        ("Wheel_FR", 1.16, -0.80, False),
        ("Wheel_RL", -1.16, 0.80, True),
        ("Wheel_RR", -1.16, -0.80, False),
    ]:
        create_wheel(w_name, (wx, wy, 0.32), 0.32, 0.22, tire_mat, rim_mat, chrome, caliper_mat=None, is_left=is_l, parent=root)

    verify_and_export("VWEos_Root", os.path.join(OUT_DIR, "vw_eos.glb"))


if __name__ == "__main__":
    build_mustang_gt()
    build_vw_eos()
    print("ALL BLENDER CARS V2 EXPORTED SUCCESSFULLY.")
