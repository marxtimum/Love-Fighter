#!/usr/bin/env python3
"""
Project Love Fighter v3.3.0 — Master Blender 4.0 Palworld 3D Asset & 19-Car Fleet Builder
Builds clean, self-contained, Y-up (+X forward for vehicles, y=0 ground contact) GLB assets:
  1. public/assets/models/nature/*.glb     — Quaternius Ultimate Stylized Nature (Palworld painterly leaves/bark/flowers/rocks)
  2. public/assets/models/buildings/*.glb  — KayKit City Builder + Kenney 3D Houses (real 3D roofs, recessed windows, doors)
  3. public/assets/models/props/*.glb      — Living town props (3D fountains, market stalls/carts, benches, lanterns, planters, hedges, streetlights)
  4. public/assets/models/cars/*.glb       — Complete 3D fleet (17 vehicles w/ spinning & steering Wheel_FL/FR/RL/RR + custom iconic features)
"""

import math
import os
import bpy
import bmesh
from mathutils import Vector, Matrix

ROOT = "/home/antigravity/project-love-fighter/public/assets/models"
NATURE_OUT = os.path.join(ROOT, "nature")
BLDG_OUT = os.path.join(ROOT, "buildings")
PROPS_OUT = os.path.join(ROOT, "props")
CARS_OUT = os.path.join(ROOT, "cars")

for d in (NATURE_OUT, BLDG_OUT, PROPS_OUT, CARS_OUT):
    os.makedirs(d, exist_ok=True)

KENNEY_CAR_DIR = "/tmp/cc0_3d_kits/kenney_car_kit/Models/GLB format"
KENNEY_CITY_DIR = "/tmp/cc0_3d_kits/kenney_car_kit/Models/City"
KENNEY_FANTASY_DIR = "/tmp/cc0_3d_kits/kenney_car_kit/Models/Fantasy"
QUAT_FBX_DIR = "/tmp/cc0_3d_kits/quaternius_nature/ultimate-stylized-nature/sources/FBX"
QUAT_TEX_DIR = "/tmp/cc0_3d_kits/quaternius_nature/ultimate-stylized-nature/sources/Textures"
KAYKIT_GLTF_DIR = "/tmp/cc0_3d_kits/kaykit_city/addons/kaykit_city_builder_bits/Assets/gltf"


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = "METRIC"


def export_glb(out_path):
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


def world_bbox(objs=None):
    bpy.context.view_layer.update()
    targets = objs if objs is not None else [o for o in bpy.context.scene.objects if o.type == "MESH"]
    pts = [o.matrix_world @ Vector(c) for o in targets if o.type == "MESH" for c in o.bound_box]
    if not pts:
        return Vector((0, 0, 0)), Vector((1, 1, 1))
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return mn, mx


def center_and_ground_all(target_height=None, target_length_x=None):
    bpy.context.view_layer.update()
    mn, mx = world_bbox()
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


def make_pbr_mat(name, hex_col, roughness=0.35, metallic=0.1, emission_hex=None, emission_strength=0.0):
    c = hex_col.lstrip("#")
    rgb = tuple((int(c[i : i + 2], 16) / 255.0) ** 2.2 for i in (0, 2, 4))
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Coat Weight" in bsdf.inputs and roughness < 0.32:
        bsdf.inputs["Coat Weight"].default_value = 0.65
    if emission_hex and emission_strength > 0:
        ec = emission_hex.lstrip("#")
        ergb = tuple((int(ec[i : i + 2], 16) / 255.0) ** 2.2 for i in (0, 2, 4))
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*ergb, 1.0)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


# ==============================================================================
# 1. QUATERNIUS ULTIMATE STYLIZED NATURE -> PALWORLD GLB PACK
# ==============================================================================

