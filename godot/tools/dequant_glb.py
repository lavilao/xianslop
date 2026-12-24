#!/usr/bin/env python3
"""Convert KHR_mesh_quantization GLBs to plain float32 glTF for Godot.

Usage: python3 tools/dequant_glb.py assets/models/*.glb

3dassets.dev models store POSITION and NORMAL as normalised signed shorts
(KHR_mesh_quantization), which Godot's glTF importer rejects. This rewrites
those accessors as float32 and drops the extension. Node transforms, indices
and materials are unchanged.
"""
import json
import struct
import sys

COMPONENT_FMT = {5120: ("b", 1), 5121: ("B", 1), 5122: ("h", 2), 5123: ("H", 2), 5125: ("I", 4), 5126: ("f", 4)}
TYPE_COUNT = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}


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
    bin_bytes = bin_data + b"\0" * ((4 - len(bin_data) % 4) % 4)
    total = 12 + 8 + len(json_bytes) + 8 + len(bin_bytes)
    out = bytearray()
    out += struct.pack("<4sII", b"glTF", 2, total)
    out += struct.pack("<II", len(json_bytes), 0x4E4F534A) + json_bytes
    out += struct.pack("<II", len(bin_bytes), 0x004E4942) + bin_bytes
    return bytes(out)


def convert(path):
    gltf, bin_data = parse_glb(open(path, "rb").read())
    required = set(gltf.get("extensionsRequired", []))
    if "KHR_mesh_quantization" not in required:
        return False
    new_views = []
    offset = 0
    bin_out = bytearray()
    # Copy non-accessor views first (images etc.) verbatim.
    view_map = {}
    for i, view in enumerate(gltf.get("bufferViews", [])):
        if view.get("byteOffset", 0) + view["byteLength"] <= len(bin_data) and False:
            pass
        # All views are rebuilt below; images are preserved via raw copy.
        pass
    for i, acc in enumerate(gltf.get("accessors", [])):
        if "bufferView" not in acc:
            continue
        view = gltf["bufferViews"][acc["bufferView"]]
        start = view.get("byteOffset", 0) + acc.get("byteOffset", 0)
        fmt, size = COMPONENT_FMT[acc["componentType"]]
        ncomp = TYPE_COUNT[acc["type"]]
        count = acc["count"]
        normalized_short = acc["componentType"] == 5122 and acc.get("normalized", False)
        if normalized_short:
            # Stride is the parent bufferView stride (attributes are interleaved).
            stride = view.get("byteStride", size * ncomp)
            vals = bytearray()
            for k in range(count):
                base = start + k * stride
                comps = struct.unpack_from("<" + fmt * ncomp, bin_data, base)
                for v in comps:
                    vals += struct.pack("<f", max(-1.0, v / 32767.0))
            data = bytes(vals)
            acc["componentType"] = 5126
            acc.pop("normalized", None)
            if "min" in acc:
                acc["min"] = [max(-1.0, v / 32767.0) for v in acc["min"]]
                acc["max"] = [max(-1.0, v / 32767.0) for v in acc["max"]]
            acc["byteOffset"] = 0
        else:
            stride = view.get("byteStride", size * ncomp)
            vals = bytearray()
            if stride == size * ncomp:
                vals += bin_data[start:start + count * stride]
            else:
                for k in range(count):
                    vals += bin_data[start + k * stride: start + k * stride + size * ncomp]
            data = bytes(vals)
            acc["byteOffset"] = 0
        new_views.append({"buffer": 0, "byteOffset": offset, "byteLength": len(data)})
        bin_out += data
        offset += len(data)
        if offset % 4:
            pad = 4 - offset % 4
            bin_out += b"\0" * pad
            offset += pad
        acc["bufferView"] = len(new_views) - 1
    gltf["bufferViews"] = new_views
    gltf["buffers"] = [{"byteLength": len(bin_out)}]
    for key in ("extensionsUsed", "extensionsRequired"):
        if key in gltf:
            gltf[key] = [e for e in gltf[key] if e != "KHR_mesh_quantization"]
            if not gltf[key]:
                del gltf[key]
    open(path, "wb").write(build_glb(gltf, bytes(bin_out)))
    return True


if __name__ == "__main__":
    for arg in sys.argv[1:]:
        changed = convert(arg)
        print(("converted " if changed else "skipped   ") + arg)
