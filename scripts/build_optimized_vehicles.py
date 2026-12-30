#!/usr/bin/env python3
"""
Project Love Fighter v3.11 — Vehicle GLB Optimizer & Normalizer (Blender 4.0+)

Reads all 23 raw vehicle .glb models from Drive staging dir, removes studio/rig/shadow junk,
restores semantic PBR materials where needed (jaguar_xe_2020), applies exact orientation so
Three.js receives (+X forward, +Y up, +Z right, X/Z centered, tire bottom at y = 0.000),
uniformly scales to realistic meter lengths, merges meshes by material (<= ~20 draw calls),
decimates oversized meshes to <= ~36k triangles, downscales textures (1024px baseColor / 512px aux),
exports optimized GLBs to public/assets/models/vehicles/<id>.glb, writes manifest stats JSON,
and renders a post-export verification contact sheet.
"""

import json
import math
import os
import sys
import tempfile
import bpy
import mathutils

SRC_DIR = os.environ.get(
    "PLF_VEHICLE_SRC_DIR",
    "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/e1e6baef-6149-4765-ae72-0aa57d30b9ed/scratch/drive_vehicles",
)
OUT_DIR = "/home/antigravity/project-love-fighter/public/assets/models/vehicles"
SCRATCH_DIR = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/e1e6baef-6149-4765-ae72-0aa57d30b9ed/scratch"
STATS_PATH = os.path.join(SCRATCH_DIR, "optimized_vehicles_stats.json")
VERIFY_THUMBS_DIR = os.path.join(SCRATCH_DIR, "opt_car_thumbs")

