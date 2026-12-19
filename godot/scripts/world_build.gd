class_name WorldBuild
extends RefCounted
## Builds the whole static world for Soulstream: Five Realms in Godot.
## Terrain, karst spires, vegetation, CC0 landmark architecture, the distant
## Cloud-Top Palace, relic shrines, spirit updrafts and the valley mist.

const DX_COLS: Array = [-74.0, -62.0, -52.0, -44.0, -37.0, -31.0, -26.0, -22.0, -18.0, -14.0, -10.0, -6.0, 0.0,
	6.0, 10.0, 14.0, 18.0, 22.0, 26.0, 31.0, 37.0, 44.0, 52.0, 62.0, 74.0]
const Z_STEP := 4.0
const Z_TOP := 560.0
const Z_BOTTOM := -860.0


static func build(root: Node3D) -> Dictionary:
	var out: Dictionary = {}
	out["root"] = root
	_build_terrain(root)
	_build_spires(root)
	_build_vegetation(root)
	out["landmarks"] = _build_landmarks(root)
	out["qilin_rest"] = (out["landmarks"] as Dictionary).get("qilin_rest", Vector3.ZERO)
	_build_cloud_palace(root, out)
	_build_shrines(root, out)
	_build_updrafts(root, out)
	_build_mist(root, out)
	out["pocket_lanterns"] = _build_pockets(root)
	return out


static func _ground_pt(z: float, dx: float) -> Vector3:
	var x: float = WorldData.path_center_x(z) + dx
	return Vector3(x, WorldData.ground_height_at(x, z), z)


static func _noise_field(x: float, z: float) -> float:
	var v := sin(x * 0.13 + 1.3) * cos(z * 0.11 - 0.7) * 0.5 + 0.5
	v += sin(x * 0.31 - z * 0.27) * 0.16 + cos(x * 0.05 + z * 0.045) * 0.18
	return clampf(v, 0.0, 1.0)


# ---------------------------------------------------------------------------
# Terrain
# ---------------------------------------------------------------------------

static func _build_terrain(root: Node3D) -> void:
	var rows := int((Z_TOP - Z_BOTTOM) / Z_STEP) + 1
	var cols: int = DX_COLS.size()
	var verts := PackedVector3Array()
	var normals := PackedVector3Array()
	var colors := PackedColorArray()
	verts.resize(rows * cols)
	normals.resize(rows * cols)
	colors.resize(rows * cols)

	for r in rows:
		var z: float = Z_TOP - float(r) * Z_STEP
		var cx := WorldData.path_center_x(z)
		var blend: Dictionary = WorldData.get_realm_blend_at_z(z)
		var cfg_a: Dictionary = blend["a"]
		var cfg_b: Dictionary = blend["b"]
		var bt: float = blend["t"]
		for c in cols:
			var dx: float = DX_COLS[c]
			var x: float = cx + dx
			var y := WorldData.ground_height_at(x, z)
			var idx := r * cols + c
			verts[idx] = Vector3(x, y, z)
			var e := 1.5
			var hl := WorldData.ground_height_at(x - e, z)
			var hr := WorldData.ground_height_at(x + e, z)
			var hd := WorldData.ground_height_at(x, z - e)
			var hu := WorldData.ground_height_at(x, z + e)
			normals[idx] = Vector3(hl - hr, 2.0 * e, hd - hu).normalized()

			var na := _noise_field(x, z)
			var col: Color = (cfg_a["ground_a"] as Color).lerp(cfg_a["ground_b"], na)
			if bt > 0.0:
				var nb := _noise_field(x + 37.0, z - 19.0)
				var c2: Color = (cfg_b["ground_a"] as Color).lerp(cfg_b["ground_b"], nb)
				col = col.lerp(c2, bt)
			var off := absf(dx)
			if off > 24.0:
				var rock: Color = cfg_a["rock_color"] if bt < 0.5 else cfg_b["rock_color"]
				col = col.lerp(rock, clampf((off - 24.0) / 44.0, 0.0, 0.75))
			if z < -4.0 and z > -276.0 and off > 14.5:
				col = col.darkened(0.42)
			if z < -286.0 and z > -556.0 and off > 15.0:
				col = col.darkened(0.45)
			colors[idx] = col

	var indices := PackedInt32Array()
	indices.resize((rows - 1) * (cols - 1) * 6)
	var w := 0
	for r in rows - 1:
		for c in cols - 1:
			var a := r * cols + c
			var b := a + 1
			var d := a + cols
			var dd := d + 1
			indices[w] = a; indices[w + 1] = b; indices[w + 2] = d
			indices[w + 3] = b; indices[w + 4] = dd; indices[w + 5] = d
			w += 6

	var arrays: Array = []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = verts
	arrays[Mesh.ARRAY_NORMAL] = normals
	arrays[Mesh.ARRAY_COLOR] = colors
	arrays[Mesh.ARRAY_INDEX] = indices
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	var mat := ShaderMaterial.new()
	mat.shader = load("res://shaders/terrain.gdshader")
	var mi := MeshInstance3D.new()
	mi.name = "Terrain"
	mi.mesh = mesh
	mi.material_override = mat
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	root.add_child(mi)


# ---------------------------------------------------------------------------
# Karst spires, far peaks, rocks
# ---------------------------------------------------------------------------

static func _skip_scatter(x: float, z: float, road_clear: float) -> bool:
	var cx := WorldData.path_center_x(z)
	var off := absf(x - cx)
	if off < road_clear:
		return true
	if WorldData.is_vignette_clear(x, z):
		return true
	if WorldData.is_on_spur(x, z, 6.0):
		return true
	# Keep the open pockets clear so their own places read clearly.
	for p in WorldData.OPEN_POCKETS:
		if signf(x - cx) == float(p["side"]) and off < float(p["half_width"]) + 2.0 and absf(z - float(p["z"])) < float(p["z_half"]) + 2.0:
			return true
	var cp := WorldData.CLOUD_PALACE
	if Vector2(x - float(cp["x"]), z - float(cp["z"])).length() < 44.0:
		return true
	return false