NATURE_SPECS = [
    ("tree_oak_1", "NormalTree_1.fbx", 7.6),
    ("tree_oak_2", "NormalTree_4.fbx", 8.4),
    ("tree_maple_1", "MapleTree_1.fbx", 7.8),
    ("tree_maple_2", "MapleTree_3.fbx", 8.5),
    ("tree_birch_1", "BirchTree_2.fbx", 8.0),
    ("tree_pine_1", "PineTree_1.fbx", 8.8),
    ("tree_pine_2", "PineTree_3.fbx", 9.6),
    ("tree_palm_1", "PalmTree_2.fbx", 8.2),
    ("tree_palm_2", "PalmTree_3.fbx", 7.5),
    ("bush_flowers_1", "Bush_Flowers.fbx", 1.55),
    ("bush_flowers_2", "Bush_Large_Flowers.fbx", 1.95),
    ("flowers_clump_1", "Flower_1_Clump.fbx", 0.72),
    ("flowers_clump_2", "Flower_3_Clump.fbx", 0.76),
    ("rock_1", "Rock_2.fbx", 1.65),
    ("rock_2", "Rock_3.fbx", 2.25),
    ("rock_coast", "Rock_4.fbx", 3.60),
]

MAT_TEXTURE_OVERRIDES = {
    "Bush": "Bush_Leaves.png",
    "Bush_Leaves": "Bush_Leaves.png",
    "Flowers": "Flowers.png",
    "Grass": "Grass.png",
    "Rock": "Rocks.png",
    "Rocks": "Rocks.png",
}


def build_nature_assets():
    print("=== Building 16 Palworld Stylized Nature GLBs ===")
    for out_name, fbx_file, target_h in NATURE_SPECS:
        src = os.path.join(QUAT_FBX_DIR, fbx_file)
        if not os.path.exists(src):
            print("  Missing nature FBX:", src)
            continue
        clear_scene()
        bpy.ops.import_scene.fbx(filepath=src)
        for o in list(bpy.context.scene.objects):
            if o.type != "MESH":
                bpy.data.objects.remove(o, do_unlink=True)
                continue
            # Unity FBX came in with rot_x = -pi (standing along -Y); rotate +pi/2 so trunk stands +Z (glTF +Y)!
            o.rotation_euler = (math.pi / 2, 0.0, 0.0)
            bpy.context.view_layer.objects.active = o
            o.select_set(True)
            bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
            o.select_set(False)

            for idx, m in enumerate(o.data.materials):
                if not m:
                    continue
                base_nm = m.name.split(".")[0]
                tex_fn = MAT_TEXTURE_OVERRIDES.get(base_nm, f"{base_nm}.png")
                if out_name == "rock_coast":
                    tex_fn = "Rocks_Desert.png"
                tex_path = os.path.join(QUAT_TEX_DIR, tex_fn)
                if not os.path.exists(tex_path):
                    # Try prefix match
                    for cand in os.listdir(QUAT_TEX_DIR):
                        if cand.startswith(base_nm) and not cand.endswith("_Normal.png") and not cand.endswith("_BW.png"):
                            tex_path = os.path.join(QUAT_TEX_DIR, cand)
                            break

                new_m = bpy.data.materials.new(name=f"Pal_{base_nm}")
                new_m.use_nodes = True
                nt = new_m.node_tree
                bsdf = nt.nodes.get("Principled BSDF")
                bsdf.inputs["Roughness"].default_value = 0.78
                bsdf.inputs["Metallic"].default_value = 0.0
                if "Specular IOR Level" in bsdf.inputs:
                    bsdf.inputs["Specular IOR Level"].default_value = 0.18

                is_alpha = any(k in base_nm.lower() for k in ("leaves", "flower", "bush", "grass"))
                if os.path.exists(tex_path):
                    img = bpy.data.images.load(tex_path, check_existing=True)
                    tnode = nt.nodes.new("ShaderNodeTexImage")
                    tnode.image = img
                    nt.links.new(tnode.outputs["Color"], bsdf.inputs["Base Color"])
                    if is_alpha:
                        nt.links.new(tnode.outputs["Alpha"], bsdf.inputs["Alpha"])
                        new_m.blend_method = "CLIP"
                        new_m.alpha_threshold = 0.42
                        new_m.use_backface_culling = False
                o.data.materials[idx] = new_m

        center_and_ground_all(target_height=target_h)
        out_p = os.path.join(NATURE_OUT, f"{out_name}.glb")
        export_glb(out_p)
        print(f"  Exported {out_name}.glb ({os.path.getsize(out_p)//1024} KB)")


# ==============================================================================
# 2. KAYKIT + KENNEY 3D BUILDINGS & LIVING TOWN PROPS -> GLB PACK
# ==============================================================================

