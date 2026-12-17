class_name MeshLib
extends RefCounted
## Procedural low-poly mesh helpers + CC0 GLB model loading / normalising.

static var _mesh_cache: Dictionary = {}
static var _scene_cache: Dictionary = {}
static var _colored_material: StandardMaterial3D


static func colored_material() -> StandardMaterial3D:
	if _colored_material == null:
		_colored_material = StandardMaterial3D.new()
		_colored_material.vertex_color_use_as_albedo = true
		_colored_material.roughness = 0.95
		_colored_material.metallic = 0.0
		_colored_material.cull_mode = BaseMaterial3D.CULL_DISABLED
	return _colored_material


# ---------------------------------------------------------------------------
# GLB model helpers
# ---------------------------------------------------------------------------

static func get_scene(model_name: String) -> PackedScene:
	if not _scene_cache.has(model_name):
		var path := "res://assets/models/%s.glb" % model_name
		if ResourceLoader.exists(path):
			_scene_cache[model_name] = load(path)
		else:
			_scene_cache[model_name] = null
	return _scene_cache[model_name]


static func _collect_meshes(node: Node, out: Array) -> void:
	if node is MeshInstance3D:
		out.append(node)
	for c in node.get_children():
		_collect_meshes(c, out)


static func model_aabb(node: Node3D) -> AABB:
	var meshes: Array = []
	_collect_meshes(node, meshes)
	var result := AABB()
	var first := true
	for mi in meshes:
		var xf := Transform3D.IDENTITY
		var p: Node = mi
		while p != null and p != node:
			if p is Node3D:
				xf = (p as Node3D).transform * xf
			p = p.get_parent()
		var aabb: AABB = xf * (mi as MeshInstance3D).get_aabb()
		if first:
			result = aabb
			first = false
		else:
			result = result.merge(aabb)
	return result


static func tint_meshes(node: Node, tint: Color, emission_energy := 0.0, emission := Color(0, 0, 0)) -> void:
	if node is MeshInstance3D:
		var mi := node as MeshInstance3D
		var mesh := mi.mesh
		if mesh != null:
			for i in mesh.get_surface_count():
				var mat: Material = mi.get_active_material(i)
				if mat is BaseMaterial3D:
					var dup: BaseMaterial3D = mat.duplicate()
					dup.albedo_color = Color(dup.albedo_color.r * tint.r, dup.albedo_color.g * tint.g, dup.albedo_color.b * tint.b, dup.albedo_color.a)
					if emission_energy > 0.0:
						dup.emission_enabled = true
						dup.emission = emission
						dup.emission_energy_multiplier = emission_energy
					mi.set_surface_override_material(i, dup)
	for c in node.get_children():
		tint_meshes(c, tint, emission_energy, emission)