static func _build_spires(root: Node3D) -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 20261217
	var instances: Array = []
	var far_instances: Array = []

	var z := 548.0
	while z > -842.0:
		var realm_idx := WorldData.get_realm_index_at_z(z)
		var cfg: Dictionary = WorldData.REALMS[realm_idx]
		var rock: Color = cfg["rock_color"]
		if realm_idx == 3:
			z -= 16.0
			continue
		var count := 2
		for c in count:
			var side: float = -1.0 if rng.randf() < 0.5 else 1.0
			var dist: float = 34.0 + rng.randf() * 80.0
			var x: float = WorldData.path_center_x(z) + side * dist
			var zz: float = z + rng.randf_range(-7.0, 7.0)
			if _skip_scatter(x, zz, 22.0):
				continue
			var base_y := WorldData.ground_height_at(x, zz)
			var tall_factor := 1.0
			if realm_idx == 2:
				tall_factor = 1.25
			elif realm_idx == 4:
				tall_factor = 1.1
			var h: float = rng.randf_range(22.0, 50.0) * tall_factor
			if dist > 72.0:
				h *= 1.45
			var radius: float = h * rng.randf_range(0.30, 0.42)
			var col: Color = rock.lerp(Color(0.36, 0.45, 0.33), 0.18 if realm_idx < 2 else 0.0)
			var lum := rng.randf_range(0.82, 1.18)
			col = Color(col.r * lum, col.g * lum, col.b * lum)
			var basis := Basis(Vector3.UP, rng.randf() * TAU).scaled(Vector3(radius, h, radius))
			instances.append({"xf": Transform3D(basis, Vector3(x, base_y - 1.5, zz)), "col": col})
		z -= 13.0

	# Far hazy peaks (bigger silhouettes at the edge of the world).
	var fz := 560.0
	while fz > -850.0:
		for side in [-1.0, 1.0]:
			var x2: float = WorldData.path_center_x(fz) + side * rng.randf_range(110.0, 250.0)
			var zz2: float = fz + rng.randf_range(-20.0, 20.0)
			var base2 := WorldData.base_elevation_at_z(zz2) - 4.0
			var h2: float = rng.randf_range(80.0, 185.0)
			var r2: float = h2 * rng.randf_range(0.24, 0.34)
			var idx := WorldData.get_realm_index_at_z(zz2)
			var rc: Color = WorldData.REALMS[idx]["rock_color"]
			var lum2 := rng.randf_range(0.78, 1.05)
			var col2 := Color(rc.r * lum2, rc.g * lum2, rc.b * lum2)
			var basis2 := Basis(Vector3.UP, rng.randf() * TAU).scaled(Vector3(r2, h2, r2))
			far_instances.append({"xf": Transform3D(basis2, Vector3(x2, base2, zz2)), "col": col2})
		fz -= 22.0

	_add_multimesh(root, "Spires", MeshLib.spire_mesh(), instances, "res://shaders/spire.gdshader", 0.0)
	_add_multimesh(root, "FarPeaks", MeshLib.spire_mesh(), far_instances, "res://shaders/spire.gdshader", 0.0)

	# Scattered boulders near the road.
	var rocks: Array = []
	var rz := 548.0
	while rz > -840.0:
		for k in 2:
			var side3: float = -1.0 if rng.randf() < 0.5 else 1.0
			var dx3: float = rng.randf_range(11.0, 34.0)
			var x3: float = WorldData.path_center_x(rz) + side3 * dx3
			var z3: float = rz + rng.randf_range(-6.0, 6.0)
			if _skip_scatter(x3, z3, 10.0):
				continue
			var s: float = rng.randf_range(0.9, 2.8)
			var idx3 := WorldData.get_realm_index_at_z(z3)
			var rc3: Color = WorldData.REALMS[idx3]["rock_color"].lightened(0.12)
			rocks.append({
				"xf": Transform3D(Basis(Vector3.UP, rng.randf() * TAU).scaled(Vector3(s, s * rng.randf_range(0.6, 1.0), s)),
					Vector3(x3, WorldData.ground_height_at(x3, z3) - s * 0.18, z3)),
				"col": rc3,
			})
		rz -= 9.0
	_add_multimesh(root, "Rocks", MeshLib.rock_mesh(), rocks, "res://shaders/spire.gdshader", 0.0)


static func _add_multimesh(parent: Node3D, node_name: String, mesh: Mesh, instances: Array, shader_path: String, shadow_range: float) -> MultiMeshInstance3D:
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.use_colors = true
	mm.mesh = mesh
	mm.instance_count = instances.size()
	for i in instances.size():
		mm.set_instance_transform(i, instances[i]["xf"])
		mm.set_instance_color(i, instances[i]["col"])
	var mmi := MultiMeshInstance3D.new()
	mmi.name = node_name
	mmi.multimesh = mm
	if shader_path != "":
		var mat := ShaderMaterial.new()
		mat.shader = load(shader_path)
		mmi.material_override = mat
	else:
		mmi.material_override = MeshLib.colored_material()
	mmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(mmi)
	return mmi


# ---------------------------------------------------------------------------
# Procedural vegetation
# ---------------------------------------------------------------------------

static func _build_vegetation(root: Node3D) -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 77123
	var sets: Dictionary = {"pine": [], "maple": [], "blossom": [], "dead_tree": [], "gold_tree": []}
	var z := 552.0
	while z > -845.0:
		var realm_idx := WorldData.get_realm_index_at_z(z)
		for side in [-1.0, 1.0]:
			if rng.randf() > 0.78:
				continue
			var dx: float = rng.randf_range(11.5, 40.0)
			var x: float = WorldData.path_center_x(z) + side * dx
			var zz: float = z + rng.randf_range(-4.0, 4.0)
			if _skip_scatter(x, zz, 10.5):
				continue
			var y := WorldData.ground_height_at(x, zz)
			if y < WorldData.base_elevation_at_z(zz) - 8.0:
				continue
			var kind := "pine"
			var h := rng.randf_range(5.0, 9.5)
			if realm_idx == 0:
				kind = "maple" if rng.randf() < 0.45 else "pine"
				h = rng.randf_range(4.5, 8.0)
			elif realm_idx == 1:
				var r := rng.randf()
				kind = "blossom" if r < 0.3 else "pine"
				h = rng.randf_range(5.5, 10.0)
			elif realm_idx == 2:
				kind = "dead_tree"
				h = rng.randf_range(4.5, 8.5)
			elif realm_idx == 3:
				kind = "gold_tree" if rng.randf() < 0.35 else "pine"
				h = rng.randf_range(4.0, 7.0)
			else:
				kind = "gold_tree" if rng.randf() < 0.55 else "blossom"
				h = rng.randf_range(5.0, 8.5)
			var w: float = h * rng.randf_range(0.82, 1.12)
			sets[kind].append({
				"xf": Transform3D(Basis(Vector3.UP, rng.randf() * TAU).scaled(Vector3(w, h, w)), Vector3(x, y - 0.25, zz)),
				"col": Color(1, 1, 1),
			})
		z -= 5.0

	_add_multimesh(root, "Pines", MeshLib.pine_mesh(), sets["pine"], "", 0.0)
	_add_multimesh(root, "Maples", MeshLib.maple_mesh(), sets["maple"], "", 0.0)
	_add_multimesh(root, "Blossoms", MeshLib.blossom_mesh(), sets["blossom"], "", 0.0)
	_add_multimesh(root, "DeadTrees", MeshLib.dead_tree_mesh(), sets["dead_tree"], "", 0.0)
	_add_multimesh(root, "GoldTrees", MeshLib.gold_tree_mesh(), sets["gold_tree"], "", 0.0)

	# Floating islands adrift in the Immortal void.
	var islands: Array = []
	for i in 16:
		var iz: float = -300.0 - float(i) * 15.5 - rng.randf_range(0.0, 6.0)
		var side: float = -1.0 if i % 2 == 0 else 1.0
		var dx: float = rng.randf_range(24.0, 66.0)
		var ix: float = WorldData.path_center_x(iz) + side * dx
		var iy: float = WorldData.base_elevation_at_z(iz) + rng.randf_range(4.0, 26.0)
		var s: float = rng.randf_range(4.0, 10.0)
		var col: Color = Color("#4a4160").lerp(Color("#7a6a58"), rng.randf() * 0.5)
		islands.append({
			"xf": Transform3D(Basis(Vector3.UP, rng.randf() * TAU).scaled(Vector3(s, s * rng.randf_range(0.9, 1.8), s)), Vector3(ix, iy, iz)),
			"col": col,
		})
	_add_multimesh(root, "VoidIslands", MeshLib.island_mesh(), islands, "res://shaders/spire.gdshader", 0.0)