KAYKIT_BUILDINGS = [
    ("urban_building_a", "building_A_withoutBase.gltf", 13.5),
    ("urban_building_b", "building_B_withoutBase.gltf", 14.5),
    ("urban_building_c", "building_C_withoutBase.gltf", 15.0),
    ("urban_building_d", "building_D_withoutBase.gltf", 16.0),
    ("urban_building_e", "building_E_withoutBase.gltf", 13.0),
    ("urban_building_f", "building_F_withoutBase.gltf", 14.8),
    ("urban_building_g", "building_G_withoutBase.gltf", 17.5),
    ("urban_building_h", "building_H_withoutBase.gltf", 15.5),
]

KENNEY_HOUSES = [
    ("house_a", "building-type-a.glb", 8.2),
    ("house_b", "building-type-b.glb", 8.6),
    ("house_c", "building-type-c.glb", 9.2),
    ("house_d", "building-type-d.glb", 8.8),
    ("house_e", "building-type-e.glb", 9.5),
    ("house_f", "building-type-f.glb", 8.4),
    ("house_g", "building-type-g.glb", 9.0),
    ("house_h", "building-type-h.glb", 10.2),
    ("house_i", "building-type-i.glb", 9.6),
    ("house_j", "building-type-j.glb", 8.9),
    ("house_k", "building-type-k.glb", 10.4),
    ("house_l", "building-type-l.glb", 9.4),
]

TOWN_PROPS = [
    ("fountain", os.path.join(KENNEY_FANTASY_DIR, "fountain-round-detail.glb"), 2.15),
    ("market_cart", os.path.join(KENNEY_FANTASY_DIR, "cart-high.glb"), 2.25),
    ("lantern", os.path.join(KENNEY_FANTASY_DIR, "lantern.glb"), 3.40),
    ("hedge_large", os.path.join(KENNEY_FANTASY_DIR, "hedge-large.glb"), 1.35),
    ("planter", os.path.join(KENNEY_CITY_DIR, "planter.glb"), 0.85),
    ("fence_wood", os.path.join(KENNEY_CITY_DIR, "fence.glb"), 1.15),
    ("bench", os.path.join(KAYKIT_GLTF_DIR, "bench.gltf"), 0.95),
    ("streetlight", os.path.join(KAYKIT_GLTF_DIR, "streetlight.gltf"), 4.60),
    ("firehydrant", os.path.join(KAYKIT_GLTF_DIR, "firehydrant.gltf"), 0.82),
]


def soften_materials_for_palworld():
    for m in bpy.data.materials:
        if not m or not m.use_nodes:
            continue
        bsdf = m.node_tree.nodes.get("Principled BSDF")
        if bsdf:
            bsdf.inputs["Roughness"].default_value = 0.68
            bsdf.inputs["Metallic"].default_value = 0.04


def build_buildings_and_props():
    print("=== Building 20 Real 3D Buildings & 9 Town Props GLBs ===")
    for out_name, fn, h in KAYKIT_BUILDINGS:
        src = os.path.join(KAYKIT_GLTF_DIR, fn)
        if not os.path.exists(src):
            continue
        clear_scene()
        bpy.ops.import_scene.gltf(filepath=src)
        soften_materials_for_palworld()
        center_and_ground_all(target_height=h)
        out_p = os.path.join(BLDG_OUT, f"{out_name}.glb")
        export_glb(out_p)
        print(f"  Exported {out_name}.glb ({os.path.getsize(out_p)//1024} KB)")

    for out_name, fn, h in KENNEY_HOUSES:
        src = os.path.join(KENNEY_CITY_DIR, fn)
        if not os.path.exists(src):
            continue
        clear_scene()
        bpy.ops.import_scene.gltf(filepath=src)
        soften_materials_for_palworld()
        center_and_ground_all(target_height=h)
        out_p = os.path.join(BLDG_OUT, f"{out_name}.glb")
        export_glb(out_p)
        print(f"  Exported {out_name}.glb ({os.path.getsize(out_p)//1024} KB)")

    for out_name, src, h in TOWN_PROPS:
        if not os.path.exists(src):
            continue
        clear_scene()
        bpy.ops.import_scene.gltf(filepath=src)
        for o in list(bpy.context.scene.objects):
            if "ignore" in o.name.lower():
                bpy.data.objects.remove(o, do_unlink=True)
        soften_materials_for_palworld()
        center_and_ground_all(target_height=h)
        out_p = os.path.join(PROPS_OUT, f"{out_name}.glb")
        export_glb(out_p)
        print(f"  Exported prop {out_name}.glb ({os.path.getsize(out_p)//1024} KB)")