static func set_cast_shadow(node: Node, enabled: bool) -> void:
	if node is GeometryInstance3D:
		(node as GeometryInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if enabled else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	for c in node.get_children():
		set_cast_shadow(c, enabled)


## Instantiate a GLB model, uniformly scaled so its height is `target_height`,
## with its base at y = 0 and centred on the XZ origin.
static func make_prop(model_name: String, target_height: float, tint: Color = Color.WHITE, emission_energy := 0.0, emission := Color(0, 0, 0)) -> Node3D:
	var holder := Node3D.new()
	holder.name = "Prop_" + model_name
	var scene := get_scene(model_name)
	if scene == null:
		push_warning("Missing model: " + model_name)
		return holder
	var inst: Node3D = scene.instantiate()
	holder.add_child(inst)
	var aabb := model_aabb(inst)
	var h: float = maxf(aabb.size.y, 0.001)
	var s := target_height / h
	inst.scale = Vector3(s, s, s)
	var scaled := model_aabb(inst)
	inst.position = Vector3(-(scaled.position.x + scaled.size.x * 0.5), -scaled.position.y, -(scaled.position.z + scaled.size.z * 0.5))
	if tint != Color.WHITE or emission_energy > 0.0:
		tint_meshes(inst, tint, emission_energy, emission)
	holder.set_meta("size", scaled.size)
	return holder


## Instantiate a GLB whose longest horizontal extent becomes `target_length`.
static func make_creature(model_name: String, target_length: float, tint: Color = Color.WHITE, emission_energy := 0.0, emission := Color(0, 0, 0)) -> Node3D:
	var holder := Node3D.new()
	holder.name = "Creature_" + model_name
	var scene := get_scene(model_name)
	if scene == null:
		push_warning("Missing model: " + model_name)
		return holder
	var inst: Node3D = scene.instantiate()
	holder.add_child(inst)
	var aabb := model_aabb(inst)
	var longest: float = maxf(maxf(aabb.size.x, aabb.size.y), maxf(aabb.size.z, 0.001))
	var s := target_length / longest
	inst.scale = Vector3(s, s, s)
	var scaled := model_aabb(inst)
	inst.position = Vector3(-(scaled.position.x + scaled.size.x * 0.5), -(scaled.position.y + scaled.size.y * 0.5), -(scaled.position.z + scaled.size.z * 0.5))
	if tint != Color.WHITE or emission_energy > 0.0:
		tint_meshes(inst, tint, emission_energy, emission)
	holder.set_meta("size", scaled.size)
	return holder


# ---------------------------------------------------------------------------
# SurfaceTool primitives
# ---------------------------------------------------------------------------

static func _add_quad(st: SurfaceTool, a: Vector3, b: Vector3, c: Vector3, d: Vector3, col: Color) -> void:
	for v in [a, b, c, a, c, d]:
		st.set_color(col)
		st.add_vertex(v)


static func _add_cylinder(st: SurfaceTool, y0: float, y1: float, r0: float, r1: float, segs: int, col: Color, xz := Vector2.ZERO) -> void:
	for s in segs:
		var a0 := TAU * float(s) / float(segs)
		var a1 := TAU * float(s + 1) / float(segs)
		var p0 := Vector3(cos(a0) * r0 + xz.x, y0, sin(a0) * r0 + xz.y)
		var p1 := Vector3(cos(a1) * r0 + xz.x, y0, sin(a1) * r0 + xz.y)
		var q0 := Vector3(cos(a0) * r1 + xz.x, y1, sin(a0) * r1 + xz.y)
		var q1 := Vector3(cos(a1) * r1 + xz.x, y1, sin(a1) * r1 + xz.y)
		_add_quad(st, p0, p1, q1, q0, col)
	# cap
	for s in segs:
		var a0 := TAU * float(s) / float(segs)
		var a1 := TAU * float(s + 1) / float(segs)
		st.set_color(col)
		st.add_vertex(Vector3(xz.x, y1, xz.y))
		st.add_vertex(Vector3(cos(a1) * r1 + xz.x, y1, sin(a1) * r1 + xz.y))
		st.add_vertex(Vector3(cos(a0) * r1 + xz.x, y1, sin(a0) * r1 + xz.y))


static func _add_cone(st: SurfaceTool, base_y: float, height: float, radius: float, segs: int, col: Color, xz := Vector2.ZERO) -> void:
	for s in segs:
		var a0 := TAU * float(s) / float(segs)
		var a1 := TAU * float(s + 1) / float(segs)
		var p0 := Vector3(cos(a0) * radius + xz.x, base_y, sin(a0) * radius + xz.y)
		var p1 := Vector3(cos(a1) * radius + xz.x, base_y, sin(a1) * radius + xz.y)
		var tip := Vector3(xz.x, base_y + height, xz.y)
		st.set_color(col)
		st.add_vertex(p0)
		st.add_vertex(p1)
		st.add_vertex(tip)
		st.set_color(col)
		st.add_vertex(Vector3(xz.x, base_y, xz.y))
		st.add_vertex(p0)
		st.add_vertex(p1)


static func _add_blob(st: SurfaceTool, center: Vector3, radius: float, col: Color, rings := 6, segs := 8, squash := Vector3(1, 1, 1), seed_val := 1.0) -> void:
	for r in rings:
		var v0 := PI * float(r) / float(rings) - PI * 0.5
		var v1 := PI * float(r + 1) / float(rings) - PI * 0.5
		for s in segs:
			var u0 := TAU * float(s) / float(segs)
			var u1 := TAU * float(s + 1) / float(segs)
			var p00 := Vector3(cos(v0) * cos(u0), sin(v0), cos(v0) * sin(u0)) * radius * squash + center
			var p01 := Vector3(cos(v0) * cos(u1), sin(v0), cos(v0) * sin(u1)) * radius * squash + center
			var p10 := Vector3(cos(v1) * cos(u0), sin(v1), cos(v1) * sin(u0)) * radius * squash + center
			var p11 := Vector3(cos(v1) * cos(u1), sin(v1), cos(v1) * sin(u1)) * radius * squash + center
			var j := 1.0 + 0.14 * sin(u0 * 3.0 + v0 * 4.0 + seed_val)
			p00 = center + (p00 - center) * j
			p01 = center + (p01 - center) * (1.0 + 0.14 * sin(u1 * 3.0 + v0 * 4.0 + seed_val))
			p10 = center + (p10 - center) * (1.0 + 0.14 * sin(u0 * 3.0 + v1 * 4.0 + seed_val))
			p11 = center + (p11 - center) * (1.0 + 0.14 * sin(u1 * 3.0 + v1 * 4.0 + seed_val))
			_add_quad(st, p00, p10, p11, p01, col)


static func _commit(st: SurfaceTool, key: String) -> ArrayMesh:
	st.generate_normals()
	var mesh := st.commit()
	_mesh_cache[key] = mesh
	return mesh


# ---------------------------------------------------------------------------
# World props
# ---------------------------------------------------------------------------

## Karst pillar, normalised: height 1, base radius ~0.3, vertex colour unused
## (instance colour is supplied by the MultiMesh).
static func spire_mesh() -> ArrayMesh:
	if _mesh_cache.has("spire"):
		return _mesh_cache["spire"]
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var sides := 9
	var profile := [1.0, 0.86, 0.74, 0.66, 0.68, 0.74, 0.78, 0.66, 0.26]
	var rings := profile.size()
	var ring_pts: Array = []
	for r in rings:
		var radius: float = 0.30 * float(profile[r])
		var y := float(r) / float(rings - 1) * 1.06
		if r == rings - 1:
			y = 1.0
		var row: Array = []
		for s in sides:
			var a := TAU * float(s) / float(sides)
			var wob := 1.0 + 0.17 * sin(a * 3.0 + float(r) * 1.7 + 0.6) + 0.08 * sin(a * 5.0 + 2.0 + float(r))
			row.append(Vector3(cos(a) * radius * wob, y, sin(a) * radius * wob))
		ring_pts.append(row)
	for r in rings - 1:
		for s in sides:
			var a0: Vector3 = ring_pts[r][s]
			var a1: Vector3 = ring_pts[r][(s + 1) % sides]
			var b0: Vector3 = ring_pts[r + 1][s]
			var b1: Vector3 = ring_pts[r + 1][(s + 1) % sides]
			_add_quad(st, a0, a1, b1, b0, Color.WHITE)
	for s in sides:
		var a := TAU * float(s) / float(sides)
		var b := TAU * float(s + 1) / float(sides)
		st.set_color(Color.WHITE)
		st.add_vertex(Vector3(0, 1.07, 0))
		st.add_vertex(Vector3(cos(b) * 0.06, 1.0, sin(b) * 0.06))
		st.add_vertex(Vector3(cos(a) * 0.06, 1.0, sin(a) * 0.06))
	return _commit(st, "spire")


## Pine, normalised height 1 (vertex coloured, used with colored_material).
static func pine_mesh() -> ArrayMesh:
	if _mesh_cache.has("pine"):
		return _mesh_cache["pine"]
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var trunk := Color("#3a2a1e")
	var dark := Color("#17352b")
	var mid := Color("#224a3a")
	_add_cylinder(st, 0.0, 0.42, 0.06, 0.04, 6, trunk)
	_add_cone(st, 0.24, 0.34, 0.36, 7, dark)
	_add_cone(st, 0.46, 0.32, 0.29, 7, mid)
	_add_cone(st, 0.68, 0.32, 0.2, 7, dark)
	return _commit(st, "pine")


## Red / gold maple, normalised height 1.
static func maple_mesh() -> ArrayMesh:
	if _mesh_cache.has("maple"):
		return _mesh_cache["maple"]
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	_add_cylinder(st, 0.0, 0.5, 0.07, 0.045, 6, Color("#33221a"))
	_add_cylinder(st, 0.4, 0.62, 0.045, 0.03, 5, Color("#33221a"), Vector2(0.1, 0.02))
	_add_blob(st, Vector3(0.0, 0.72, 0.0), 0.3, Color("#c94a24"), 6, 8, Vector3(1.0, 0.82, 1.0), 0.4)
	_add_blob(st, Vector3(0.18, 0.62, 0.08), 0.2, Color("#e2742c"), 5, 7, Vector3(1.0, 0.8, 1.0), 1.4)
	_add_blob(st, Vector3(-0.16, 0.66, -0.06), 0.19, Color("#9c2f1f"), 5, 7, Vector3(1.0, 0.8, 1.0), 2.2)
	return _commit(st, "maple")


## Spirit blossom tree (pale jade-pink canopy) for the Spiritual Mountain.
static func blossom_mesh() -> ArrayMesh:
	if _mesh_cache.has("blossom"):
		return _mesh_cache["blossom"]
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	_add_cylinder(st, 0.0, 0.55, 0.065, 0.04, 6, Color("#3c2b28"))
	_add_cylinder(st, 0.42, 0.66, 0.04, 0.028, 5, Color("#3c2b28"), Vector2(-0.12, 0.04))
	_add_blob(st, Vector3(0.0, 0.74, 0.0), 0.3, Color("#cf7f9c"), 6, 8, Vector3(1.05, 0.78, 1.05), 0.7)
	_add_blob(st, Vector3(0.2, 0.64, 0.06), 0.2, Color("#e8b3c8"), 5, 7, Vector3(1.0, 0.8, 1.0), 1.9)
	_add_blob(st, Vector3(-0.18, 0.68, -0.04), 0.18, Color("#b25f83"), 5, 7, Vector3(1.0, 0.8, 1.0), 2.7)
	return _commit(st, "blossom")


## Dead, grey tree for Xuan Abyss.
static func dead_tree_mesh() -> ArrayMesh:
	if _mesh_cache.has("dead_tree"):
		return _mesh_cache["dead_tree"]
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var bark := Color("#3a3448")
	_add_cylinder(st, 0.0, 0.7, 0.07, 0.03, 6, bark)
	_add_cylinder(st, 0.45, 0.86, 0.035, 0.012, 5, bark, Vector2(0.16, 0.05))
	_add_cylinder(st, 0.5, 0.82, 0.03, 0.012, 5, bark, Vector2(-0.14, -0.06))
	_add_cylinder(st, 0.62, 0.96, 0.025, 0.008, 5, bark, Vector2(0.02, 0.12))
	return _commit(st, "dead_tree")


## Golden immortal tree (jade-gold crown).
static func gold_tree_mesh() -> ArrayMesh:
	if _mesh_cache.has("gold_tree"):
		return _mesh_cache["gold_tree"]
	var st = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	_add_cylinder(st, 0.0, 0.55, 0.07, 0.045, 6, Color("#4a3626"))
	_add_blob(st, Vector3(0.0, 0.72, 0.0), 0.3, Color("#e8b84a"), 6, 8, Vector3(1.0, 0.85, 1.0), 0.5)
	_add_blob(st, Vector3(0.2, 0.64, 0.05), 0.2, Color("#f6d67e"), 5, 7, Vector3(1.0, 0.82, 1.0), 1.6)
	_add_blob(st, Vector3(-0.18, 0.67, -0.05), 0.19, Color("#c4912f"), 5, 7, Vector3(1.0, 0.82, 1.0), 2.5)
	return _commit(st, "gold_tree")


## Rock, normalised roughly 1 unit wide.
static func rock_mesh() -> ArrayMesh:
	if _mesh_cache.has("rock"):
		return _mesh_cache["rock"]
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	_add_blob(st, Vector3(0, 0.42, 0), 0.5, Color("#8a8274"), 6, 8, Vector3(1.0, 0.78, 0.9), 0.6)
	return _commit(st, "rock")


## Shrine stele (stone marker), normalised height 1. Simple mossy stone.
static func shrine_mesh() -> ArrayMesh:
	if _mesh_cache.has("shrine"):
		return _mesh_cache["shrine"]
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var stone := Color("#8d8878")
	var dark := Color("#5c5850")
	_add_cylinder(st, 0.0, 0.08, 0.24, 0.2, 6, dark)
	_add_cylinder(st, 0.08, 0.14, 0.18, 0.16, 6, stone)
	# stele slab: narrow box
	var w := 0.1
	var d := 0.045
	var y0 := 0.14
	var y1 := 0.72
	var pts := [Vector3(-w, y0, -d), Vector3(w, y0, -d), Vector3(w, y0, d), Vector3(-w, y0, d),
		Vector3(-w * 0.8, y1, -d), Vector3(w * 0.8, y1, -d), Vector3(w * 0.8, y1, d), Vector3(-w * 0.8, y1, d)]
	for f in [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7], [3, 2, 1, 0]]:
		_add_quad(st, pts[f[0]], pts[f[1]], pts[f[2]], pts[f[3]], stone)
	# little cap roof
	_add_cone(st, y1, 0.14, 0.16, 4, Color("#3d5a55"))
	# base plinth steps
	_add_cylinder(st, 0.0, 0.03, 0.34, 0.34, 6, Color("#6e6a60"))
	return _commit(st, "shrine")