# ---------------------------------------------------------------------------
# Imported CC0 architecture & props
# ---------------------------------------------------------------------------

static func _set_visibility_range(node: Node, dist: float) -> void:
	if dist <= 0.0:
		return
	if node is GeometryInstance3D:
		var gi := node as GeometryInstance3D
		gi.visibility_range_end = dist
		gi.visibility_range_end_margin = 24.0
		gi.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_DISABLED
	for c in node.get_children():
		_set_visibility_range(c, dist)


static func _prop(parent: Node3D, model: String, height: float, pos: Vector3, rot_deg: float = 0.0, opts: Dictionary = {}) -> Node3D:
	var tint: Color = opts.get("tint", Color.WHITE)
	var em_energy: float = opts.get("emission_energy", 0.0)
	var em: Color = opts.get("emission", Color(0, 0, 0))
	var holder := MeshLib.make_prop(model, height, tint, em_energy, em)
	holder.position = pos + Vector3(0, float(opts.get("sink", 0.0)), 0)
	holder.rotation_degrees = Vector3(float(opts.get("tilt_x", 0.0)), rot_deg, float(opts.get("tilt_z", 0.0)))
	MeshLib.set_cast_shadow(holder, bool(opts.get("shadow", false)))
	_set_visibility_range(holder, float(opts.get("vis", 320.0)))
	parent.add_child(holder)
	return holder