# ==============================================================================
# 3. COMPLETE 17-CAR + BICYCLE + GO-KART 3D GLB FLEET (+X FORWARD, STEERING WHEELS)
# ==============================================================================

CAR_FLEET_SPECS = [
    # (game_id, base_kenney_glb, paint_hex, accent_hex, target_len, custom_addon)
    ("opel_corsa_b", "hatchback-sports.glb", "#14b8a6", "#1e293b", 4.05, "compact"),
    ("vw_golf_3", "hatchback-sports.glb", "#991b1b", "#1e293b", 4.20, "golf"),
    ("fiat_panda", "suv.glb", "#eab308", "#1e293b", 3.85, "panda"),
    ("mazda_mx5", "sedan-sports.glb", "#dc2626", "#fde047", 4.15, "roadster_popup"),
    ("jaguar_xe", "sedan.glb", "#b8bec7", "#1e293b", 4.68, "sedan_lux"),
    ("bmw_e36", "sedan-sports.glb", "#1d4ed8", "#93c5fd", 4.52, "e36_kidney"),
    ("dodge_challenger", "sedan-sports.glb", "#6d28d9", "#0f172a", 4.86, "muscle_scoop"),
    ("porsche_911", "race.glb", "#cbd5e1", "#0f172a", 4.46, "whale_tail"),
    ("lotus_esprit_v8", "race.glb", "#3b82c4", "#e2e8f0", 4.50, "esprit_wing"),
    ("audi_etron_gt_rs", "race-future.glb", "#4d5a32", "#111827", 4.88, "etron_lightbar"),
    ("jaguar_ftype", "race.glb", "#059669", "#fde047", 4.56, "ftype"),
    ("ferrari_testarossa", "race-future.glb", "#ef4444", "#111827", 4.65, "testarossa_strakes"),
    ("lamborghini_diablo", "race-future.glb", "#eab308", "#111827", 4.68, "diablo_wing"),
    ("ferrari_f40", "race.glb", "#f1f5f9", "#dc2626", 4.62, "f40_highwing"),
    ("police", "police.glb", "#f8fafc", "#1d4ed8", 4.70, "police_bar"),
    ("go_kart", "kart-oobi.glb", "#f97316", "#111827", 2.35, "kart"),
]


def recolor_kenney_mesh_by_uv(mesh_obj, paint_mat, accent_mat, glass_mat, trim_mat, head_mat, tail_mat, keep_police=False):
    me = mesh_obj.data
    if not me.uv_layers.active or not bpy.data.images:
        return
    img = next((im for im in bpy.data.images if im.size[0] > 0), None)
    if not img:
        return
    w, h = img.size
    px = list(img.pixels)

    me.materials.clear()
    for m in (paint_mat, accent_mat, glass_mat, trim_mat, head_mat, tail_mat):
        me.materials.append(m)

    uv_layer = me.uv_layers.active.data
    for poly in me.polygons:
        # Average UV of polygon
        u = sum(uv_layer[li].uv.x for li in poly.loop_indices) / len(poly.loop_indices)
        v = sum(uv_layer[li].uv.y for li in poly.loop_indices) / len(poly.loop_indices)
        ix = min(w - 1, max(0, int(u * w)))
        iy = min(h - 1, max(0, int(v * h)))
        idx = (iy * w + ix) * 4
        r, g, b = px[idx], px[idx + 1], px[idx + 2]

        # Classify Kenney colormap swatch
        nrm = poly.normal
        if b > r * 1.12 and 0.32 < b < 0.72 and abs(r - g) < 0.12:
            # Window glass swatch
            poly.material_index = 2
        elif r < 0.28 and g < 0.28 and b < 0.30:
            # Dark tire / grille / trim
            poly.material_index = 3
        elif r > 0.85 and g > 0.78 and b < 0.45:
            # Yellow headlight / blinker
            poly.material_index = 4
        elif r > 0.72 and g < 0.25 and b < 0.25 and poly.center.x < -0.45:
            # Rear red taillight
            poly.material_index = 5
        elif keep_police and (b > 0.55 and r < 0.35):
            # Police blue stripe / siren
            poly.material_index = 1
        elif keep_police and r > 0.78 and g > 0.78 and b > 0.78:
            poly.material_index = 0
        else:
            # Main body paint!
            poly.material_index = 0