## Giant fallen sword (Xuan battlefield landmark), normalised length 1 along +Y.
static func giant_sword_mesh() -> ArrayMesh:
	if _mesh_cache.has("sword"):
		return _mesh_cache["sword"]
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var steel := Color("#56607a")
	var dark := Color("#2b3044")
	var guard := Color("#8a7a4a")
	# blade: long tapered 4-sided prism
	var w := 0.035
	_add_cylinder(st, 0.22, 0.86, w, w * 0.8, 4, steel)
	_add_cone(st, 0.86, 0.14, w * 0.8, 4, steel)
	_add_cylinder(st, 0.17, 0.22, 0.11, 0.11, 4, guard)
	_add_cylinder(st, 0.0, 0.17, 0.014, 0.014, 5, dark)
	_add_blob(st, Vector3(0, 0.0, 0), 0.03, guard, 4, 5)
	return _commit(st, "sword")


## Inverted floating-island rock, normalised: top radius ~1 at y = 0, hangs to y = -1.
static func island_mesh() -> ArrayMesh:
	if _mesh_cache.has("island"):
		return _mesh_cache["island"]
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var sides := 12
	var layers := [0.0, -0.1, -0.32, -0.6, -1.0]
	var radii := [1.0, 0.94, 0.7, 0.4, 0.06]
	var col_top := Color("#7d7060")
	var col_low := Color("#3c3546")
	for l in layers.size() - 1:
		for s in sides:
			var a0 := TAU * float(s) / float(sides)
			var a1 := TAU * float(s + 1) / float(sides)
			var wob0 := 1.0 + 0.14 * sin(a0 * 4.0 + float(l))
			var wob1 := 1.0 + 0.14 * sin(a1 * 4.0 + float(l))
			var ra: float = radii[l]
			var rb: float = radii[l + 1]
			var p0 := Vector3(cos(a0) * ra * wob0, layers[l], sin(a0) * ra * wob0)
			var p1 := Vector3(cos(a1) * ra * wob1, layers[l], sin(a1) * ra * wob1)
			var q0 := Vector3(cos(a0) * rb * wob0, layers[l + 1], sin(a0) * rb * wob0)
			var q1 := Vector3(cos(a1) * rb * wob1, layers[l + 1], sin(a1) * rb * wob1)
			var c: Color = col_top.lerp(col_low, float(l) / float(layers.size() - 1))
			_add_quad(st, p0, p1, q1, q0, c)
	# grassy top fan
	for s in sides:
		var a0 := TAU * float(s) / float(sides)
		var a1 := TAU * float(s + 1) / float(sides)
		st.set_color(Color("#7c8a5e"))
		st.add_vertex(Vector3(0, 0.04, 0))
		st.add_vertex(Vector3(cos(a1) * 0.97, 0.0, sin(a1) * 0.97))
		st.add_vertex(Vector3(cos(a0) * 0.97, 0.0, sin(a0) * 0.97))
	return _commit(st, "island")