static func _build_landmarks(root: Node3D) -> Dictionary:
	var lm := Node3D.new()
	lm.name = "Landmarks"
	root.add_child(lm)
	var out: Dictionary = {"root": lm, "slash_swords": [], "astrolabe": [], "lanterns": []}

	# ---- Mortal Valley -----------------------------------------------------
	# Village entrance archway (paifang) spanning the road just ahead of spawn.
	_prop(lm, "chinese-paifang-archway", 10.5, _ground_pt(526.0, 0.0), 0.0, {"sink": -0.2, "vis": 260.0, "shadow": true})
	# Village houses on the western side of the road.
	var house_spots := [[504.0, -15.5, 5.6, 78.0], [494.0, -16.5, 6.2, 96.0], [483.0, -14.8, 5.4, 70.0], [472.0, -16.0, 5.8, 88.0], [460.0, -15.2, 5.2, 104.0], [449.0, 23.0, 5.6, -86.0]]
	for hs in house_spots:
		_prop(lm, "ancient-chinese-house", hs[2], _ground_pt(hs[0], hs[1]), hs[3], {"sink": -0.15, "vis": 250.0})
	# Roadside lanterns through the mortal valley.
	for lz in [538.0, 512.0, 486.0, 458.0, 430.0, 400.0, 368.0, 334.0, 300.0]:
		var side := 1.0 if int(lz) % 4 == 0 else -1.0
		var p := _ground_pt(lz, side * 7.4)
		_prop(lm, "iron-lantern", 3.0, p, 0.0, {"vis": 170.0})
	# The old wutong grove with cherry trees where the Fenghuang roosts.
	var grove_point := WorldData.fenghuang_grove(WorldData.get_sky_habitat("wutong-fenghuang"))
	for i in 5:
		var ang := float(i) / 5.0 * TAU + 0.4
		var gx := grove_point.x + cos(ang) * (5.0 + i * 1.2)
		var gz := grove_point.z + sin(ang) * (5.0 + i * 1.2)
		_prop(lm, "cherry-blossom-tree", 9.5 + float(i % 3) * 1.6, Vector3(gx, WorldData.ground_height_at(gx, gz), gz), i * 47.0, {"vis": 300.0})
	# Ancient wall ruin on the eastern ridge.
	_prop(lm, "great-wall-section", 12.0, _ground_pt(388.0, 58.0), 66.0, {"vis": 380.0, "sink": -0.5})
	# Fallen terracotta guardians near the old battlefield.
	_prop(lm, "terracotta-warrior-statue", 3.6, _ground_pt(308.0, -13.0), 130.0, {"vis": 200.0})
	_prop(lm, "terracotta-warrior-statue", 3.2, _ground_pt(297.0, 14.5), -40.0, {"vis": 200.0, "tilt_z": 9.0})

	# ---- Spiritual Mountain ------------------------------------------------
	_prop(lm, "chinese-temple-pavilion", 10.5, _ground_pt(152.0, -23.0), 84.0, {"sink": -0.4, "vis": 320.0})
	_prop(lm, "chinese-garden-pavilion", 6.4, _ground_pt(236.0, 19.0), 18.0, {"sink": -0.2, "vis": 260.0})
	_prop(lm, "chinese-pagoda", 24.0, _ground_pt(84.0, 27.0), 12.0, {"sink": -0.4, "vis": 360.0})
	_prop(lm, "chinese-buddhist-temple", 11.0, _ground_pt(36.0, -25.0), 96.0, {"sink": -0.4, "vis": 300.0})
	for lz2 in [262.0, 205.0, 150.0, 96.0, 52.0, 12.0]:
		var side2 := 1.0 if int(lz2) % 2 == 0 else -1.0
		_prop(lm, "iron-lantern", 3.0, _ground_pt(lz2, side2 * 7.4), 0.0, {"vis": 170.0})

	# ---- Xuan Abyss & Underworld ------------------------------------------
	_prop(lm, "chinese-paifang-archway", 11.5, _ground_pt(-38.0, 0.0), 0.0,
		{"sink": -0.2, "vis": 260.0, "tint": Color(0.62, 0.6, 0.82)})
	_prop(lm, "chinese-pagoda", 27.0, _ground_pt(-112.0, 29.0), 22.0,
		{"sink": -0.4, "vis": 340.0, "tint": Color(0.5, 0.5, 0.74), "tilt_z": 5.0})
	_prop(lm, "chinese-garden-pavilion", 6.5, _ground_pt(-190.0, -20.0), 64.0,
		{"sink": -0.2, "vis": 260.0, "tint": Color(0.58, 0.56, 0.8)})
	# Giant swords of the ancient battlefield (procedural, Xuan only).
	var sword_mat := MeshLib.colored_material()
	var sword_defs := [[-34.0, 16.0, 22.0, 14.0, 6.0], [-52.0, -19.0, 30.0, -18.0, -8.0], [-84.0, 21.0, 26.0, 22.0, 4.0],
		[-124.0, -24.0, 34.0, -10.0, 10.0], [-158.0, 18.0, 24.0, 28.0, -6.0], [-206.0, -21.0, 30.0, 12.0, 9.0],
		[-232.0, 24.0, 28.0, -24.0, 3.0]]
	for sd in sword_defs:
		var sp := _ground_pt(sd[0], sd[1])
		sp.y = WorldData.base_elevation_at_z(sd[0]) - 1.0
		var smi := MeshInstance3D.new()
		smi.mesh = MeshLib.giant_sword_mesh()
		smi.material_override = sword_mat
		smi.position = sp
		smi.rotation_degrees = Vector3(sd[4], sd[3], sd[2])
		smi.scale = Vector3(sd[2], sd[2], sd[2])
		smi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		lm.add_child(smi)
		out["slash_swords"].append(smi)

	# ---- Shattered Immortal Cosmos ----------------------------------------
	# Ruined palaces adrift on floating islands above the void.
	var isl_a := _ground_pt(-360.0, -28.0)
	isl_a.y = WorldData.base_elevation_at_z(-360.0) + 17.0
	_prop(lm, "chinese-palace-hall", 12.5, isl_a, 28.0, {"vis": 380.0, "tint": Color(0.86, 0.84, 1.0)})
	if true:
		var plinth := MeshInstance3D.new()
		plinth.mesh = MeshLib.island_mesh()
		plinth.material_override = sword_mat
		plinth.position = isl_a + Vector3(0, 0.2, 0)
		plinth.scale = Vector3(21.0, 16.0, 21.0)
		plinth.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		lm.add_child(plinth)
	var isl_b := _ground_pt(-432.0, 31.0)
	isl_b.y = WorldData.base_elevation_at_z(-432.0) + 22.0
	_prop(lm, "chinese-garden-pavilion", 7.5, isl_b, 12.0, {"vis": 360.0, "tint": Color(0.88, 0.86, 1.0)})
	var plinth_b := MeshInstance3D.new()
	plinth_b.mesh = MeshLib.island_mesh()
	plinth_b.material_override = sword_mat
	plinth_b.position = isl_b + Vector3(0, 0.2, 0)
	plinth_b.scale = Vector3(13.0, 11.0, 13.0)
	plinth_b.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	lm.add_child(plinth_b)
	var isl_c := _ground_pt(-506.0, 34.0)
	isl_c.y = WorldData.base_elevation_at_z(-506.0) + 15.0
	_prop(lm, "chinese-pagoda", 22.0, isl_c, -16.0, {"vis": 380.0, "tint": Color(0.8, 0.78, 1.0), "tilt_z": -11.0})
	var plinth_c := MeshInstance3D.new()
	plinth_c.mesh = MeshLib.island_mesh()
	plinth_c.material_override = sword_mat
	plinth_c.position = isl_c + Vector3(0, 0.2, 0)
	plinth_c.scale = Vector3(15.0, 13.0, 15.0)
	plinth_c.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	lm.add_child(plinth_c)
	# Slain titan statues drifting in the void.
	var titan_a := _ground_pt(-338.0, 33.0)
	titan_a.y = WorldData.base_elevation_at_z(-338.0) + 12.0
	_prop(lm, "terracotta-warrior-statue", 17.0, titan_a, 140.0, {"vis": 360.0, "tint": Color(0.66, 0.7, 0.95), "tilt_z": 32.0})
	var titan_b := _ground_pt(-478.0, -36.0)
	titan_b.y = WorldData.base_elevation_at_z(-478.0) + 20.0
	_prop(lm, "terracotta-warrior-statue", 14.0, titan_b, -70.0, {"vis": 360.0, "tint": Color(0.7, 0.66, 0.9), "tilt_x": 48.0})

	# ---- Divine Apex -------------------------------------------------------
	_prop(lm, "forbidden-city-gate", 21.0, _ground_pt(-640.0, 0.0), 0.0, {"sink": -0.3, "vis": 420.0, "shadow": true})
	_prop(lm, "chinese-palace-hall", 15.0, _ground_pt(-716.0, -29.0), 82.0, {"sink": -0.3, "vis": 420.0})
	_prop(lm, "chinese-palace-hall", 14.0, _ground_pt(-704.0, 29.0), -96.0, {"sink": -0.3, "vis": 420.0})
	_prop(lm, "temple-of-heaven", 25.0, Vector3(0.0, 165.0, WorldData.APEX_ALTAR_Z - 24.0), 0.0, {"vis": 520.0, "shadow": true})
	for lz3 in [-660.0, -600.0, -575.0]:
		var side3 := 1.0 if int(absf(lz3)) % 2 == 0 else -1.0
		_prop(lm, "iron-lantern", 4.0, _ground_pt(lz3, side3 * 8.0), 0.0, {"vis": 200.0})

	# Celestial colonnade of pillars leading to the Apex Altar.
	var col_mm := MultiMesh.new()
	col_mm.transform_format = MultiMesh.TRANSFORM_3D
	col_mm.use_colors = false
	var cyl := CylinderMesh.new()
	cyl.top_radius = 0.62
	cyl.bottom_radius = 0.78
	cyl.height = 9.0
	cyl.radial_segments = 10
	cyl.rings = 1
	col_mm.mesh = cyl
	var col_positions: Array = []
	for i in 9:
		var pz := -762.0 - float(i) * 8.5
		for side_col in [-1.0, 1.0]:
			col_positions.append(_ground_pt(pz, side_col * 9.5))
	col_mm.instance_count = col_positions.size()
	for i in col_positions.size():
		var cp: Vector3 = col_positions[i]
		col_mm.set_instance_transform(i, Transform3D(Basis.IDENTITY, cp + Vector3(0, 4.5, 0)))
	var col_mmi := MultiMeshInstance3D.new()
	col_mmi.name = "Colonnade"
	col_mmi.multimesh = col_mm
	var pillar_mat := StandardMaterial3D.new()
	pillar_mat.albedo_color = Color("#e6d8bd")
	pillar_mat.roughness = 0.7
	col_mmi.material_override = pillar_mat
	col_mmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	lm.add_child(col_mmi)

	# Apex altar + rotating astrolabe rings + beacon.
	var altar_mat := StandardMaterial3D.new()
	altar_mat.albedo_color = Color("#f0e2c0")
	altar_mat.roughness = 0.5
	altar_mat.emission_enabled = true
	altar_mat.emission = Color("#f6d79a")
	altar_mat.emission_energy_multiplier = 0.35
	var altar_mi := MeshInstance3D.new()
	var altar_cyl := CylinderMesh.new()
	altar_cyl.top_radius = 7.8
	altar_cyl.bottom_radius = 9.4
	altar_cyl.height = 1.2
	altar_cyl.radial_segments = 40
	altar_cyl.rings = 1
	altar_mi.mesh = altar_cyl
	altar_mi.material_override = altar_mat
	altar_mi.position = Vector3(WorldData.APEX_ALTAR_X, 165.6, WorldData.APEX_ALTAR_Z)
	lm.add_child(altar_mi)
	var ring_colors := [Color("#fff3b0"), Color("#d8a6ff"), Color("#8fe9ff")]
	for ri in 3:
		var ring := MeshInstance3D.new()
		var torus := TorusMesh.new()
		torus.inner_radius = 5.2 + ri * 0.9
		torus.outer_radius = 5.45 + ri * 0.9
		torus.rings = 48
		torus.ring_segments = 6
		ring.mesh = torus
		var rmat := StandardMaterial3D.new()
		rmat.albedo_color = ring_colors[ri]
		rmat.emission_enabled = true
		rmat.emission = ring_colors[ri]
		rmat.emission_energy_multiplier = 2.2
		rmat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		ring.material_override = rmat
		ring.position = Vector3(WorldData.APEX_ALTAR_X, 172.0 + ri * 1.2, WorldData.APEX_ALTAR_Z)
		ring.rotation_degrees = Vector3(24.0 + ri * 32.0, ri * 40.0, 12.0)
		ring.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		lm.add_child(ring)
		out["astrolabe"].append({"node": ring, "speed": 12.0 + ri * 7.0 * (1.0 if ri % 2 == 0 else -1.0), "tilt": ring.rotation_degrees})
	# Apex beacon pillar.
	var beacon := _make_beam(Vector3(WorldData.APEX_ALTAR_X, 165.0, WorldData.APEX_ALTAR_Z), 0.9, 170.0, Color("#fff0c0"), 0.5)
	lm.add_child(beacon)

	# Qilin's Rest: a quiet ring of jade stones on the Spiritual hillside where the
	# Qingyan Qilin grazes. A landmark for its habitat, not an explained shrine.
	var qdef: Dictionary = WorldData.get_sky_habitat("qingyan-qilin")
	var qst: Dictionary = WorldData.qilin_state_at(qdef, 10.0)
	var qbase := Vector3(float(qst["x"]), WorldData.ground_height_at(float(qst["x"]), float(qst["z"])), float(qst["z"]))
	var qmk := MeshKit.new()
	for k in 6:
		var qa: float = float(k) / 6.0 * TAU + 0.5
		var qx: float = qbase.x + cos(qa) * 7.0
		var qz: float = qbase.z + sin(qa) * 7.0
		var qy: float = WorldData.ground_height_at(qx, qz)
		var qh: float = 1.1 + float((k * 3) % 4) * 0.35
		qmk.box(Vector3(1.5, qh, 0.7), Color("#4f8f84").lerp(Color("#8fb9a4"), float(k % 3) * 0.25), Vector3(qx, qy + qh * 0.42, qz), Vector3(0.06 * (k - 2), -qa, 0.05 * (k % 3 - 1)))
	qmk.torus(6.9, 0.16, Color("#bfe0c8"), Vector3(qbase.x, qbase.y + 0.1, qbase.z), Vector3.ZERO, 24, 4)
	var qmi := MeshInstance3D.new()
	qmi.name = "QilinRest"
	qmi.mesh = qmk.commit()
	qmi.material_override = MeshLib.colored_material()
	qmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	lm.add_child(qmi)
	out["qilin_rest"] = qbase

	return out


