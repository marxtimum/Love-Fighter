#!/usr/bin/env python3
"""
Post-process exported .glb files to compress opaque embedded PNG images to JPEG (q=82)
while preserving PNG format for any texture that actually uses non-255 alpha pixels.
Also caps oversized embedded textures at 1024px (or 512px for aux normal/MR/AO maps).
"""
import io
import json
import os
import struct
import sys
from PIL import Image

OUT_DIR = "/home/antigravity/project-love-fighter/public/assets/models/vehicles"
JPEG_QUALITY = 82
MAX_BASE_DIM = 1024
MAX_AUX_DIM = 512

def collect_basecolor_image_indices(gltf):
    base_idxs = set()
    texs = gltf.get("textures", [])
    for mat in gltf.get("materials", []):
        pbr = mat.get("pbrMetallicRoughness", {})
        bc = pbr.get("baseColorTexture")
        if isinstance(bc, dict):
            ti = bc.get("index")
            if isinstance(ti, int) and 0 <= ti < len(texs):
                src = texs[ti].get("source")
                if isinstance(src, int):
                    base_idxs.add(src)
        em = mat.get("emissiveTexture")
        if isinstance(em, dict):
            ti = em.get("index")
            if isinstance(ti, int) and 0 <= ti < len(texs):
                src = texs[ti].get("source")
                if isinstance(src, int):
                    base_idxs.add(src)
    return base_idxs

def compress_glb(path):
    orig_size = os.path.getsize(path)
    with open(path, "rb") as f:
        data = f.read()

    magic, version, total_len = struct.unpack_from("<III", data, 0)
    if magic != 0x46546C67 or version != 2:
        print(f"SKIP non-GLB2: {path}")
        return orig_size, orig_size, 0

    pos = 12
    json_bytes = None
    bin_bytes = b""
    while pos < len(data):
        clen, ctype = struct.unpack_from("<II", data, pos)
        pos += 8
        chunk = data[pos:pos + clen]
        pos += clen
        if ctype == 0x4E4F534A:
            json_bytes = chunk
        elif ctype == 0x004E4942:
            bin_bytes = chunk

    if json_bytes is None:
        return orig_size, orig_size, 0

    gltf = json.loads(json_bytes.decode("utf-8"))
    images = gltf.get("images", [])
    bvs = gltf.get("bufferViews", [])
    if not images or not bvs:
        return orig_size, orig_size, 0

    base_idxs = collect_basecolor_image_indices(gltf)
    img_bv_to_idx = {}
    for idx, img in enumerate(images):
        bv_idx = img.get("bufferView")
        if isinstance(bv_idx, int):
            img_bv_to_idx[bv_idx] = idx

    # Rebuild BIN chunk while updating every bufferView offset/length with 4-byte alignment
    new_bin = bytearray()
    recompressed = 0

    for bv_idx, bv in enumerate(bvs):
        off = bv.get("byteOffset", 0)
        length = bv.get("byteLength", 0)
        raw = bin_bytes[off:off + length]

        if bv_idx in img_bv_to_idx:
            img_idx = img_bv_to_idx[bv_idx]
            img_def = images[img_idx]
            mime = img_def.get("mimeType", "")
            max_dim = MAX_BASE_DIM if img_idx in base_idxs else MAX_AUX_DIM
            try:
                pil_img = Image.open(io.BytesIO(raw))
                pil_img.load()
                has_real_alpha = False
                if pil_img.mode in ("RGBA", "LA", "PA"):
                    alpha = pil_img.convert("RGBA").getchannel("A")
                    lo, _hi = alpha.getextrema()
                    has_real_alpha = lo < 250
                elif pil_img.mode == "P" and "transparency" in pil_img.info:
                    alpha = pil_img.convert("RGBA").getchannel("A")
                    lo, _hi = alpha.getextrema()
                    has_real_alpha = lo < 250

                w, h = pil_img.size
                if max(w, h) > max_dim:
                    scale = max_dim / max(w, h)
                    nw = max(4, int(round(w * scale)))
                    nh = max(4, int(round(h * scale)))
                    pil_img = pil_img.resize((nw, nh), Image.Resampling.LANCZOS)

                out_buf = io.BytesIO()
                if has_real_alpha:
                    pil_img.convert("RGBA").save(out_buf, format="PNG", optimize=True)
                    new_mime = "image/png"
                else:
                    pil_img.convert("RGB").save(out_buf, format="JPEG", quality=JPEG_QUALITY, optimize=True)
                    new_mime = "image/jpeg"

                candidate = out_buf.getvalue()
                if len(candidate) < len(raw) or new_mime != mime:
                    if len(candidate) < len(raw):
                        raw = candidate
                        img_def["mimeType"] = new_mime
                        recompressed += 1
            except Exception as exc:
                print(f"  warn {os.path.basename(path)} img#{img_idx}: {exc}")

        # 4-byte align start of every bufferView
        while len(new_bin) % 4 != 0:
            new_bin.append(0)
        bv["byteOffset"] = len(new_bin)
        bv["byteLength"] = len(raw)
        new_bin.extend(raw)

    while len(new_bin) % 4 != 0:
        new_bin.append(0)

    if gltf.get("buffers"):
        gltf["buffers"][0]["byteLength"] = len(new_bin)

    if os.path.basename(path) == "vw_beetle.glb":
        for mat in gltf.get("materials", []):
            if mat.get("name") == "Beetle_Mat":
                mat["alphaMode"] = "OPAQUE"
                mat["doubleSided"] = True
                if "extensions" in mat:
                    mat["extensions"].pop("KHR_materials_transmission", None)
                    if not mat["extensions"]:
                        del mat["extensions"]
                mat.get("pbrMetallicRoughness", {})["baseColorFactor"] = [1.0, 1.0, 1.0, 1.0]
                mat.pop("emissiveFactor", None)
                mat.pop("emissiveTexture", None)
        for key in ("extensionsUsed", "extensionsRequired"):
            if key in gltf:
                gltf[key] = [x for x in gltf[key] if x != "KHR_materials_transmission"]
                if not gltf[key]:
                    del gltf[key]

    new_json = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(new_json) % 4 != 0:
        new_json += b" "

    total_out = 12 + 8 + len(new_json) + 8 + len(new_bin)
    with open(path, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, total_out))
        f.write(struct.pack("<II", len(new_json), 0x4E4F534A))
        f.write(new_json)
        f.write(struct.pack("<II", len(new_bin), 0x004E4942))
        f.write(new_bin)

    return orig_size, os.path.getsize(path), recompressed

def main():
    only = set(sys.argv[1:]) if len(sys.argv) > 1 else None
    files = sorted(f for f in os.listdir(OUT_DIR) if f.endswith(".glb"))
    tot_in = tot_out = 0
    for fn in files:
        vid = fn[:-4]
        if only and vid not in only:
            continue
        p = os.path.join(OUT_DIR, fn)
        a, b, n = compress_glb(p)
        tot_in += a
        tot_out += b
        print(f"  {fn:30s} {a/1024:7.0f} KB -> {b/1024:6.0f} KB  ({(1 - b/max(1,a))*100:4.0f}% saved, {n} imgs)")
    print(f"TOTAL: {tot_in/1048576:.2f} MB -> {tot_out/1048576:.2f} MB ({(1 - tot_out/max(1,tot_in))*100:.1f}% saved)")

if __name__ == "__main__":
    main()