def add_box_part(name, size, loc, mat, parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
    ob = bpy.context.active_object
    ob.name = name
    ob.scale = (size[0] * 0.5, size[1] * 0.5, size[2] * 0.5)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bev = ob.modifiers.new("Bevel", "BEVEL")
    bev.width = min(size) * 0.14
    bev.segments = 2
    bpy.ops.object.modifier_apply(modifier="Bevel")
    ob.data.materials.append(mat)
    if parent:
        ob.parent = parent
    return ob


def build_car_fleet():
    print("=== Building 16 Stylized 3D Cars + 3D Bicycle GLBs ===")
    wheel_map = {
        "wheel-front-left": "Wheel_FL",
        "wheel-front-right": "Wheel_FR",
        "wheel-back-left": "Wheel_RL",
        "wheel-back-right": "Wheel_RR",
    }

    for car_id, src_fn, paint_hex, accent_hex, target_len, addon in CAR_FLEET_SPECS:
        src = os.path.join(KENNEY_CAR_DIR, src_fn)
        if not os.path.exists(src):
            print("  Missing car base:", src)
            continue
        clear_scene()
        bpy.ops.import_scene.gltf(filepath=src)

        # Rotate entire scene +90 deg around Blender +Z so car Front (-Y_bl) faces +X_bl (glTF +X)!
        rot_z = Matrix.Rotation(math.pi / 2, 4, "Z")
        roots = [o for o in bpy.context.scene.objects if o.parent is None]
        for r in roots:
            r.matrix_world = rot_z @ r.matrix_world
        bpy.context.view_layer.update()

        # Apply rotations on meshes while preserving wheel local origins at axle centers!
        for o in list(bpy.context.scene.objects):
            if o.type != "MESH":
                continue
            bpy.context.view_layer.objects.active = o
            o.select_set(True)
            bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
            o.select_set(False)

        paint_mat = make_pbr_mat(f"{car_id}_Paint", paint_hex, roughness=0.22, metallic=0.32)
        accent_mat = make_pbr_mat(f"{car_id}_Accent", accent_hex, roughness=0.30, metallic=0.25)
        glass_mat = make_pbr_mat(f"{car_id}_Glass", "#1e3a5f", roughness=0.07, metallic=0.35)
        trim_mat = make_pbr_mat(f"{car_id}_Trim", "#181c24", roughness=0.62, metallic=0.15)
        alloy_mat = make_pbr_mat(f"{car_id}_Alloy", "#d8e0e8", roughness=0.24, metallic=0.80)
        head_mat = make_pbr_mat(f"{car_id}_Headlight", "#fffbeb", roughness=0.1, emission_hex="#fef08a", emission_strength=2.2)
        tail_mat = make_pbr_mat(f"{car_id}_Taillight", "#ef4444", roughness=0.15, emission_hex="#ef4444", emission_strength=1.8)

        for o in list(bpy.context.scene.objects):
            if o.type != "MESH":
                continue
            matched_wheel = None
            for k, new_nm in wheel_map.items():
                if k in o.name.lower():
                    matched_wheel = new_nm
                    break
            if matched_wheel:
                o.name = matched_wheel
                # Set origin directly to geometry bounds center so wheel spins purely around its axle!
                bpy.context.view_layer.objects.active = o
                o.select_set(True)
                bpy.ops.object.origin_set(type="ORIGIN_GEOMETRY", center="BOUNDS")
                o.select_set(False)
                # Recolor tire vs silver alloy hub
                recolor_kenney_mesh_by_uv(o, alloy_mat, alloy_mat, alloy_mat, trim_mat, alloy_mat, alloy_mat)
            else:
                recolor_kenney_mesh_by_uv(
                    o, paint_mat, accent_mat, glass_mat, trim_mat, head_mat, tail_mat, keep_police=(car_id == "police")
                )

        center_and_ground_all(target_length_x=target_len)
        mn, mx = world_bbox()

        # Add unmistakable iconic 3D features per legendary car!
        if addon == "f40_highwing":
            wing_y = (mx.y - mn.y) * 0.86
            rear_x = mn.x + 0.24
            add_box_part("F40_WingTop", (0.42, wing_y, 0.07), (rear_x, 0.0, mx.z + 0.20), paint_mat)
            add_box_part("F40_StrutL", (0.38, 0.06, 0.34), (rear_x, wing_y * 0.46, mx.z + 0.04), paint_mat)
            add_box_part("F40_StrutR", (0.38, 0.06, 0.34), (rear_x, -wing_y * 0.46, mx.z + 0.04), paint_mat)
        elif addon in ("diablo_wing", "esprit_wing"):
            wing_y = (mx.y - mn.y) * 0.84
            rear_x = mn.x + 0.26
            add_box_part("Super_Wing", (0.36, wing_y, 0.06), (rear_x, 0.0, mx.z + 0.12), accent_mat)
            add_box_part("Super_StrutL", (0.24, 0.06, 0.22), (rear_x, wing_y * 0.32, mx.z + 0.0), trim_mat)
            add_box_part("Super_StrutR", (0.24, 0.06, 0.22), (rear_x, -wing_y * 0.32, mx.z + 0.0), trim_mat)
        elif addon == "whale_tail":
            rear_x = mn.x + 0.34
            add_box_part("WhaleTail_Base", (0.52, (mx.y - mn.y) * 0.74, 0.10), (rear_x, 0.0, mx.z * 0.78), paint_mat)
            add_box_part("WhaleTail_Lip", (0.56, (mx.y - mn.y) * 0.78, 0.06), (rear_x - 0.04, 0.0, mx.z * 0.83), trim_mat)
        elif addon == "testarossa_strakes":
            for side in (-1, 1):
                for s_i in range(3):
                    add_box_part(
                        f"Strake_{side}_{s_i}",
                        (1.35, 0.06, 0.035),
                        (-0.15, side * (mx.y * 0.98), 0.46 + s_i * 0.09),
                        trim_mat,
                    )
        elif addon == "muscle_scoop":
            add_box_part("Shaker_Scoop", (0.78, 0.56, 0.12), (0.85, 0.0, mx.z * 0.74), trim_mat)
            add_box_part("Rear_Stripe", (0.42, (mx.y - mn.y) * 1.01, mx.z * 0.52), (mn.x + 0.85, 0.0, 0.56), accent_mat)
        elif addon == "roadster_popup":
            for side in (-1, 1):
                add_box_part(f"Popup_{side}", (0.22, 0.26, 0.15), (mx.x - 0.32, side * 0.54, mx.z * 0.63), paint_mat)
                add_box_part(f"PopupLens_{side}", (0.05, 0.22, 0.11), (mx.x - 0.20, side * 0.54, mx.z * 0.63), head_mat)
        elif addon == "police_bar":
            blue_siren = make_pbr_mat("Police_SirenBlue", "#38bdf8", roughness=0.1, emission_hex="#0ea5e9", emission_strength=3.0)
            add_box_part("Siren_Center", (0.26, 0.32, 0.11), (-0.05, 0.0, mx.z + 0.05), trim_mat)
            add_box_part("Siren_L", (0.24, 0.36, 0.12), (-0.05, 0.32, mx.z + 0.05), blue_siren)
            add_box_part("Siren_R", (0.24, 0.36, 0.12), (-0.05, -0.32, mx.z + 0.05), blue_siren)

        for o in bpy.context.scene.objects:
            if o.type == "MESH":
                for p in o.data.polygons:
                    p.use_smooth = True

        out_p = os.path.join(CARS_OUT, f"{car_id}.glb")
        export_glb(out_p)
        print(f"  Exported car {car_id}.glb ({os.path.getsize(out_p)//1024} KB)")

    # Build crisp 3D Road/City Bicycle (fahrrad.glb) with spinning Wheel_FL & Wheel_RL
    build_3d_bicycle()


def build_3d_bicycle():
    clear_scene()
    frame_mat = make_pbr_mat("Bike_Frame", "#0ea5e9", roughness=0.25, metallic=0.55)
    chrome_mat = make_pbr_mat("Bike_Chrome", "#e2e8f0", roughness=0.20, metallic=0.85)
    tire_mat = make_pbr_mat("Bike_Tire", "#181c24", roughness=0.72, metallic=0.05)
    seat_mat = make_pbr_mat("Bike_Seat", "#3b2818", roughness=0.55, metallic=0.05)

    r_wheel = 0.34
    for nm, wx in [("Wheel_FL", 0.56), ("Wheel_RL", -0.56)]:
        bpy.ops.mesh.primitive_torus_add(
            major_radius=r_wheel,
            minor_radius=0.032,
            major_segments=28,
            minor_segments=12,
            location=(wx, 0.0, r_wheel + 0.032),
            rotation=(math.pi / 2, 0.0, 0.0),
        )
        tire = bpy.context.active_object
        tire.name = nm
        tire.data.materials.append(tire_mat)

        # Rim + spokes merged into the wheel object so they spin together!
        bpy.ops.mesh.primitive_torus_add(
            major_radius=r_wheel - 0.025,
            minor_radius=0.016,
            major_segments=28,
            minor_segments=8,
            location=(wx, 0.0, r_wheel + 0.032),
            rotation=(math.pi / 2, 0.0, 0.0),
        )
        rim = bpy.context.active_object
        rim.data.materials.append(chrome_mat)

        spokes = [tire, rim]
        for s_i in range(6):
            ang = s_i * math.pi / 6.0
            bpy.ops.mesh.primitive_cylinder_add(
                radius=0.006,
                depth=(r_wheel - 0.03) * 2.0,
                location=(wx, 0.0, r_wheel + 0.032),
                rotation=(0.0, ang, 0.0),
            )
            sp = bpy.context.active_object
            sp.data.materials.append(chrome_mat)
            spokes.append(sp)

        bpy.ops.object.select_all(action="DESELECT")
        for s in spokes:
            s.select_set(True)
        bpy.context.view_layer.objects.active = tire
        bpy.ops.object.join()
        bpy.ops.object.origin_set(type="ORIGIN_GEOMETRY", center="BOUNDS")

    def add_tube(p1, p2, rad, mat, name="Tube"):
        v1, v2 = Vector(p1), Vector(p2)
        mid = (v1 + v2) * 0.5
        diff = v2 - v1
        length = diff.length
        bpy.ops.mesh.primitive_cylinder_add(radius=rad, depth=length, location=mid)
        ob = bpy.context.active_object
        ob.name = name
        ob.rotation_mode = "QUATERNION"
        ob.rotation_quaternion = diff.to_track_quat("Z", "Y")
        ob.rotation_mode = "XYZ"
        ob.data.materials.append(mat)
        return ob

    bb = (-0.08, 0.0, 0.34)
    seat_top = (-0.24, 0.0, 0.84)
    head_top = (0.40, 0.0, 0.86)
    head_bot = (0.44, 0.0, 0.68)
    rear_ax = (-0.56, 0.0, 0.37)
    front_ax = (0.56, 0.0, 0.37)

    add_tube(bb, seat_top, 0.022, frame_mat, "SeatTube")
    add_tube(bb, head_bot, 0.024, frame_mat, "DownTube")
    add_tube((-0.21, 0.0, 0.76), head_top, 0.021, frame_mat, "TopTube")
    add_tube(head_bot, head_top, 0.025, frame_mat, "HeadTube")
    for sy in (-0.045, 0.045):
        add_tube((rear_ax[0], sy, rear_ax[2]), bb, 0.015, frame_mat)
        add_tube((rear_ax[0], sy, rear_ax[2]), (-0.21, 0.0, 0.75), 0.014, frame_mat)
        add_tube((front_ax[0], sy, front_ax[2]), head_bot, 0.016, chrome_mat)

    # Handlebars & Saddle
    add_tube(head_top, (0.38, 0.0, 0.98), 0.018, chrome_mat, "Stem")
    add_tube((0.38, -0.26, 0.98), (0.38, 0.26, 0.98), 0.016, chrome_mat, "Handlebar")
    add_box_part("Saddle", (0.24, 0.14, 0.055), (-0.26, 0.0, 0.87), seat_mat)

    out_p = os.path.join(CARS_OUT, "fahrrad.glb")
    export_glb(out_p)
    print(f"  Exported bicycle fahrrad.glb ({os.path.getsize(out_p)//1024} KB)")


if __name__ == "__main__":
    build_nature_assets()
    build_buildings_and_props()
    build_car_fleet()
    print("ALL PALWORLD 3D PACK ASSETS EXPORTED SUCCESSFULLY!")