# ---------------------------------------------------------------------------
# Open pocket destinations: Starfall Terrace (Mortal) and Lantern Field (Xuan)
# ---------------------------------------------------------------------------

static func _pocket_mat(col: Color) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.vertex_color_use_as_albedo = true
	m.roughness = 0.88
	m.metallic = 0.04
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	return m


static func _pocket_glow_mat(col: Color) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = Color(col.r * 1.3, col.g * 1.3, col.b * 1.3)
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.emission_enabled = true
	m.emission = col
	m.emission_energy_multiplier = 1.4
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	return m


static func _add_pocket_mi(parent: Node3D, node_name: String, mk: MeshKit, mat: Material) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	mi.name = node_name
	mi.mesh = mk.commit()
	mi.material_override = mat
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(mi)
	return mi


static func _lantern_node(col: Color, mat: StandardMaterial3D) -> MeshInstance3D:
	var mk := MeshKit.new()
	mk.octa(0.42, Color.WHITE, Vector3.ZERO, Vector3(0.85, 1.25, 0.85))
	mk.cyl(0.1, 0.16, 0.16, Color(0.75, 0.75, 0.75), Vector3(0, 0.5, 0), Vector3.ZERO, 6)
	mk.cyl(0.12, 0.08, 0.14, Color(0.6, 0.6, 0.6), Vector3(0, -0.52, 0), Vector3.ZERO, 6)
	var mi := MeshInstance3D.new()
	mi.mesh = mk.commit()
	mi.material_override = mat
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var m: StandardMaterial3D = mat.duplicate() as StandardMaterial3D
	m.albedo_color = Color(col.r * 1.3, col.g * 1.3, col.b * 1.3)
	m.emission = col
	mi.material_override = m
	return mi


