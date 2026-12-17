#!/usr/bin/env python3
"""Downscale embedded textures inside GLB files to keep the Godot build light.

Usage: python3 tools/shrink_glb.py assets/models/*.glb
The mesh data is untouched; only image buffer views are re-encoded as JPEG/PNG.
"""
import io
import json
import struct
import sys

from PIL import Image

MAX_BY_USAGE = {"base": 512, "normal": 256, "mr": 128, "other": 128}


def parse_glb(data):
    magic, version, length = struct.unpack_from("<4sII", data, 0)
    assert magic == b"glTF" and version == 2
    offset = 12
    chunks = []
    while offset < length:
        clen, ctype = struct.unpack_from("<II", data, offset)
        chunks.append((ctype, data[offset + 8: offset + 8 + clen]))
        offset += 8 + clen
    return json.loads(chunks[0][1].decode("utf-8")), chunks[1][1]


def build_glb(gltf, bin_data):
    json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    json_bytes += b" " * ((4 - len(json_bytes) % 4) % 4)
    bin_data += b"\x00" * ((4 - len(bin_data) % 4) % 4)
    total = 12 + 8 + len(json_bytes) + 8 + len(bin_data)
    out = bytearray()
    out += struct.pack("<4sII", b"glTF", 2, total)
    out += struct.pack("<II", len(json_bytes), 0x4E4F534A) + json_bytes
    out += struct.pack("<II", len(bin_data), 0x004E4942) + bin_data
    return bytes(out)


def usage_for_texture(gltf, tex_index):
    uses = set()
    for mat in gltf.get("materials", []):
        pbr = mat.get("pbrMetallicRoughness", {})
        if pbr.get("baseColorTexture", {}).get("index") == tex_index:
            uses.add("base")
        if pbr.get("metallicRoughnessTexture", {}).get("index") == tex_index:
            uses.add("mr")
        if mat.get("normalTexture", {}).get("index") == tex_index:
            uses.add("normal")
        if mat.get("occlusionTexture", {}).get("index") == tex_index:
            uses.add("mr")
        if mat.get("emissiveTexture", {}).get("index") == tex_index:
            uses.add("base")
    return uses


def shrink(path, verbose=True):
    with open(path, "rb") as f:
        raw = f.read()
    before = len(raw)
    gltf, bin_data = parse_glb(raw)
    images = gltf.get("images", [])
    textures = gltf.get("textures", [])
    if not images:
        return
    view_by_image = {}
    for ti, tex in enumerate(textures):
        src = tex.get("source")
        if src is not None:
            view_by_image.setdefault(src, set()).update(usage_for_texture(gltf, ti))
    new_bin = bytearray(bin_data)
    views = gltf.setdefault("bufferViews", [])
    changed = 0
    for ii, img in enumerate(images):
        if "bufferView" not in img:
            continue
        bv = views[img["bufferView"]]
        start = bv.get("byteOffset", 0)
        blob = bin_data[start:start + bv["byteLength"]]
        try:
            pil = Image.open(io.BytesIO(blob))
        except Exception as exc:  # pragma: no cover
            print("  skip", ii, exc)
            continue
        uses = view_by_image.get(ii, set())
        if "normal" in uses and len(uses) == 1:
            usage = "normal"
        elif "base" in uses:
            usage = "base"
        elif "mr" in uses:
            usage = "mr"
        else:
            usage = "other"
        max_size = MAX_BY_USAGE[usage]
        w, h = pil.size
        if max(w, h) > max_size:
            scale = max_size / float(max(w, h))
            pil = pil.resize((max(1, int(w * scale)), max(1, int(h * scale))), Image.LANCZOS)
        buf = io.BytesIO()
        has_alpha = pil.mode in ("RGBA", "LA") and pil.getextrema()[-1][0] < 250
        if has_alpha and usage == "base":
            pil.save(buf, format="PNG", optimize=True)
            mime = "image/png"
        else:
            pil.convert("RGB").save(buf, format="JPEG", quality=80, optimize=True)
            mime = "image/jpeg"
        out_bytes = buf.getvalue()
        while len(new_bin) % 4:
            new_bin.append(0)
        new_view = {"buffer": 0, "byteOffset": len(new_bin), "byteLength": len(out_bytes)}
        new_bin += out_bytes
        views.append(new_view)
        img["bufferView"] = len(views) - 1
        img["mimeType"] = mime
        changed += 1
    if changed:
        gltf["buffers"][0]["byteLength"] = len(new_bin)
        out = build_glb(gltf, bytes(new_bin))
        with open(path, "wb") as f:
            f.write(out)
        if verbose:
            print("%-30s %6.2f MB -> %5.2f MB (%d images)" % (path.split("/")[-1], before / 1e6, len(out) / 1e6, changed))


if __name__ == "__main__":
    for p in sys.argv[1:]:
        shrink(p)