## Cloud-Top Palace massif: a tapered karst mountain, normalised height 1, base radius ~0.42.
static func massif_mesh() -> ArrayMesh:
	if _mesh_cache.has("massif"):
		return _mesh_cache["massif"]
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var sides := 14
	var layers := [0.0, 0.12, 0.3, 0.5, 0.68, 0.84, 0.94, 1.0]
	var radii := [0.52, 0.44, 0.4, 0.37, 0.34, 0.3, 0.24, 0.12]
	var col_lo := Color("#4d5a52")
	var col_hi := Color("#6f7d6a")
	for l in layers.size() - 1:
		for s in sides:
			var a0 := TAU * float(s) / float(sides)
			var a1 := TAU * float(s + 1) / float(sides)
			var w0 := 1.0 + 0.16 * sin(a0 * 3.0 + float(l) * 1.3) + 0.1 * sin(a0 * 7.0 + 1.0)
			var w1 := 1.0 + 0.16 * sin(a1 * 3.0 + float(l) * 1.3) + 0.1 * sin(a1 * 7.0 + 1.0)
			var p0 := Vector3(cos(a0) * radii[l] * w0, layers[l], sin(a0) * radii[l] * w0)
			var p1 := Vector3(cos(a1) * radii[l] * w1, layers[l], sin(a1) * radii[l] * w1)
			var q0 := Vector3(cos(a0) * radii[l + 1] * w0, layers[l + 1], sin(a0) * radii[l + 1] * w0)
			var q1 := Vector3(cos(a1) * radii[l + 1] * w1, layers[l + 1], sin(a1) * radii[l + 1] * w1)
			_add_quad(st, p0, p1, q1, q0, col_lo.lerp(col_hi, float(l) / float(layers.size() - 1)))
	# flat summit
	for s in sides:
		var a0 := TAU * float(s) / float(sides)
		var a1 := TAU * float(s + 1) / float(sides)
		st.set_color(col_hi)
		st.add_vertex(Vector3(0, 1.0, 0))
		st.add_vertex(Vector3(cos(a1) * 0.13, 1.0, sin(a1) * 0.13))
		st.add_vertex(Vector3(cos(a0) * 0.13, 1.0, sin(a0) * 0.13))
	return _commit(st, "massif")


## Updraft qi column: thin twisted ribbon-like double helix, normalised height 1.
static func updraft_mesh() -> ArrayMesh:
	if _mesh_cache.has("updraft"):
		return _mesh_cache["updraft"]
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var segs := 26
	for strand in 3:
		var phase := float(strand) * TAU / 3.0
		for i in segs:
			var u0 := float(i) / float(segs)
			var u1 := float(i + 1) / float(segs)
			var ang0 := u0 * 9.0 + phase
			var ang1 := u1 * 9.0 + phase
			var r0 := 0.16 + 0.12 * sin(u0 * PI)
			var r1 := 0.16 + 0.12 * sin(u1 * PI)
			var p0 := Vector3(cos(ang0) * r0, u0, sin(ang0) * r0)
			var p1 := Vector3(cos(ang1) * r1, u1, sin(ang1) * r1)
			var w := 0.03
			var c := Color.WHITE
			_add_quad(st, p0 + Vector3(-w, 0, 0), p0 + Vector3(w, 0, 0), p1 + Vector3(w, 0, 0), p1 + Vector3(-w, 0, 0), c)
	return _commit(st, "updraft")