static func _build_pockets(root: Node3D) -> Array:
	var lanterns: Array = []
	var mat := _pocket_mat(Color.WHITE)
	var glow := _pocket_glow_mat(Color.WHITE)

	# ---- Starfall Terrace: a lost mortal observatory east of the Mortal road ---
	var c: Vector3 = WorldData.pocket_center("starfall-terrace")
	var st := Node3D.new()
	st.name = "StarfallTerrace"
	st.position = Vector3(c.x, WorldData.ground_height_at(c.x, c.z), c.z)
	root.add_child(st)
	var stone := Color("#cfc4ab")
	var warm := Color("#b39f7f")
	var moss := Color("#7f9470")
	var dark := Color("#5a5347")
	var bronze := Color("#ad7a3e")
	var gold := Color("#f4cc6a")
	var mk := MeshKit.new()
	# Broken approach avenue from the road (west, local -X).
	for k in 8:
		var ax: float = -46.0 + float(k) * 4.2
		for s in [-1.0, 1.0]:
			if (k + (0 if s < 0.0 else 1)) % 4 == 3:
				continue
			var hh: float = 2.0 + float((k * 7 + int(s) * 3) % 5) * 0.42
			mk.box(Vector3(1.6, 0.4, 1.6), dark, Vector3(ax, 0.2, s * 4.8))
			mk.cyl(0.42, 0.54, hh, stone.lerp(warm, 0.25 * float(k % 3)), Vector3(ax, 0.3 + hh * 0.5, s * 4.8), Vector3(0.05 * s, 0, 0.04 * float(k % 3 - 1)), 7)
	# Ring of seven standing stones, one fallen, three with chiselled-away faces.
	for k in 7:
		var ang: float = float(k) / 7.0 * TAU + 0.25
		var px: float = cos(ang) * 15.5
		var pz: float = sin(ang) * 15.5
		if k == 2:
			mk.box(Vector3(2.2, 1.3, 7.6), stone.lerp(moss, 0.45), Vector3(px * 0.9, 0.55, pz * 0.9), Vector3(0.0, -ang + 0.6, 0.18))
		else:
			var hh2: float = 4.6 + float((k * 5) % 4) * 0.55
			mk.box(Vector3(2.6, hh2, 1.5), stone.lerp(moss, 0.15 + 0.07 * float(k)), Vector3(px, hh2 * 0.5, pz), Vector3(0.04 * float(k - 3), -ang + PI * 0.5, 0.05 * float(k % 3 - 1)))
			if k == 0 or k == 3 or k == 5:
				var fx: float = px - cos(ang) * 0.95
				var fz: float = pz - sin(ang) * 0.95
				mk.box(Vector3(1.8, 0.5, 1.1), dark, Vector3(fx, hh2 + 0.2, fz), Vector3(0, -ang + PI * 0.5, 0))
				mk.sphere(0.5, stone.lightened(0.1), Vector3(fx, hh2 + 0.78, fz), Vector3(0.85, 1.05, 0.85), 5, 8)
	# Stepped circular plinth with a bronze gnomon and a star-chart floor.
	mk.cyl(9.2, 9.9, 0.45, dark, Vector3(0, 0.22, 0), Vector3.ZERO, 28)
	mk.cyl(7.0, 7.4, 0.5, stone, Vector3(0, 0.68, 0), Vector3.ZERO, 24)
	mk.cyl(3.4, 3.6, 0.34, warm, Vector3(0, 1.06, 0), Vector3.ZERO, 20)
	for s2 in [-1.0, 1.0]:
		mk.box(Vector3(0.75, 2.5, 0.75), dark, Vector3(s2 * 2.3, 2.2, 0.0))
	mk.torus(4.0, 0.24, bronze, Vector3(0, 5.3, 0), Vector3(1.05, 0.0, 0.25), 28, 6)
	mk.torus(3.05, 0.15, bronze.lerp(gold, 0.5), Vector3(0, 5.3, 0), Vector3(0.35, 0.6, 1.2), 24, 5)
	mk.box(Vector3(0.16, 4.8, 0.16), gold, Vector3(0, 5.7, 0), Vector3(0.5, 0.0, 0.35))
	for k in 12:
		var a2: float = float(k) * 0.61
		var rr: float = 0.8 + float(k % 4) * 0.62
		mk.octa(0.17, gold, Vector3(cos(a2) * rr, 1.27, sin(a2) * rr), Vector3(1.0, 0.5, 1.0))
	# Sealed round bronze door set knee-deep in a stone mound: no handle, seam only.
	mk.sphere(4.6, stone.lerp(moss, 0.28), Vector3(19.0, 0.4, 2.0), Vector3(1.0, 0.55, 1.15), 6, 12)
	mk.box(Vector3(1.3, 4.7, 1.3), dark, Vector3(17.3, 2.25, -0.6))
	mk.box(Vector3(1.3, 4.7, 1.3), dark, Vector3(17.3, 2.25, 4.6))
	mk.box(Vector3(1.5, 1.2, 6.8), dark, Vector3(17.3, 4.8, 2.0))
	mk.cyl(2.05, 2.05, 0.55, bronze, Vector3(17.3, 2.25, 2.0), Vector3(0, 0, PI * 0.5), 20)
	# Hidden hollow to the north: low walls, steps and a star shard on an altar.
	mk.box(Vector3(10.4, 0.3, 10.0), dark, Vector3(0, 0.12, -18.4))
	mk.box(Vector3(10.4, 1.5, 0.9), stone.lerp(moss, 0.35), Vector3(0, 0.72, -23.3))
	mk.box(Vector3(0.9, 1.3, 9.6), stone.lerp(moss, 0.3), Vector3(-4.8, 0.62, -18.4))
	mk.box(Vector3(0.9, 1.3, 9.6), stone.lerp(moss, 0.3), Vector3(4.8, 0.62, -18.4))
	for s3 in 3:
		mk.box(Vector3(4.6 - float(s3) * 0.6, 0.24, 1.1), warm, Vector3(0, 0.14, -14.2 - float(s3) * 1.05))
	mk.box(Vector3(2.3, 1.05, 1.3), stone, Vector3(0, 0.64, -19.7))
	mk.box(Vector3(2.7, 0.28, 1.7), dark, Vector3(0, 1.28, -19.7))
	# Leaning observatory tower: the far silhouette seen from the road.
	mk.cyl(2.2, 3.3, 7.2, stone.lerp(warm, 0.2), Vector3(27.0, 3.4, -9.0), Vector3(0.03, 0.2, 0.07), 10)
	mk.cyl(1.8, 2.3, 6.0, warm.lerp(stone, 0.45), Vector3(27.6, 9.5, -9.2), Vector3(0.05, 0.5, 0.11), 10)
	mk.torus(2.1, 0.26, bronze, Vector3(28.1, 12.8, -9.4), Vector3(0.42, 0.0, 0.1), 14, 5)
	mk.cyl(0.75, 1.45, 2.3, dark, Vector3(28.3, 14.0, -9.5), Vector3(0.12, 0, 0.13), 8)
	# Fallen rubble around the ring.
	for k in 9:
		var ra: float = float(k) * 2.3
		var rrad: float = 11.0 + float(k % 4) * 2.6
		mk.box(Vector3(0.9 + 0.4 * float(k % 3), 0.5, 0.8), stone.lerp(dark, 0.45), Vector3(cos(ra) * rrad, 0.24, sin(ra) * rrad), Vector3(0.2 * float(k % 3 - 1), ra, 0.15))
	_add_pocket_mi(st, "TerraceStone", mk, mat)
	# Glow: star shard in the hollow, four ring braziers and the door's seam light.
	var gk := MeshKit.new()
	gk.octa(0.46, Color("#bff6ff"), Vector3(0, 2.25, -19.7), Vector3(0.8, 1.5, 0.8))
	gk.octa(0.26, gold, Vector3(0, 2.75, -19.7), Vector3(0.8, 1.3, 0.8))
	for k in 4:
		var ga: float = float(k) / 4.0 * TAU + 0.7
		gk.octa(0.3, Color("#ffc873"), Vector3(cos(ga) * 11.2, 3.4, sin(ga) * 11.2), Vector3(0.85, 1.35, 0.85))
	gk.box(Vector3(0.08, 3.5, 0.14), Color("#ffe6a6"), Vector3(17.0, 2.25, 2.0))
	_add_pocket_mi(st, "TerraceGlow", gk, glow)

	# ---- Lantern Field: a lantern-lit still pool west of the Xuan road --------
	var c2: Vector3 = WorldData.pocket_center("lantern-field")
	var lf := Node3D.new()
	lf.name = "LanternField"
	lf.position = Vector3(c2.x, WorldData.ground_height_at(c2.x, c2.z), c2.z)
	root.add_child(lf)
	var xstone := Color("#716a96")
	var xdark := Color("#3d375a")
	var xrose := Color("#ff7fa2")
	var xblue := Color("#8fb8ff")
	var xviolet := Color("#c9a2ff")
	var lmk := MeshKit.new()
	# Rim of the still pool, causeway from the road (east, local +X), registry gate.
	lmk.torus(13.2, 0.62, xdark, Vector3(0, 0.3, 0), Vector3.ZERO, 32, 6)
	lmk.torus(14.0, 0.2, xstone.lightened(0.15), Vector3(0, 0.5, 0), Vector3.ZERO, 32, 5)
	for k in 7:
		var bx: float = 15.0 + float(k) * 2.6
		lmk.box(Vector3(2.3, 0.34, 3.6), xstone.lerp(xdark, 0.35 + 0.12 * float(k % 2)), Vector3(bx, 0.17, sin(float(k) * 0.7) * 0.8))
	for s4 in [-1.0, 1.0]:
		var ph: float = 7.2 if s4 < 0.0 else 4.2
		lmk.cyl(0.62, 0.78, ph, xdark, Vector3(33.0, ph * 0.5, s4 * 4.4), Vector3.ZERO, 8)
		lmk.box(Vector3(0.9, 0.7, 0.9), xstone, Vector3(33.0, ph + 0.3, s4 * 4.4))
	lmk.box(Vector3(1.5, 1.0, 11.4), xdark, Vector3(33.0, 7.75, 0.0), Vector3(0.0, 0.0, 0.08))
	for k in 3:
		lmk.box(Vector3(0.1, 1.9, 1.5), xrose if k == 1 else xviolet, Vector3(32.2, 6.4, -2.6 + float(k) * 2.6), Vector3(0.1, 0.0, 0.05))
	# Registry steles around the far half, and a dark mirror slab at the west edge.
	for k in 5:
		var sa: float = PI * 0.55 + float(k) * 0.42
		var sx: float = cos(sa) * 18.0
		var sz: float = sin(sa) * 18.0
		lmk.box(Vector3(1.3, 3.2 + float(k % 2) * 0.7, 0.5), xstone.lerp(xdark, 0.25), Vector3(sx, 1.6, sz), Vector3(0.04 * float(k - 2), -sa + PI * 0.5, 0.0))
		lmk.octa(0.16, xblue, Vector3(sx, 2.2, sz), Vector3(0.8, 0.9, 0.8))
	lmk.box(Vector3(1.1, 5.4, 2.9), Color("#151a30"), Vector3(-17.8, 2.75, 0.0), Vector3(0.0, 0.0, -0.05))
	lmk.box(Vector3(1.3, 0.5, 3.3), xdark, Vector3(-17.8, 0.25, 0.0))
	lmk.box(Vector3(0.16, 5.8, 0.3), xstone, Vector3(-17.6, 2.9, -1.6), Vector3(0.0, 0.0, -0.05))
	lmk.box(Vector3(0.16, 5.8, 0.3), xstone, Vector3(-17.6, 2.9, 1.6), Vector3(0.0, 0.0, -0.05))
	# Standing lantern poles ring the pool.
	var glow_cols := [xrose, xblue, xviolet, Color("#ffd08a")]
	for k in 18:
		var la: float = float(k) / 18.0 * TAU + 0.2
		var lrad: float = 16.6 + float(k % 3) * 1.5
		var lx: float = cos(la) * lrad
		var lz: float = sin(la) * lrad
		var lh: float = 2.3 + float(k % 4) * 0.35
		lmk.cyl(0.11, 0.16, lh, xdark, Vector3(lx, lh * 0.5, lz), Vector3(0, 0, 0.04 * float(k % 3 - 1)), 6)
		lmk.box(Vector3(0.1, 0.1, 1.1), xdark, Vector3(lx, lh, lz), Vector3(0, la + PI * 0.5, 0))
		lmk.cyl(0.2, 0.32, 0.24, xdark, Vector3(lx - cos(la) * 0.5, lh + 0.2, lz - sin(la) * 0.5), Vector3.ZERO, 6)
	_add_pocket_mi(lf, "FieldStone", lmk, mat)
	# Still pool surface: a dark mirror sheet with a faint inner glow.
	var pool := MeshInstance3D.new()
	pool.name = "StillPool"
	var pool_mesh := CylinderMesh.new()
	pool_mesh.top_radius = 12.7
	pool_mesh.bottom_radius = 12.7
	pool_mesh.height = 0.16
	pool_mesh.radial_segments = 36
	pool_mesh.rings = 1
	pool.mesh = pool_mesh
	var pool_mat := StandardMaterial3D.new()
	pool_mat.albedo_color = Color("#141b36")
	pool_mat.roughness = 0.1
	pool_mat.metallic = 0.55
	pool_mat.emission_enabled = true
	pool_mat.emission = Color("#2b3a72")
	pool_mat.emission_energy_multiplier = 0.55
	pool.material_override = pool_mat
	pool.position = Vector3(0, 0.14, 0)
	pool.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	lf.add_child(pool)
	var gmk := MeshKit.new()
	gmk.torus(12.3, 0.12, Color("#9fb4ff"), Vector3(0, 0.26, 0), Vector3.ZERO, 36, 4)
	gmk.octa(0.4, xblue, Vector3(-17.5, 1.6, 0.0), Vector3(0.7, 1.4, 0.7))
	_add_pocket_mi(lf, "FieldGlow", gmk, glow)
	# Standing lantern lights.
	for k in 18:
		var la2: float = float(k) / 18.0 * TAU + 0.2
		var lrad2: float = 16.6 + float(k % 3) * 1.5
		var lh2: float = 2.3 + float(k % 4) * 0.35
		var col: Color = glow_cols[k % 4]
		var ln := _lantern_node(col, glow)
		ln.position = Vector3(cos(la2) * lrad2 - cos(la2) * 0.5, lh2 - 0.15, sin(la2) * lrad2 - sin(la2) * 0.5)
		lf.add_child(ln)
		lanterns.append({"node": ln, "base": ln.position, "phase": float(k) * 1.7, "drift": 0.06, "bob": 0.12, "speed": 0.9})
	# Floating soul lanterns drifting over the pool.
	for k in 12:
		var fa: float = float(k) * 2.4
		var fr: float = 2.0 + float((k * 5) % 9)
		var fy: float = 0.9 + float((k * 3) % 5) * 0.55
		var fn := _lantern_node(glow_cols[k % 4].lerp(Color("#fff0d0"), 0.25), glow)
		fn.position = Vector3(cos(fa) * fr, fy, sin(fa) * fr)
		fn.scale = Vector3.ONE * (0.8 + 0.12 * float(k % 3))
		lf.add_child(fn)
		lanterns.append({"node": fn, "base": fn.position, "phase": float(k) * 2.1, "drift": 1.1, "bob": 0.45, "speed": 0.45})
	return lanterns