# Exact spec for all 23 vehicles (ordered from entry to endgame)
VEHICLE_SPECS = [
    {"id": "suzuki_carry",         "src": "suzuki_carry_minivan.glb",            "len": 3.48, "rotZ": 135.0, "rotX": 0.0,    "whitePaintMats": ["S_Boya"], "targetTris": 28000},
    {"id": "renault_logan",        "src": "renault_logan_2004.glb",              "len": 4.25, "rotZ": 90.0,  "rotX": 0.0,    "whitePaintMats": [], "targetTris": 34000},
    {"id": "hyundai_pony",         "src": "hyundai_pony_sedan.glb",              "len": 3.98, "rotZ": 90.0,  "rotX": 0.0,    "whitePaintMats": [], "targetTris": 34000},
    {"id": "vw_beetle",            "src": "vw_beetle.glb",                       "len": 4.08, "rotZ": 90.0,  "rotX": 0.0,    "whitePaintMats": [], "targetTris": 30000},
    {"id": "fiat_punto_gt",        "src": "free_1995_fiat_punto_gt.glb",         "len": 3.78, "rotZ": 90.0,  "rotX": 0.0,    "whitePaintMats": [], "targetTris": 34000},
    {"id": "vw_golf_gti",          "src": "volkswagen_golf_gti_mk1.glb",         "len": 3.82, "rotZ": 90.0,  "rotX": 0.0,    "whitePaintMats": ["vM_CarPaint_Max1"], "targetTris": 34000},
    {"id": "mini_jcw",             "src": "mini_john_cooper_works_r56.glb",      "len": 3.74, "rotZ": 180.0, "rotX": 0.0,    "whitePaintMats": [], "targetTris": 34000},
    {"id": "bmw_315_da2",          "src": "bmw_315_da2.glb",                     "len": 3.45, "rotZ": 90.0,  "rotX": 0.0,    "whitePaintMats": [], "targetTris": 36000},
    {"id": "fairheaven_lt80",      "src": "fairheaven_lt_80_-_low_poly_model.glb","len": 4.85, "rotZ": 0.0,   "rotX": 0.0,    "whitePaintMats": [], "targetTris": 28000},
    {"id": "mercedes_lp608",       "src": "dump_truck_mercedes_benz_lp_608.glb", "len": 5.80, "rotZ": 90.0,  "rotX": 0.0,    "whitePaintMats": [], "targetTris": 36000},
    {"id": "toyota_land_cruiser",  "src": "toyota_land_cruiser.glb",             "len": 4.88, "rotZ": 90.0,  "rotX": 0.0,    "whitePaintMats": [], "targetTris": 28000},
    {"id": "honda_integra",        "src": "honda_integra_db8_type-r.glb",        "len": 4.52, "rotZ": 90.0,  "rotX": 0.0,    "whitePaintMats": [], "targetTris": 30000},
    {"id": "bmw_e36_m3",           "src": "bmw_e36_m3.glb",                      "len": 4.46, "rotZ": 90.0,  "rotX": 0.0,    "whitePaintMats": [], "targetTris": 34000},
    {"id": "jaguar_xe_2020",       "src": "jaguar_xe_2020.glb",                  "len": 4.68, "rotZ": 90.0,  "rotX": 0.0,    "whitePaintMats": [], "targetTris": 36000, "restoreJaguarXeMats": True},
    {"id": "mustang_fastback",     "src": "mustang_fastbacks.glb",               "len": 4.72, "rotZ": 90.0,  "rotX": 0.0,    "whitePaintMats": [], "targetTris": 36000},
    {"id": "mazda_rx7_fd",         "src": "mazda_rx-7_fd.glb",                   "len": 4.32, "rotZ": 90.0,  "rotX": 0.0,    "whitePaintMats": [], "targetTris": 34000},
    {"id": "hotrod",               "src": "hotrod_texture_baked.glb",            "len": 4.18, "rotZ": 180.0, "rotX": 0.0,    "whitePaintMats": [], "targetTris": 32000},
    {"id": "bmw_e38_cyber",        "src": "bmw_e38_cyberbody.glb",               "len": 4.92, "rotZ": 90.0,  "rotX": 0.0,    "whitePaintMats": [], "targetTris": 38000},
    {"id": "jaguar_project_xe",    "src": "jaguar_project_xe_sv_8.glb",          "len": 4.71, "rotZ": 90.0,  "rotX": 0.0,    "whitePaintMats": [], "targetTris": 34000},
    {"id": "jaguar_xe_sv_p8",      "src": "jaguar_xe_sv_project_8.glb",          "len": 4.71, "rotZ": 90.0,  "rotX": 0.0,    "whitePaintMats": [], "targetTris": 36000},
    {"id": "porsche_gt3_rs",       "src": "porsche_gt3_rs.glb",                  "len": 4.57, "rotZ": 90.0,  "rotX": 0.0,    "whitePaintMats": [], "targetTris": 38000},
    {"id": "lamborghini_diablo_sv","src": "lamborghini_diablo_sv_coupe.glb",     "len": 4.48, "rotZ": 90.0,  "rotX": 0.0,    "whitePaintMats": [], "targetTris": 36000},
    {"id": "hoonicorn_v2",         "src": "hoonicorn_v2_rigged_blender.glb",     "len": 4.76, "rotZ": 90.0,  "rotX": 0.0,    "whitePaintMats": [], "targetTris": 38000},
]

JUNK_MAT_SUBSTR = ("real_light", "softbox", "umbrella", "ground", "black_hole", "zemin", "gt_shadow")