# ---------------------------------------------------------------------------
# Cloud-Top Palace (distant sky landmark)
# ---------------------------------------------------------------------------

static func _make_beam(base_pos: Vector3, radius: float, height: float, color: Color, strength: float) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var cyl := CylinderMesh.new()
	cyl.top_radius = radius * 0.35
	cyl.bottom_radius = radius
	cyl.height = height
	cyl.radial_segments = 10
	cyl.rings = 1
	cyl.cap_top = false
	cyl.cap_bottom = false
	mi.mesh = cyl
	var mat := ShaderMaterial.new()
	mat.shader = load("res://shaders/beam.gdshader")
	mat.set_shader_parameter("beam_color", color)
	mat.set_shader_parameter("strength", strength)
	mi.material_override = mat
	mi.position = base_pos + Vector3(0, height * 0.5, 0)
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return mi


static func _make_ribbon_water(top: Vector3, height: float, width: float, color: Color, opacity: float) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var qm := QuadMesh.new()
	qm.size = Vector2(width, height)
	mi.mesh = qm
	var mat := ShaderMaterial.new()
	mat.shader = load("res://shaders/water.gdshader")
	mat.set_shader_parameter("water_color", color)
	mat.set_shader_parameter("opacity", opacity)
	mat.set_shader_parameter("flow_speed", 2.4)
	mat.set_shader_parameter("streak_scale", 1.2)
	mi.material_override = mat
	mi.position = top + Vector3(0, -height * 0.5, 0)
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return mi


static func _build_cloud_palace(root: Node3D, out: Dictionary) -> void:
	var cp: Dictionary = WorldData.CLOUD_PALACE
	var holder := Node3D.new()
	holder.name = "CloudTopPalace"
	holder.position = Vector3(float(cp["x"]), float(cp["ground_y"]), float(cp["z"]))
	root.add_child(holder)
	var summit_local_y: float = float(cp["peak_height"])

	# The massif itself.
	var massif := MeshInstance3D.new()
	massif.mesh = MeshLib.massif_mesh()
	massif.material_override = MeshLib.colored_material()
	massif.scale = Vector3(58.0, summit_local_y + 2.0, 58.0)
	massif.position = Vector3(0, -2.0, 0)
	massif.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	holder.add_child(massif)

	# Tiered palace on the summit.
	var summit := Vector3(0, summit_local_y, 0)
	_prop(holder, "big-wild-goose-pagoda", 31.0, summit + Vector3(0, 0, 0), 0.0, {"vis": 0.0})
	_prop(holder, "chinese-palace-hall", 9.5, summit + Vector3(-10.5, -0.5, 5.5), 24.0, {"vis": 0.0})
	_prop(holder, "chinese-palace-hall", 9.0, summit + Vector3(10.5, -0.5, 5.0), -24.0, {"vis": 0.0})
	_prop(holder, "chinese-garden-pavilion", 6.0, summit + Vector3(0.0, -0.4, 9.5), 0.0, {"vis": 0.0})

	# Two light beams climbing into the clouds.
	holder.add_child(_make_beam(Vector3(0, summit_local_y + 10.0, 0), 1.5, 190.0, Color("#ffe2a6"), 0.62))
	holder.add_child(_make_beam(Vector3(-9.0, summit_local_y + 4.0, 6.0), 0.9, 120.0, Color("#ffd48a"), 0.42))

	# Two waterfalls leaping off the summit edge.
	var fall_a := _make_ribbon_water(Vector3(-7.0, summit_local_y + 2.0, 8.0), summit_local_y + 2.0, 4.2, Color("#bfe9ff"), 0.55)
	fall_a.rotation_degrees.y = 14.0
	holder.add_child(fall_a)
	var fall_b := _make_ribbon_water(Vector3(7.0, summit_local_y + 1.0, 7.0), summit_local_y, 2.8, Color("#bfe9ff"), 0.45)
	fall_b.rotation_degrees.y = -18.0
	holder.add_child(fall_b)

	# Floating islands drifting around the palace.
	var island_nodes: Array = []
	for spec in WorldData.SKY_ISLANDS:
		var inode := Node3D.new()
		inode.position = Vector3(float(spec["ox"]), float(spec["oy"]), float(spec["oz"]))
		var im := MeshInstance3D.new()
		im.mesh = MeshLib.island_mesh()
		im.material_override = MeshLib.colored_material()
		var sc: float = float(spec["scale"]) * 9.0
		im.scale = Vector3(sc, sc * 1.1, sc)
		im.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		inode.add_child(im)
		if int(spec["scale"] * 100.0) % 2 == 0 or float(spec["scale"]) > 1.0:
			var pav := MeshLib.make_prop("chinese-garden-pavilion", 5.0)
			pav.position = Vector3(0, 0.2, 0)
			MeshLib.set_cast_shadow(pav, false)
			inode.add_child(pav)
		holder.add_child(inode)
		island_nodes.append({"node": inode, "base": inode.position, "speed": float(spec["speed"]), "phase": float(spec["phase"])})
	out["cloud_palace"] = {"root": holder, "islands": island_nodes}


# ---------------------------------------------------------------------------
# Relic shrines, updrafts, mist
# ---------------------------------------------------------------------------

static func _build_shrines(root: Node3D, out: Dictionary) -> void:
	var group := Node3D.new()
	group.name = "Shrines"
	root.add_child(group)
	var shrines: Array = []
	var stone_mat := StandardMaterial3D.new()
	stone_mat.vertex_color_use_as_albedo = true
	stone_mat.roughness = 0.9
	stone_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	for relic in WorldData.RELIC_SECRETS:
		var idx := int(relic["realm_index"])
		var cfg: Dictionary = WorldData.REALMS[idx]
		var accent: Color = cfg["accent"]
		var x: float = relic["x"]
		var z: float = relic["z"]
		var y := WorldData.ground_height_at(x, z)
		var holder := Node3D.new()
		holder.position = Vector3(x, y, z)
		holder.name = "Shrine_" + String(relic["id"])
		var stele := MeshInstance3D.new()
		stele.mesh = MeshLib.shrine_mesh()
		stele.material_override = stone_mat
		stele.scale = Vector3(2.6, 2.6, 2.6)
		holder.add_child(stele)
		var orb := MeshInstance3D.new()
		var sphere := SphereMesh.new()
		sphere.radius = 0.34
		sphere.height = 0.68
		sphere.radial_segments = 12
		sphere.rings = 6
		orb.mesh = sphere
		var omat := StandardMaterial3D.new()
		omat.albedo_color = accent
		omat.emission_enabled = true
		omat.emission = accent
		omat.emission_energy_multiplier = 3.2
		omat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		orb.material_override = omat
		orb.position = Vector3(0, 3.3, 0)
		orb.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		holder.add_child(orb)
		group.add_child(holder)
		shrines.append({"id": relic["id"], "node": holder, "orb": orb, "base_y": 3.3, "accent": accent, "phase": float(shrines.size()) * 0.7})
	out["shrines"] = shrines


static func _build_updrafts(root: Node3D, out: Dictionary) -> void:
	var group := Node3D.new()
	group.name = "Updrafts"
	root.add_child(group)
	var mesh := MeshLib.updraft_mesh()
	var list: Array = []
	for u in WorldData.SPIRIT_UPDRAFTS:
		var idx := int(u["realm_index"])
		var cfg: Dictionary = WorldData.REALMS[idx]
		var accent: Color = cfg["stream_color_a"]
		var x: float = u["x"]
		var z: float = u["z"]
		var y := WorldData.ground_height_at(x, z)
		var mi := MeshInstance3D.new()
		mi.mesh = mesh
		var mat := ShaderMaterial.new()
		mat.shader = load("res://shaders/updraft.gdshader")
		mat.set_shader_parameter("color", accent)
		mat.set_shader_parameter("opacity", 0.42)
		mi.material_override = mat
		var radius: float = float(u["radius"])
		var height: float = float(u["height"])
		mi.scale = Vector3(radius * 1.9, height * 0.92, radius * 1.9)
		mi.position = Vector3(x, y - 0.4, z)
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		group.add_child(mi)
		list.append({"node": mi, "height": height, "radius": radius, "x": x, "y": y, "z": z, "accent": accent})
	out["updrafts"] = list


static func _build_mist(root: Node3D, out: Dictionary) -> void:
	var pm := PlaneMesh.new()
	pm.size = Vector2(760.0, 1500.0)
	pm.subdivide_width = 36
	pm.subdivide_depth = 72
	var arrays: Array = pm.get_mesh_arrays()
	var verts: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
	for i in verts.size():
		var v := verts[i]
		var wz := v.z - 150.0
		v.z = wz
		v.x = v.x * 0.95 + WorldData.path_center_x(wz) * 0.85
		v.y = WorldData.base_elevation_at_z(wz) + 5.5 + sin(v.x * 0.02) * 0.7
		verts[i] = v
	arrays[Mesh.ARRAY_VERTEX] = verts
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	var mat := ShaderMaterial.new()
	mat.shader = load("res://shaders/mist.gdshader")
	var mi := MeshInstance3D.new()
	mi.name = "ValleyMist"
	mi.mesh = mesh
	mi.material_override = mat
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.custom_aabb = AABB(Vector3(-520, -60, -960), Vector3(1040, 460, 1640))
	root.add_child(mi)
	out["mist_material"] = mat
	out["mist_node"] = mi