def hex_to_linear_rgba(hex_str, alpha=1.0):
    h = hex_str.lstrip("#")
    r, g, b = [int(h[i:i+2], 16) / 255.0 for i in (0, 2, 4)]
    def s2l(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (s2l(r), s2l(g), s2l(b), alpha)

def get_world_bbox(objs):
    pts = [o.matrix_world @ mathutils.Vector(c) for o in objs for c in o.bound_box]
    if not pts:
        return mathutils.Vector((0, 0, 0)), mathutils.Vector((0, 0, 0))
    mn = mathutils.Vector((min(v.x for v in pts), min(v.y for v in pts), min(v.z for v in pts)))
    mx = mathutils.Vector((max(v.x for v in pts), max(v.y for v in pts), max(v.z for v in pts)))
    return mn, mx

def is_junk_object(o, src_name):
    if o.type != "MESH":
        return False
    onl = o.name.lower()
    if onl.startswith("icosphere") or onl.startswith("limbo") or "softbox" in onl or "umbrella" in onl:
        return True
    if src_name == "bmw_315_da2.glb" and (onl.startswith("cylinder.036") or onl.startswith("key_left")):
        return True
    if src_name == "toyota_land_cruiser.glb" and onl.startswith("plane001"):
        return True
    mnames = [ms.material.name.lower() for ms in o.material_slots if ms.material]
    if any(any(j in mn for j in JUNK_MAT_SUBSTR) for mn in mnames):
        return True
    mn, mx = get_world_bbox([o])
    sx, sy, sz = mx.x - mn.x, mx.y - mn.y, mx.z - mn.z
    if src_name == "bmw_e36_m3.glb" and ("scene" in mnames or max(sx, sy) > 40.0):
        return True
    if src_name == "bmw_315_da2.glb" and max(sx, sy) > 7.5:
        return True
    if src_name == "toyota_land_cruiser.glb" and sz < 1.0 and max(sx, sy) > 150.0:
        return True
    return False

def get_principled(mat):
    if not mat or not mat.use_nodes or not mat.node_tree:
        return None
    for nd in mat.node_tree.nodes:
        if nd.type == "BSDF_PRINCIPLED":
            return nd
    return None

def restore_jaguar_xe_materials():
    for m in bpy.data.materials:
        bsdf = get_principled(m)
        if not bsdf:
            continue
        nl = m.name.lower()
        if nl == "body" or "carpaint" in nl or "paint" in nl:
            bsdf.inputs["Base Color"].default_value = hex_to_linear_rgba("#cbd5e1")
            bsdf.inputs["Metallic"].default_value = 0.55
            bsdf.inputs["Roughness"].default_value = 0.24
        elif "glass" in nl or "window" in nl or "windshield" in nl:
            bsdf.inputs["Base Color"].default_value = hex_to_linear_rgba("#122136", 0.85)
            bsdf.inputs["Metallic"].default_value = 0.15
            bsdf.inputs["Roughness"].default_value = 0.14
            if "Alpha" in bsdf.inputs:
                bsdf.inputs["Alpha"].default_value = 0.78
            m.blend_method = "BLEND"
        elif "chrome" in nl or "silver_d" in nl or "silver" in nl or "rim" in nl or "wheel" in nl or "disc" in nl:
            col = "#e2e8f0" if "chrome" in nl else ("#cbd5e1" if nl == "silver" else "#64748b")
            bsdf.inputs["Base Color"].default_value = hex_to_linear_rgba(col)
            bsdf.inputs["Metallic"].default_value = 0.68
            bsdf.inputs["Roughness"].default_value = 0.24
        elif "tire" in nl or "tyre" in nl or "rubber" in nl:
            bsdf.inputs["Base Color"].default_value = hex_to_linear_rgba("#1a1d22")
            bsdf.inputs["Metallic"].default_value = 0.05
            bsdf.inputs["Roughness"].default_value = 0.84
        elif "taillight" in nl or "red" in nl or "brake" in nl or "stop" in nl or "rear_light" in nl:
            bsdf.inputs["Base Color"].default_value = hex_to_linear_rgba("#dc2626")
            bsdf.inputs["Metallic"].default_value = 0.15
            bsdf.inputs["Roughness"].default_value = 0.22
            if "Emission Color" in bsdf.inputs:
                bsdf.inputs["Emission Color"].default_value = hex_to_linear_rgba("#ef4444")
                bsdf.inputs["Emission Strength"].default_value = 0.55
        elif "headlight" in nl or "light" in nl or "lamp" in nl or "led" in nl:
            bsdf.inputs["Base Color"].default_value = hex_to_linear_rgba("#f8fafc")
            bsdf.inputs["Metallic"].default_value = 0.1
            bsdf.inputs["Roughness"].default_value = 0.20
            if "Emission Color" in bsdf.inputs:
                bsdf.inputs["Emission Color"].default_value = hex_to_linear_rgba("#fef3c7")
                bsdf.inputs["Emission Strength"].default_value = 0.55
        elif "black_shiny" in nl or "gloss" in nl:
            bsdf.inputs["Base Color"].default_value = hex_to_linear_rgba("#171c24")
            bsdf.inputs["Metallic"].default_value = 0.35
            bsdf.inputs["Roughness"].default_value = 0.22
        elif "orange" in nl or "amber" in nl:
            bsdf.inputs["Base Color"].default_value = hex_to_linear_rgba("#f59e0b")
            bsdf.inputs["Metallic"].default_value = 0.1
            bsdf.inputs["Roughness"].default_value = 0.28
        elif "plate" in nl or "badge" in nl or "logo" in nl:
            bsdf.inputs["Base Color"].default_value = hex_to_linear_rgba("#e2e8f0")
            bsdf.inputs["Metallic"].default_value = 0.45
            bsdf.inputs["Roughness"].default_value = 0.30
        elif "interior" in nl or "seat" in nl or "leather" in nl:
            bsdf.inputs["Base Color"].default_value = hex_to_linear_rgba("#272f3c")
            bsdf.inputs["Metallic"].default_value = 0.0
            bsdf.inputs["Roughness"].default_value = 0.72
        else:
            bsdf.inputs["Base Color"].default_value = hex_to_linear_rgba("#1e242d")
            bsdf.inputs["Metallic"].default_value = 0.18
            bsdf.inputs["Roughness"].default_value = 0.65

def optimize_materials_and_images(spec):
    white_mats = {n.lower() for n in spec.get("whitePaintMats", [])}
    base_color_imgs = set()

    for m in bpy.data.materials:
        bsdf = get_principled(m)
        if not bsdf:
            continue
        ml = m.name.lower()
        # Ensure baseColor textures are flagged as primary 1024px candidates
        bc_in = bsdf.inputs.get("Base Color")
        if bc_in and bc_in.is_linked:
            for lk in bc_in.links:
                nd = lk.from_node
                if nd.type == "TEX_IMAGE" and nd.image:
                    base_color_imgs.add(nd.image.name)
            # Reset dark tint multipliers (e.g. vw_beetle [0.336, 0.308, 0.149]) so baked textures stay vibrant
            bc_in.default_value = (1.0, 1.0, 1.0, 1.0)
        # Set base paint to crisp neutral white on tintable models
        if ml in white_mats and bc_in and not bc_in.is_linked:
            bc_in.default_value = (0.94, 0.96, 0.98, 1.0)
        # Clamp metallic & roughness so directional lights never turn surfaces dead black
        if "Metallic" in bsdf.inputs and not bsdf.inputs["Metallic"].is_linked:
            if bsdf.inputs["Metallic"].default_value > 0.68:
                bsdf.inputs["Metallic"].default_value = 0.68
        if "Roughness" in bsdf.inputs and not bsdf.inputs["Roughness"].is_linked:
            if bsdf.inputs["Roughness"].default_value < 0.18:
                bsdf.inputs["Roughness"].default_value = 0.18
        # Lift completely pure-black untextured chrome/paint slightly so silhouettes read clearly
        if bc_in and not bc_in.is_linked and "hole" not in ml:
            c = bc_in.default_value
            if ("chrome" in ml or "paint" in ml) and max(c[0], c[1], c[2]) < 0.04:
                bc_in.default_value = (0.18, 0.20, 0.23, c[3])

    # Downscale embedded textures (1024px max for baseColor, 512px max for auxiliary maps)
    for img in list(bpy.data.images):
        if img.type != "IMAGE":
            continue
        w, h = img.size[0], img.size[1]
        if w <= 0 or h <= 0:
            continue
        max_dim = 1024 if img.name in base_color_imgs else 512
        # Check for non-default alpha usage
        try:
            scale = max_dim / max(w, h)
            if scale < 1.0:
                nw = max(4, int(round(w * scale / 4.0)) * 4)
                nh = max(4, int(round(h * scale / 4.0)) * 4)
                img.scale(nw, nh)
                img.pack()
        except Exception as e:
            print(f"   warn image scale {img.name}: {e}")

def process_vehicle(spec):
    vid = spec["id"]
    src_path = os.path.join(SRC_DIR, spec["src"])
    out_path = os.path.join(OUT_DIR, f"{vid}.glb")
    print(f"==> Processing {vid} ({spec['src']}) ...", flush=True)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src_path)

    # Clear all animations so meshes sit in clean rest pose
    for act in list(bpy.data.actions):
        bpy.data.actions.remove(act)

    # Evaluate depsgraph once to bake any armature/skin pose into static meshes
    depsgraph = bpy.context.evaluated_depsgraph_get()
    all_objs = list(bpy.data.objects)
    kept_meshes = []
    for o in all_objs:
        if o.type != "MESH":
            continue
        if is_junk_object(o, spec["src"]):
            continue
        kept_meshes.append(o)

    if not kept_meshes:
        raise RuntimeError(f"No meshes kept for {vid}!")

    # Bake evaluated world geometry into clean static standalone mesh objects (strips rigs/parents cleanly)
    baked_objs = []
    mat_collection = bpy.context.scene.collection
    for idx, o in enumerate(kept_meshes):
        eval_obj = o.evaluated_get(depsgraph)
        mesh_copy = bpy.data.meshes.new_from_object(eval_obj, preserve_all_data_layers=True, depsgraph=depsgraph)
        new_obj = bpy.data.objects.new(f"{vid}_m_{idx}", mesh_copy)
        new_obj.matrix_world = o.matrix_world.copy()
        mat_collection.objects.link(new_obj)
        baked_objs.append(new_obj)

    # Remove all original objects (armatures, empties, lights, cameras, original meshes)
    for o in list(bpy.data.objects):
        if o not in baked_objs:
            bpy.data.objects.remove(o, do_unlink=True)

    # Clear leftover armatures
    for arm in list(bpy.data.armatures):
        bpy.data.armatures.remove(arm)

    if spec.get("restoreJaguarXeMats"):
        restore_jaguar_xe_materials()

    # Apply pre-alignment rotations directly to vertex positions (avoids Blender transform_apply bugs on rigged imports)
    rot_x = math.radians(spec.get("rotX", 0.0))
    rot_z = math.radians(spec.get("rotZ", 0.0))
    rot_mat = mathutils.Matrix.Rotation(rot_z, 4, "Z") @ mathutils.Matrix.Rotation(rot_x, 4, "X")
    for o in baked_objs:
        xform = rot_mat @ o.matrix_world
        o.data.transform(xform)
        o.matrix_world = mathutils.Matrix.Identity(4)

    bpy.context.view_layer.update()

    # Compute tight bounding box directly from transformed vertices
    min_x = min_y = min_z = float("inf")
    max_x = max_y = max_z = float("-inf")
    for o in baked_objs:
        me = o.data
        if len(me.vertices) == 0:
            continue
        for v in me.vertices:
            wv = v.co
            if wv.x < min_x: min_x = wv.x
            if wv.x > max_x: max_x = wv.x
            if wv.y < min_y: min_y = wv.y
            if wv.y > max_y: max_y = wv.y
            if wv.z < min_z: min_z = wv.z
            if wv.z > max_z: max_z = wv.z

    raw_len = max_x - min_x
    if raw_len <= 1e-6:
        raise RuntimeError(f"Zero length bbox for {vid}")

    # Scale uniformly to exact targetLength along X, center X & Y, place minZ at 0.000
    scale = spec["len"] / raw_len
    cx = (min_x + max_x) * 0.5
    cy = (min_y + max_y) * 0.5
    tx_mat = mathutils.Matrix.Scale(scale, 4) @ mathutils.Matrix.Translation((-cx, -cy, -min_z))
    for o in baked_objs:
        o.data.transform(tx_mat)
        o.matrix_world = mathutils.Matrix.Identity(4)
        o.data.update()

    bpy.context.view_layer.update()

    # Join meshes that share the same primary material name -> drastically reduces draw calls!
    groups = {}
    for o in baked_objs:
        if len(o.data.polygons) == 0:
            bpy.data.objects.remove(o, do_unlink=True)
            continue
        # Ensure clean single-material buckets when possible; multi-mat objects bucket by mat tuple
        mnames = tuple(ms.material.name if ms.material else "NONE" for ms in o.material_slots)
        key = mnames[0] if len(mnames) == 1 else f"__MULTI__{'_'.join(mnames[:3])}"
        groups.setdefault(key, []).append(o)

    joined_objs = []
    for key, objs in groups.items():
        if len(objs) == 1:
            joined_objs.append(objs[0])
            continue
        bpy.ops.object.select_all(action="DESELECT")
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.join()
        obj = bpy.context.view_layer.objects.active
        safe_key = "".join(ch if ch.isalnum() or ch == "_" else "_" for ch in key)[:36]
        obj.name = f"{vid}_{safe_key}"
        joined_objs.append(obj)

    # Triangulate count & selective decimation down to targetTris budget
    total_tris = sum(len(o.data.polygons) for o in joined_objs)
    target_tris = spec.get("targetTris", 34000)
    if total_tris > target_tris:
        # Leave tiny high-importance meshes (< 800 tris) untouched
        small_tris = sum(len(o.data.polygons) for o in joined_objs if len(o.data.polygons) < 800)
        big_tris = max(1, total_tris - small_tris)
        ratio = max(0.026, min(0.95, (target_tris - small_tris) / big_tris))
        for o in joined_objs:
            if len(o.data.polygons) < 800:
                continue
            pre_xs = [v.co.x for v in o.data.vertices]
            pre_ys = [v.co.y for v in o.data.vertices]
            pre_zs = [v.co.z for v in o.data.vertices]
            if not pre_xs:
                continue
            bpad = 0.35
            lo_x, hi_x = min(pre_xs) - bpad, max(pre_xs) + bpad
            lo_y, hi_y = min(pre_ys) - bpad, max(pre_ys) + bpad
            lo_z, hi_z = min(pre_zs) - bpad, max(pre_zs) + bpad
            backup_mesh = o.data.copy()
            bpy.ops.object.select_all(action="DESELECT")
            o.select_set(True)
            bpy.context.view_layer.objects.active = o
            mod = o.modifiers.new(name="Decimate", type="DECIMATE")
            mod.decimate_type = "COLLAPSE"
            mod.ratio = ratio
            mod.use_collapse_triangulate = True
            bpy.ops.object.modifier_apply(modifier=mod.name)
            exploded = any(
                v.co.x < lo_x or v.co.x > hi_x or v.co.y < lo_y or v.co.y > hi_y or v.co.z < lo_z or v.co.z > hi_z
                for v in o.data.vertices
            )
            if exploded:
                print(f"   warn decimate spike on {o.name} -> keeping clean original mesh", flush=True)
                bad_mesh = o.data
                o.data = backup_mesh
                bpy.data.meshes.remove(bad_mesh)
            else:
                bpy.data.meshes.remove(backup_mesh)

    optimize_materials_and_images(spec)

    # Recompute exact final bounds & stats
    bpy.context.view_layer.update()
    fmin_x = fmin_y = fmin_z = float("inf")
    fmax_x = fmax_y = fmax_z = float("-inf")
    for o in joined_objs:
        for v in o.data.vertices:
            co = o.matrix_world @ v.co
            if co.x < fmin_x: fmin_x = co.x
            if co.x > fmax_x: fmax_x = co.x
            if co.y < fmin_y: fmin_y = co.y
            if co.y > fmax_y: fmax_y = co.y
            if co.z < fmin_z: fmin_z = co.z
            if co.z > fmax_z: fmax_z = co.z

    # Snap final minZ to 0.000 directly on vertex coordinates
    if abs(fmin_z) > 1e-4:
        z_tx = mathutils.Matrix.Translation((0.0, 0.0, -fmin_z))
        for o in joined_objs:
            o.data.transform(z_tx)
            o.matrix_world = mathutils.Matrix.Identity(4)
            o.data.update()
        fmax_z -= fmin_z
        fmin_z = 0.0
        bpy.context.view_layer.update()

    final_tris = sum(len(o.data.polygons) for o in joined_objs)
    mat_names = sorted({ms.material.name for o in joined_objs for ms in o.material_slots if ms.material})

    os.makedirs(OUT_DIR, exist_ok=True)
    # Export GLB with clean JPEG/AUTO textures, no animations, no skins, Y-up
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_animations=False,
        export_skins=False,
        export_lights=False,
        export_cameras=False,
        export_image_format="AUTO",
        export_jpeg_quality=84,
        use_selection=False,
    )

    size_kb = os.path.getsize(out_path) / 1024.0
    src_mb = os.path.getsize(src_path) / (1024.0 * 1024.0)
    print(f"   OK {vid}.glb | {src_mb:.1f} MB -> {size_kb:.0f} KB | tris {total_tris}->{final_tris} | meshes={len(joined_objs)} | size=({fmax_x-fmin_x:.2f}x{fmax_y-fmin_y:.2f}x{fmax_z-fmin_z:.2f}m)", flush=True)

    # Render quick Workbench verification thumb (front = +X red cube, up = +Z, camera from (+X, -Y, +Z))
    os.makedirs(VERIFY_THUMBS_DIR, exist_ok=True)
    scn = bpy.context.scene
    scn.render.engine = "BLENDER_WORKBENCH"
    scn.display.shading.light = "STUDIO"
    scn.display.shading.color_type = "TEXTURE"
    scn.render.resolution_x = 320
    scn.render.resolution_y = 220
    scn.world = bpy.data.worlds.new("VW")
    scn.world.color = (0.14, 0.18, 0.24)
    # Red nose cube at +X = front
    bpy.ops.mesh.primitive_cube_add(size=0.35, location=(spec["len"] * 0.5 + 0.35, 0.0, 0.25))
    marker = bpy.context.active_object
    mr = bpy.data.materials.new("FrontMarker")
    mr.diffuse_color = (1.0, 0.15, 0.15, 1.0)
    marker.data.materials.append(mr)
    # Ground check plane at z=0
    bpy.ops.mesh.primitive_plane_add(size=7.0, location=(0, 0, -0.002))
    gnd = bpy.context.active_object
    mg = bpy.data.materials.new("Gnd")
    mg.diffuse_color = (0.24, 0.28, 0.34, 1.0)
    gnd.data.materials.append(mg)
    cam_d = bpy.data.cameras.new("C")
    cam = bpy.data.objects.new("C", cam_d)
    scn.collection.objects.link(cam)
    scn.camera = cam
    cam.location = (spec["len"] * 1.15, -spec["len"] * 1.05, spec["len"] * 0.62)
    cam.rotation_euler = (mathutils.Vector((0.0, 0.0, (fmax_z - fmin_z) * 0.42)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    scn.render.filepath = os.path.join(VERIFY_THUMBS_DIR, f"{vid}.png")
    bpy.ops.render.render(write_still=True)

    return {
        "id": vid,
        "src": spec["src"],
        "srcMB": round(src_mb, 2),
        "outKB": round(size_kb, 1),
        "outMB": round(size_kb / 1024.0, 2),
        "rawTris": total_tris,
        "finalTris": final_tris,
        "meshCount": len(joined_objs),
        "lengthM": round(fmax_x - fmin_x, 2),
        "widthM": round(fmax_y - fmin_y, 2),
        "heightM": round(fmax_z - fmin_z, 2),
        "materials": mat_names[:20],
    }

def main():
    argv = sys.argv
    only_ids = None
    if "--only" in argv:
        idx = argv.index("--only")
        if idx + 1 < len(argv):
            only_ids = {s.strip() for s in argv[idx + 1].split(",") if s.strip()}

    stats = []
    if only_ids and os.path.exists(STATS_PATH):
        with open(STATS_PATH, "r", encoding="utf-8") as fp:
            stats = [s for s in json.load(fp) if s["id"] not in only_ids]

    for spec in VEHICLE_SPECS:
        if only_ids and spec["id"] not in only_ids:
            continue
        stats.append(process_vehicle(spec))

    # Keep canonical order
    order = {s["id"]: i for i, s in enumerate(VEHICLE_SPECS)}
    stats.sort(key=lambda x: order.get(x["id"], 999))
    with open(STATS_PATH, "w", encoding="utf-8") as fp:
        json.dump(stats, fp, indent=2)
    total_kb = sum(s["outKB"] for s in stats)
    print(f"=== DONE: {len(stats)} vehicles | total {total_kb/1024.0:.2f} MB ===", flush=True)

if __name__ == "__main__":
    main()
