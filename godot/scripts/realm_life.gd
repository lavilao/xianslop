class_name RealmLife
extends Node3D
## Living world: staged vignettes on all 15 stage pads (ported from
## src/game/realmLife.ts) plus roadside life from src/game/livingWorld.ts —
## villagers on their chores, sect disciples drilling, yao and xian/modao duels,
## and soul-ferry boats gliding through the Yellow Springs of Xuan Abyss.
## Every figure's motion is deterministic from elapsed time; nothing reacts to
## the pilgrim. Pads and roadside groups are culled by distance to the viewer.

const FIG_SCALE := 1.16
const VIEW_RANGE := 190.0
const WALK_RANGE := 165.0
const WALKER_COUNT := 8
const SECT_FORMATION_COUNT := 2
const DUEL_COUNT := 10
const FERRY_BOAT_COUNT := 4
const SKIRMISH_Z := -62.0
const SKIRMISH_X_OFFSET := -13.0
const SKIRMISH_PERIOD := 72.0
const SKIRMISH_GATHER_AT := 26.0
const SKIRMISH_CLASH_AT := 34.0
const SKIRMISH_AFTER_AT := 54.0
const SKIRMISH_NOTICE_RADIUS := 18.0
const SKIRMISH_NOTICE_PAUSE := 2.5

const C_TRIM := 0xd6c5a2
const C_SKIN := 0xe0bd9f
const C_HAIR := 0x1c1a22
const C_STRAW := 0xc7a878

# Roadside villager chores (path_center_x(z) + x).
const VILLAGER_SPOTS: Array = [
	{"x": -6.8, "z": 538.0, "ax": 0.0, "az": 1.0, "range": 6.5, "speed": 1.5, "pole": true},
	{"x": 7.4, "z": 522.0, "ax": 0.2, "az": 1.0, "range": 7.0, "speed": 1.3, "pole": true},
	{"x": -7.8, "z": 498.0, "ax": 1.0, "az": 0.2, "range": 3.4, "speed": 1.1, "pole": false},
	{"x": 8.4, "z": 472.0, "ax": 0.0, "az": 1.0, "range": 6.0, "speed": 1.55, "pole": true},
	{"x": -8.2, "z": 446.0, "ax": 0.4, "az": 0.9, "range": 5.0, "speed": 1.25, "pole": false},
	{"x": 7.6, "z": 422.0, "ax": 0.0, "az": 1.0, "range": 6.2, "speed": 1.4, "pole": true},
	{"x": -7.4, "z": 396.0, "ax": 0.3, "az": 0.9, "range": 4.5, "speed": 1.3, "pole": false},
	{"x": 8.2, "z": 372.0, "ax": 0.0, "az": 1.0, "range": 5.5, "speed": 1.5, "pole": true},
]

const SECT_FORMATIONS: Array = [
	{"z": 162.0, "ox": -7.2},
	{"z": 82.0, "ox": 7.0},
]

const YAO_DUELS: Array = [
	{"z": 228.0, "ox": -6.8, "cA": 0x5cffc8, "cB": 0xff5a36, "ph": 0.2},
	{"z": 186.0, "ox": 7.4, "cA": 0x74d7ff, "cB": 0xff4060, "ph": 1.4},
	{"z": 108.0, "ox": -7.6, "cA": 0x5cffc8, "cB": 0xff5a36, "ph": 2.3},
	{"z": 36.0, "ox": 7.6, "cA": 0x74d7ff, "cB": 0xff4060, "ph": 1.9},
]

const XIAN_MO_DUELS: Array = [
	{"z": -28.0, "ox": 6.4, "hy": 1.8, "ph": 0.4},
	{"z": -76.0, "ox": -7.0, "hy": 2.6, "ph": 1.7},
	{"z": -124.0, "ox": 6.8, "hy": 2.2, "ph": 2.5},
	{"z": -172.0, "ox": -6.8, "hy": 2.8, "ph": 0.9},
	{"z": -222.0, "ox": 7.2, "hy": 2.4, "ph": 2.9},
	{"z": -258.0, "ox": -6.4, "hy": 2.6, "ph": 1.3},
]

var _mat: StandardMaterial3D
var _glow_mat: StandardMaterial3D
var _glow_cache: Dictionary = {}
var _fig_cache: Dictionary = {}
var _mesh_cache: Dictionary = {}
var _pads: Array = []
var _crowds: Array = []
var _beacons: Array = []
var _motes: Array = []
var _mote_mm: MultiMesh
var _mote_mat: StandardMaterial3D
var _walkers: Array = []
var _duels: Array = []
var _boats: Array = []
var _skirmish: Dictionary = {}
var _dialogue_spots: Array = []
var _sk_notice_at := -1.0
var _sk_state := "rest"
var _sk_outcome := "fall"
var _banner_count := 0
var _built := false


static func C(hex: int) -> Color:
	return Color("#%06x" % hex)


func setup() -> void:
	if _built:
		return
	_built = true
	name = "RealmLife"
	_mat = StandardMaterial3D.new()
	_mat.vertex_color_use_as_albedo = true
	_mat.roughness = 0.92
	_mat.metallic = 0.02
	_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	_glow_mat = StandardMaterial3D.new()
	_glow_mat.vertex_color_use_as_albedo = true
	_glow_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_glow_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	_build_mortal()
	_build_spiritual()
	_build_xuan()
	_build_immortal()
	_build_divine()
	_build_walkers()
	_build_sect_formations()
	_build_duels()
	_build_ferry_boats()
	_build_skirmish()
	_build_motes()
	_build_dialogue_spots()


# ---------------------------------------------------------------------------
# Shared helpers
# ---------------------------------------------------------------------------

func _glow_for(col: Color) -> StandardMaterial3D:
	var key := col.to_html(false)
	if _glow_cache.has(key):
		return _glow_cache[key]
	var m := StandardMaterial3D.new()
	m.albedo_color = Color(col.r * 1.35, col.g * 1.35, col.b * 1.35)
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.emission_enabled = true
	m.emission = col
	m.emission_energy_multiplier = 1.3
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	_glow_cache[key] = m
	return m


func _make_pad(id: String) -> Dictionary:
	var spot: Dictionary = {}
	for s in WorldData.VIGNETTE_SPOTS:
		if s["id"] == id:
			spot = s
			break
	var x: float = WorldData.vignette_anchor_x(id, float(spot["z"])) + float(spot["side"]) * float(spot["offset"])
	var z: float = float(spot["z"])
	var y: float = WorldData.ground_height_at(x, z)
	var root := Node3D.new()
	root.name = "Pad_" + id
	root.position = Vector3(x, y, z)
	add_child(root)
	var rec := {"id": id, "x": x, "y": y, "z": z, "root": root, "figures": 0, "kinds": []}
	_pads.append(rec)
	return rec


func _add_mesh(parent: Node3D, mk: MeshKit, glow := false, pos := Vector3.ZERO, rot_y := 0.0, scale := 1.0, shadow := true) -> MeshInstance3D:
	if mk.is_empty():
		return null
	var mi := MeshInstance3D.new()
	mi.mesh = mk.commit()
	mi.material_override = _glow_mat if glow else _mat
	mi.position = pos
	mi.rotation.y = rot_y
	mi.scale = Vector3(scale, scale, scale)
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if shadow else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(mi)
	return mi


func _add_banner(pad: Dictionary, local_pos: Vector3, color: Color, ry := 0.0) -> void:
	var mi := MeshInstance3D.new()
	var pm := PlaneMesh.new()
	pm.size = Vector2(1.5, 2.4)
	pm.subdivide_width = 4
	pm.subdivide_depth = 6
	pm.orientation = PlaneMesh.FACE_Z
	mi.mesh = pm
	var mat := ShaderMaterial.new()
	mat.shader = load("res://shaders/banner.gdshader")
	mat.set_shader_parameter("tint", color)
	mat.set_shader_parameter("phase", float(_banner_count) * 1.7)
	_banner_count += 1
	mi.material_override = mat
	mi.position = local_pos + Vector3(cos(ry) * 0.8, 0.0, -sin(ry) * 0.8)
	mi.rotation.y = ry
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	(pad["root"] as Node3D).add_child(mi)


func _add_beacon(pad: Dictionary, local_pos: Vector3, tint: Color) -> void:
	var root: Node3D = pad["root"]
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	mat.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
	mat.albedo_color = Color(tint.r, tint.g, tint.b, 0.32)
	var core_mat := mat.duplicate() as StandardMaterial3D
	core_mat.albedo_color = Color(tint.r, tint.g, tint.b, 0.55)
	if not _mesh_cache.has("beacon"):
		var mk := MeshKit.new()
		mk.cyl(0.18, 0.55, 24.0, Color.WHITE, Vector3(0, 12.0, 0), Vector3.ZERO, 8, false)
		_mesh_cache["beacon"] = mk.commit()
		var mk2 := MeshKit.new()
		mk2.cyl(0.08, 0.16, 20.0, Color.WHITE, Vector3(0, 10.0, 0), Vector3.ZERO, 6, false)
		_mesh_cache["beacon_core"] = mk2.commit()
	var outer := MeshInstance3D.new()
	outer.mesh = _mesh_cache["beacon"]
	outer.material_override = mat
	outer.position = local_pos
	outer.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	root.add_child(outer)
	var core := MeshInstance3D.new()
	core.mesh = _mesh_cache["beacon_core"]
	core.material_override = core_mat
	core.position = local_pos
	core.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	root.add_child(core)
	_beacons.append({"mat": mat, "core_mat": core_mat, "z": float(pad["z"]), "phase": float(_beacons.size()) * 0.9})


func _add_mote(base: Vector3, tint: Color, rise: float, count := 1) -> void:
	for c in count:
		var i := _motes.size()
		var off := Vector3(sin(float(c) * 2.4) * 0.45, 0.0, cos(float(c) * 1.7) * 0.45)
		_motes.append({
			"base": base + off, "tint": tint, "phase": fposmod(float(i) * 1.3, 1.0),
			"speed": 0.12 + float(i % 5) * 0.03, "rise": rise, "z": base.z,
		})


func _figure_mesh(robe: Color, trim: Color, opts: Dictionary) -> ArrayMesh:
	var hat: bool = opts.get("hat", true)
	var sword: bool = opts.get("sword", false)
	var basket: bool = opts.get("basket", false)
	var kneel: bool = opts.get("kneel", false)
	var key := "%s|%s|%s|%s|%s|%s" % [robe.to_html(false), trim.to_html(false), hat, sword, basket, kneel]
	if _fig_cache.has(key):
		return _fig_cache[key]
	var mk := MeshKit.new()
	var skin := C(C_SKIN)
	var dark := C(C_HAIR)
	var profile: Array = [Vector2(0.0, 0.0), Vector2(0.52, 0.06), Vector2(0.4, 0.7), Vector2(0.26, 1.28), Vector2(0.3, 1.44), Vector2(0.14, 1.55), Vector2(0.0, 1.58)]
	var head_y := 1.68
	var sash_y := 1.0
	var sleeve_y := 1.18
	var robe_scale := Vector3.ONE
	if kneel:
		robe_scale = Vector3(1.12, 0.66, 1.1)
		head_y = 1.14
		sash_y = 0.68
		sleeve_y = 0.92
	mk.lathe(profile, robe, Vector3.ZERO, Vector3.ZERO, robe_scale, 12)
	mk.torus(0.3, 0.085, trim, Vector3(0, sash_y, 0), Vector3(PI * 0.5, 0, 0), 12, 4)
	mk.box(Vector3(0.42, 0.3, 0.06), trim, Vector3(0, 1.22 if not kneel else 0.9, -0.2))
	mk.cone(0.17, 0.6, trim, Vector3(-0.34, sleeve_y, 0.0), Vector3(0, 0, 0.62))
	mk.cone(0.17, 0.6, trim, Vector3(0.34, sleeve_y, 0.0), Vector3(0, 0, -0.62))
	mk.sphere(0.19, skin, Vector3(0, head_y, 0))
	mk.sphere(0.19, dark, Vector3(0, head_y + 0.08, 0.02), Vector3(1.02, 0.55, 1.02))
	if hat:
		mk.cone(0.36, 0.26, C(C_STRAW), Vector3(0, head_y + 0.2, 0))
	# Layered cloth: crossed collar, hanging sleeves with hands, belt knot, hem, hair bun and pin.
	var body_top: float = 1.58 * float(robe_scale.y)
	mk.box(Vector3(0.16, 0.34, 0.05), trim, Vector3(0, body_top - 0.14, -0.2), Vector3(-0.3, 0, 0.55))
	mk.cyl(0.11, 0.16, 0.5, robe.lerp(trim, 0.4), Vector3(-0.36, sleeve_y - 0.36, 0.03), Vector3(0, 0, 0.12), 7)
	mk.cyl(0.11, 0.16, 0.5, robe.lerp(trim, 0.4), Vector3(0.36, sleeve_y - 0.36, 0.03), Vector3(0, 0, -0.12), 7)
	mk.sphere(0.07, skin, Vector3(-0.37, sleeve_y - 0.62, 0.03))
	mk.sphere(0.07, skin, Vector3(0.37, sleeve_y - 0.62, 0.03))
	mk.sphere(0.1, trim, Vector3(0.25, sash_y - 0.02, -0.25), Vector3(1.0, 0.9, 0.7))
	mk.sphere(0.11, dark, Vector3(0, head_y + 0.17, 0.14), Vector3(1.0, 0.95, 1.0))
	mk.box(Vector3(0.34, 0.035, 0.035), C(C_STRAW), Vector3(0, head_y + 0.2, 0.14), Vector3(0, 0, 0.35))
	if not kneel:
		mk.torus(0.5, 0.055, trim, Vector3(0, 0.07, 0), Vector3(PI * 0.5, 0, 0), 12, 4)
	if sword:
		mk.box(Vector3(0.05, 1.5, 0.05), C(0xc3ccd6), Vector3(0.42, 1.5, 0.0), Vector3(0, 0, 0.35))
	if basket:
		mk.cyl(0.21, 0.21, 0.32, C(0xb79a63), Vector3(0.5, 0.9, 0.0))
	var mesh := mk.commit()
	_fig_cache[key] = mesh
	return mesh


func _yao_mesh() -> ArrayMesh:
	if _mesh_cache.has("yao"):
		return _mesh_cache["yao"]
	var mk := MeshKit.new()
	mk.box(Vector3(2.4, 1.3, 1.0), C(0x3c2f34), Vector3(0, 1.1, 0))
	mk.sphere(0.19, C(0x4a3840), Vector3(0, 1.8, -1.3), Vector3(1.6, 1.3, 1.9))
	mk.cone(0.1, 0.55, C(0x2a2026), Vector3(0.26, 2.35, -1.5), Vector3(0.2, 0, 0.35))
	mk.cone(0.1, 0.55, C(0x2a2026), Vector3(-0.26, 2.35, -1.5), Vector3(0.2, 0, -0.35))
	for lx in [-0.8, 0.8]:
		for lz in [-0.6, 0.7]:
			mk.box(Vector3(0.32, 1.0, 0.32), C(0x33272c), Vector3(lx, 0.5, lz))
	mk.octa(0.15, C(0xff4b4b), Vector3(-0.24, 1.95, -1.98))
	mk.octa(0.15, C(0xff4b4b), Vector3(0.24, 1.95, -1.98))
	var mesh := mk.commit()
	_mesh_cache["yao"] = mesh
	return mesh


func _add_crowd(pad: Dictionary, mesh: ArrayMesh, bases: Array, kind: String, speed: float, amp: float, phase: float, scale := FIG_SCALE) -> void:
	var mmi := MultiMeshInstance3D.new()
	mmi.name = "Crowd_" + kind
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = mesh
	mm.instance_count = bases.size()
	mmi.multimesh = mm
	mmi.material_override = _mat
	mmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	(pad["root"] as Node3D).add_child(mmi)
	var entry := {
		"mmi": mmi, "mm": mm, "bases": bases, "kind": kind, "speed": speed,
		"amp": amp, "phase": phase, "scale": scale, "z": float(pad["z"]),
	}
	_crowds.append(entry)
	if pad.has("figures"):
		pad["figures"] = int(pad["figures"]) + bases.size()
		if not (pad["kinds"] as Array).has(kind):
			(pad["kinds"] as Array).append(kind)
		pad["root"].set_meta("figures", pad["figures"])
	_update_crowd(entry, 0.0)


func _update_crowd(c: Dictionary, elapsed: float) -> void:
	var mm: MultiMesh = c["mm"]
	var bases: Array = c["bases"]
	var kind: String = c["kind"]
	var speed: float = c["speed"]
	var amp: float = c["amp"]
	var phase0: float = c["phase"]
	var sc0: float = c["scale"]
	for i in bases.size():
		var b: Dictionary = bases[i]
		var t: float = elapsed * speed + phase0 + float(i) * 0.42
		var jitter: float = 0.94 + float((i * 37) % 11) / 100.0
		var pos := Vector3(float(b["x"]), float(b["y"]), float(b["z"]))
		var rot := Vector3((float((i * 17) % 5) - 2.0) * 0.02, float(b["ry"]), 0.0)
		var s: float = sc0 * jitter
		match kind:
			"bow", "kneel":
				rot.x = sin(t) * amp
			"chop":
				rot.x = sin(t * 2.2) * amp
				pos.y += maxf(0.0, sin(t * 2.2)) * 0.05
			"lunge":
				pos.z += sin(t) * amp
				rot.x = maxf(0.0, sin(t)) * amp * 0.5
			"sway":
				rot.z = sin(t) * amp
			"point":
				rot.z = sin(t) * amp * 0.35
				rot.x = maxf(0.0, sin(t)) * amp * 0.4
				pos.y += absf(sin(t * 1.4)) * 0.04
			_:
				pos.x += sin(t) * amp
				pos.y += absf(sin(t * 2.0)) * 0.03
		var basis := Basis.from_euler(rot).scaled(Vector3(s, s, s))
		var tf := Transform3D(basis, pos)
		mm.set_instance_transform(i, tf)
		if i == 0:
			c["sample"] = tf


static func _base(x: float, y: float, z: float, ry := 0.0) -> Dictionary:
	return {"x": x, "y": y, "z": z, "ry": ry}


# ---------------------------------------------------------------------------
# MORTAL VALLEY: field labour, the war-bell ruin, the Shendaoist sermon
# ---------------------------------------------------------------------------

func _build_mortal() -> void:
	# --- mortal-fields: terraced rice beds and four farmers -----------------
	var p := _make_pad("mortal-fields")
	var mk := MeshKit.new()
	var bed_spots := [[-1.05, -3.3], [1.05, -3.3], [-1.05, -1.7], [1.05, -1.7]]
	for i in bed_spots.size():
		mk.box(Vector3(1.95, 0.18, 1.42), C(0x486b34 if i % 2 == 0 else 0x3b5c2d), Vector3(bed_spots[i][0], 0.12, bed_spots[i][1]))
	mk.box(Vector3(4.2, 0.12, 0.9), C(0x6b5b42), Vector3(0, 0.06, 0.9))
	_add_mesh(p["root"], mk)
	var farmers: Array = []
	for i in 4:
		farmers.append(_base(0.62 if i % 2 == 1 else -0.58, 0.18, -2.6 + float(i) * 0.82, 0.15 * (-1.0 if i % 2 == 0 else 1.0)))
	_add_crowd(p, _figure_mesh(C(0x4a3626), C(C_TRIM), {"basket": true}), farmers, "chop", 1.5, 0.22, 0.0)
	_add_mote(Vector3(p["x"], float(p["y"]) + 0.6, float(p["z"]) + 2.0), C(0xffd9a0), 1.8, 4)

	# --- mortal-bell-ruin: the cracked village war bell ---------------------
	p = _make_pad("mortal-bell-ruin")
	var ru := _make_pad_root(p)
	mk = MeshKit.new()
	mk.box(Vector3(6.0, 0.4, 4.0), C(0x8c8778), Vector3(0, 0.2, 0))
	mk.box(Vector3(3.0, 1.2, 1.2), C(0x8c8778), Vector3(0, 0.6, 2.2), Vector3(0, 0, 0.16))
	mk.box(Vector3(2.4, 0.8, 1.0), C(0x6b6455), Vector3(0, 0.4, -2.4), Vector3(0, 0, -0.28))
	mk.box(Vector3(0.7, 6.0, 0.7), C(0x9c2b28), Vector3(-3.4, 3.0, -2.2))
	mk.box(Vector3(0.7, 6.0, 0.7), C(0x9c2b28), Vector3(3.4, 3.0, -2.2))
	mk.box(Vector3(0.6, 5.2, 0.6), C(0x9c2b28), Vector3(-3.4, 2.6, 2.2))
	mk.box(Vector3(8.2, 0.9, 0.9), C(0xb8322a), Vector3(0, 5.8, -2.2))
	mk.box(Vector3(9.4, 0.5, 1.8), C(0x2f3b3a), Vector3(0, 6.5, -2.2))
	mk.lathe([Vector2(0.0, 0.0), Vector2(1.55, 0.0), Vector2(1.5, 0.5), Vector2(1.25, 2.6), Vector2(0.55, 3.2), Vector2(0.0, 3.4)], C(0xc39a5e), Vector3(0, 2.6, -2.2), Vector3(0, 0, 0.12), Vector3(1, 1, 1), 12)
	mk.cyl(1.72, 1.8, 0.5, C(0x9a7b4f), Vector3(0, 2.62, -2.0), Vector3(0, 0, 0.12))
	mk.box(Vector3(0.3, 1.4, 0.3), C(0x6b6455), Vector3(0, 5.6, -2.2))
	mk.box(Vector3(2.4, 2.4, 2.0), C(0x8c8778), Vector3(4.4, 1.2, 1.0), Vector3(0, 0, 0.5))
	mk.box(Vector3(0.05, 1.5, 0.05), C(0x6d655c), Vector3(2.4, 0.9, 0.6), Vector3(0, 0, 0.9))
	_add_mesh(p["root"], mk, false, Vector3(-0.4, 0, 0), 0.4, 0.92)
	mk = MeshKit.new()
	mk.torus(1.75, 0.07, C(0xffb066), Vector3(0, 3.4, -2.2), Vector3(PI * 0.5, 0, 0), 16, 4)
	mk.box(Vector3(9.4, 0.12, 1.86), C(0xffc98a), Vector3(0, 6.5, -2.2))
	_add_mesh(p["root"], mk, true, Vector3(-0.4, 0, 0), 0.4, 0.92, false)
	_add_beacon(p, Vector3(2.0, 0, -2.4), C(0xffb066))
	_add_mote(Vector3(p["x"], float(p["y"]) + 1.0, float(p["z"]) + 1.0), C(0xffc98a), 2.6, 4)
	var knockers: Array = [_base(-1.8, 0.12, 2.2, 2.9), _base(0.6, 0.12, 2.5, 3.3)]
	_add_crowd(p, _figure_mesh(C(0x7a6a52), C(0xc9b999), {"kneel": true}), knockers, "kneel", 0.75, 0.12, 0.3)
	var keeper: Array = [_base(2.3, 0.1, 1.9, 3.4)]
	_add_crowd(p, _figure_mesh(C(0x6b5238), C(C_TRIM), {"hat": true}), keeper, "sway", 0.9, 0.09, 0.0)
	var _unused := ru

	# --- mortal-sermon: Shendaoist preacher and kneeling village crowd ------
	p = _make_pad("mortal-sermon")
	mk = MeshKit.new()
	mk.box(Vector3(4.4, 0.5, 4.4), C(0x6e6455), Vector3(0, 0.25, 0))
	mk.cyl(0.25, 0.25, 1.2, C(0xb99a56), Vector3(0, 0.8, 0.6))
	mk.box(Vector3(1.1, 2.6, 0.1), C(0x7c2b28), Vector3(1.6, 2.2, 0.0))
	_add_mesh(p["root"], mk)
	mk = MeshKit.new()
	mk.torus(0.7, 0.07, C(0xe8c473), Vector3(0, 2.1, 0.3), Vector3(PI * 0.5, 0, 0), 16, 4)
	_add_mesh(p["root"], mk, true, Vector3.ZERO, 0.0, 1.0, false)
	var preacher: Array = [_base(0.0, 0.5, 0.2, PI)]
	_add_crowd(p, _figure_mesh(C(0xd8b268), C(0x8a2a28), {"hat": false}), preacher, "point", 1.1, 0.18, 0.0)
	var listeners: Array = []
	for i in 7:
		var a: float = -1.05 + float(i) * 0.35
		listeners.append(_base(sin(a) * 3.6, 0.06, cos(a) * 3.6 + 0.4, a))
	_add_crowd(p, _figure_mesh(C(0x7a6a52), C(0xc9b999), {"kneel": true}), listeners, "kneel", 0.8, 0.1, 0.4)
	_add_mote(Vector3(float(p["x"]) + 0.4, float(p["y"]) + 2.4, float(p["z"]) + 0.2), C(0xffd48a), 2.6, 6)


func _make_pad_root(p: Dictionary) -> Node3D:
	return p["root"]


# ---------------------------------------------------------------------------
# SPIRITUAL MOUNTAIN: gate ruin, sword drill, yao skirmish
# ---------------------------------------------------------------------------

func _build_spiritual() -> void:
	# --- spirit-gate-ruin: shattered Jade Sect paifang + its sentinels ------
	var p := _make_pad("spirit-gate-ruin")
	var mk := MeshKit.new()
	mk.box(Vector3(12.0, 0.5, 9.0), C(0x8e8a7a), Vector3(0, 0.25, 0))
	mk.cyl(0.75, 0.75, 10.0, C(0x9c2b28), Vector3(-4.0, 5.0, 0))
	mk.cyl(0.75, 0.75, 5.2, C(0x9c2b28), Vector3(4.0, 2.6, 0))
	mk.box(Vector3(1.9, 1.4, 9.4), C(0x2c7a63), Vector3(2.6, 0.9, 5.4), Vector3(-0.16, 0, 0))
	mk.box(Vector3(12.4, 1.1, 2.2), C(0x2c7a63), Vector3(0, 0.8, -1.2), Vector3(0, 0, 0.1))
	mk.box(Vector3(8.0, 1.6, 1.2), C(0x1e3a33), Vector3(0, 9.0, -1.0))
	mk.box(Vector3(9.6, 0.7, 2.4), C(0x2c7a63), Vector3(0, 10.2, -1.0))
	mk.box(Vector3(5.2, 0.4, 2.6), C(0x2c7a63), Vector3(0.4, 8.4, -1.0), Vector3(0, 0, 0.06))
	mk.torus(1.3, 0.07, C(0x54a88c), Vector3(0, 1.2, -2.6), Vector3(1.3, 0, 0), 16, 4)
	mk.box(Vector3(0.05, 1.5, 0.05), C(0x7d8a8a), Vector3(-1.6, 1.1, 1.0), Vector3(0, 0, 1.2))
	_add_mesh(p["root"], mk, false, Vector3(0, 0, 0.6), 0.2, 1.0)
	mk = MeshKit.new()
	mk.box(Vector3(7.4, 0.9, 0.12), C(0xffe9a8), Vector3(0, 9.0, -0.35))
	mk.box(Vector3(9.6, 0.12, 2.44), C(0x8cffd8), Vector3(0, 10.2, -1.0))
	mk.box(Vector3(12.4, 0.12, 2.26), C(0x8cffd8), Vector3(0, 0.8, -1.2))
	_add_mesh(p["root"], mk, true, Vector3(0, 0, 0.6), 0.2, 1.0, false)
	_add_beacon(p, Vector3(2.0, 0, -2.0), C(0x9dffd0))
	_add_mote(Vector3(p["x"], float(p["y"]) + 1.2, float(p["z"])), C(0x8cf7e4), 2.4, 5)
	var sentinels: Array = [_base(-2.8, 0.05, 2.6, 2.7), _base(2.6, 0.05, 2.6, -2.7)]
	_add_crowd(p, _figure_mesh(C(0xdce9e2), C(0x2f9c80), {"hat": false, "sword": true}), sentinels, "sway", 0.7, 0.07, 0.2)
	var sweeper: Array = [_base(-0.2, 0.05, 3.4, 0.4)]
	_add_crowd(p, _figure_mesh(C(0xc9d6cf), C(0x2f9c80), {"hat": false}), sweeper, "chop", 1.1, 0.2, 0.6)

	# --- spirit-drill: nine disciples drilling in formation -----------------
	p = _make_pad("spirit-drill")
	mk = MeshKit.new()
	mk.box(Vector3(11.4, 0.2, 8.6), C(0x6e7f72), Vector3(0.6, 0.1, 0))
	for bx in [-4.4, 5.6]:
		mk.cyl(0.08, 0.08, 3.2, C(0x8a2222), Vector3(bx, 1.6, 0.0))
		mk.box(Vector3(2.6, 1.4, 0.08), C(0x2c7a63), Vector3(bx, 2.4, 0.0))
	_add_mesh(p["root"], mk)
	var drill: Array = []
	for i in 9:
		var col := i % 3
		var row := i / 3
		drill.append(_base(0.6 + float(col - 1) * 2.6, 0.2, -2.4 + float(row) * 2.6, PI))
	_add_crowd(p, _figure_mesh(C(0xdce9e2), C(0x2f9c80), {"hat": false, "sword": true}), drill, "lunge", 1.6, 0.3, 0.0)
	_add_mote(Vector3(p["x"], float(p["y"]) + 1.0, float(p["z"]) + 1.0), C(0x8cf7e4), 2.2, 5)

	# --- spirit-yao: yao spirit-beasts charging two cultivators ------------
	p = _make_pad("spirit-yao")
	mk = MeshKit.new()
	mk.box(Vector3(8.4, 0.2, 6.4), C(0x4d5a4f), Vector3(0, 0.1, -0.4))
	_add_mesh(p["root"], mk)
	var yao_bases: Array = [_base(-2.4, 0.2, 1.2, 0.4), _base(2.4, 0.2, -1.0, -0.6)]
	_add_crowd(p, _yao_mesh(), yao_bases, "lunge", 1.2, 0.5, 1.1, 0.95)
	var cults: Array = [_base(-0.4, 0.2, -3.6, 0.2), _base(1.4, 0.2, -4.2, -0.4)]
	_add_crowd(p, _figure_mesh(C(0x9fd7c8), C(0x2f9c80), {"hat": false, "sword": true}), cults, "lunge", 1.7, 0.26, 0.0)
	_add_mote(Vector3(p["x"], float(p["y"]) + 1.4, float(p["z"])), C(0xff7a66), 2.0, 6)


# ---------------------------------------------------------------------------
# XUAN ABYSS: gate ruin, xiandao / modao standoff, lantern bearers + ferry
# ---------------------------------------------------------------------------

func _build_xuan() -> void:
	# --- xuan-standoff: two factions facing each other across the road ------
	var p := _make_pad("xuan-standoff")
	var mk := MeshKit.new()
	mk.box(Vector3(16.0, 0.2, 10.0), C(0x2a2738), Vector3(0, 0.1, 0))
	mk.cyl(0.07, 0.07, 4.4, C(0x8a2222), Vector3(-6.4, 2.2, 0.0))
	mk.box(Vector3(2.2, 2.0, 0.08), C(0x7a1f22), Vector3(-5.3, 3.4, 0.0))
	mk.cyl(0.07, 0.07, 4.4, C(0x2b6a8a), Vector3(6.4, 2.2, 0.0))
	mk.box(Vector3(2.2, 2.0, 0.08), C(0x2f5f86), Vector3(5.3, 3.4, 0.0))
	_add_mesh(p["root"], mk)
	mk = MeshKit.new()
	mk.torus(1.1, 0.08, C(0x8f2a44), Vector3(0, 0.35, 3.4), Vector3(PI * 0.5, 0, 0), 16, 4)
	_add_mesh(p["root"], mk, true, Vector3.ZERO, 0.0, 1.0, false)
	var xian: Array = []
	var mo: Array = []
	var xian_spots := [[-3.4, 0.6, 0.35], [-4.6, -1.0, 0.5], [-5.2, 1.8, 0.2], [-2.6, -2.2, 0.6]]
	var mo_spots := [[3.4, 0.6, -0.35], [4.6, -1.0, -0.5], [5.2, 1.8, -0.2], [2.6, -2.2, -0.6]]
	for i in 4:
		xian.append(_base(xian_spots[i][0], 0.2, xian_spots[i][1], -PI * 0.5 + float(xian_spots[i][2])))
		mo.append(_base(mo_spots[i][0], 0.2, mo_spots[i][1], PI * 0.5 + float(mo_spots[i][2])))
	_add_crowd(p, _figure_mesh(C(0x2f6f96), C(0xd8e6f2), {"hat": false, "sword": true}), xian, "point", 1.0, 0.14, 0.0)
	_add_crowd(p, _figure_mesh(C(0x3a1f28), C(0x9a2222), {"hat": true, "sword": true}), mo, "point", 1.25, 0.16, 0.7)
	_add_mote(Vector3(p["x"], float(p["y"]) + 1.2, float(p["z"])), C(0x9d8cff), 2.0, 8)

	# --- xuan-ferry: lantern bearers, moored soul boat, banners -------------
	p = _make_pad("xuan-ferry")
	mk = MeshKit.new()
	mk.box(Vector3(11.4, 0.2, 8.6), C(0x24203a), Vector3(0, 0.1, 0))
	for lx in [-4.6, 4.6]:
		mk.cyl(0.09, 0.09, 3.8, C(0x3a3352), Vector3(lx, 1.9, 1.2))
	# Moored soul boat beside the bearers.
	mk.box(Vector3(1.3, 0.5, 3.2), C(0x33261f), Vector3(0.2, 0.38, 2.2))
	mk.cone(0.5, 1.5, C(0x3d281f), Vector3(0.2, 0.45, 4.35), Vector3(PI * 0.5, 0, 0))
	mk.cone(0.5, 1.2, C(0x3d281f), Vector3(0.2, 0.45, 0.2), Vector3(-PI * 0.5, 0, 0))
	_add_mesh(p["root"], mk)
	mk = MeshKit.new()
	for lx2 in [-4.6, 4.6]:
		mk.octa(0.42, C(0xff6a78), Vector3(lx2, 4.1, 1.2), Vector3(0.8, 1.2, 0.8))
	mk.cyl(0.06, 0.06, 1.3, C(0xff8a8a), Vector3(0.0, 1.45, 1.4))
	_add_mesh(p["root"], mk, true, Vector3.ZERO, 0.0, 1.0, false)
	_add_banner(p, Vector3(-4.6, 2.6, 1.2), Color("#8f2a44"), 0.0)
	_add_banner(p, Vector3(4.6, 2.6, 1.2), Color("#2f5f86"), 0.0)
	var bearers: Array = []
	for i in 4:
		bearers.append(_base(-2.4 + float(i) * 1.7, 0.15, -1.6 + float(i % 2) * 1.1, -PI * 0.5 + 0.2))
	_add_crowd(p, _figure_mesh(C(0x2e2a44), C(0xff8a7a), {"hat": true}), bearers, "walk", 0.45, 0.5, 0.0)
	var boatman: Array = [_base(0.2, 0.62, 2.1, 0.1)]
	_add_crowd(p, _figure_mesh(C(0x2a2440), C(0xffb0a0), {"hat": true}), boatman, "sway", 0.8, 0.08, 0.4)
	_add_mote(Vector3(p["x"], float(p["y"]) + 1.6, float(p["z"])), C(0xff7a88), 2.6, 8)

	# --- xuan-gate-ruin: half-sunk gate of a dead sect ----------------------
	p = _make_pad("xuan-gate-ruin")
	mk = MeshKit.new()
	mk.cyl(0.8, 0.8, 6.4, C(0x6a6280), Vector3(-4.2, 3.2, 0))
	mk.cyl(0.8, 0.8, 4.4, C(0x6a6280), Vector3(4.2, 2.2, 0))
	mk.box(Vector3(1.8, 2.2, 11.0), C(0x504a66), Vector3(1.2, 1.1, 5.2), Vector3(0.3, 0, 0))
	mk.box(Vector3(9.6, 0.6, 1.4), C(0x746c8c), Vector3(0, 0.9, -1.0), Vector3(0, 0, 0.12))
	mk.box(Vector3(0.05, 1.5, 0.05), C(0x6a6572), Vector3(2.0, 1.4, -2.6), Vector3(0, 0, 1.35))
	_add_mesh(p["root"], mk, false, Vector3(-0.5, 0, 0), -0.3, 1.0)
	mk = MeshKit.new()
	mk.box(Vector3(0.95, 12.8, 0.95), C(0xf2e6ff), Vector3(-4.2, 6.5, 0))
	mk.box(Vector3(0.95, 8.8, 0.95), C(0xd6bcff), Vector3(4.2, 4.5, 0))
	mk.box(Vector3(9.7, 0.16, 1.5), C(0xc0a0ff), Vector3(0, 1.5, -1.0), Vector3(0, 0, 0.12))
	mk.torus(1.05, 0.07, C(0xd8c4ff), Vector3(-4.2, 3.0, 0), Vector3(PI * 0.5, 0, 0), 16, 4)
	_add_mesh(p["root"], mk, true, Vector3(-0.5, 0, 0), -0.3, 1.0, false)
	_add_beacon(p, Vector3(2.0, 0, -2.4), C(0xc0a0ff))
	_add_mote(Vector3(p["x"], float(p["y"]) + 1.4, float(p["z"])), C(0x8f6bff), 2.2, 5)
	var shades: Array = [_base(-1.8, 0.05, 2.8, 0.2), _base(1.6, 0.05, 3.0, -0.25)]
	_add_crowd(p, _figure_mesh(C(0x4a4068), C(0xc0a0ff), {"hat": true}), shades, "sway", 0.55, 0.09, 0.1)
	var shade_kneel: Array = [_base(0.2, 0.05, 3.9, 0.0)]
	_add_crowd(p, _figure_mesh(C(0x40385c), C(0xc0a0ff), {"hat": false, "kneel": true}), shade_kneel, "kneel", 0.6, 0.08, 0.5)


# ---------------------------------------------------------------------------
# IMMORTAL COSMOS: kneelers, scholar, astral gate ruin
# ---------------------------------------------------------------------------

func _build_immortal() -> void:
	# --- immortal-gate-ruin: shattered gate of the astral palace ------------
	var p := _make_pad("immortal-gate-ruin")
	var mk := MeshKit.new()
	mk.cyl(0.85, 0.85, 8.0, C(0xd8d2c4), Vector3(-4.2, 4.0, 0))
	mk.cyl(0.85, 0.85, 4.0, C(0xd8d2c4), Vector3(4.2, 2.0, 0))
	mk.box(Vector3(1.6, 1.6, 9.0), C(0xe4ded0), Vector3(2.4, 0.8, 5.0), Vector3(0.26, 0, 0))
	mk.box(Vector3(10.4, 0.7, 1.5), C(0xcfc8ba), Vector3(0, 0.9, -1.2), Vector3(-0.12, 0, 0))
	mk.box(Vector3(1.9, 0.4, 1.9), C(0xd8b268), Vector3(-4.2, 5.4, 0))
	mk.box(Vector3(1.2, 1.2, 1.2), C(0xb9b3a4), Vector3(3.0, 1.2, 2.6), Vector3(0, 0, 0.5))
	_add_mesh(p["root"], mk, false, Vector3(-0.3, 0, 0), 0.15, 1.0)
	mk = MeshKit.new()
	mk.box(Vector3(0.5, 16.0, 0.5), C(0xdcecff), Vector3(-4.2, 8.0, 0))
	mk.box(Vector3(0.5, 8.0, 0.5), C(0xbcd4ff), Vector3(4.2, 4.0, 0))
	mk.box(Vector3(2.0, 0.2, 2.0), C(0xffe6a8), Vector3(-4.2, 5.4, 0))
	mk.torus(1.05, 0.07, C(0xffe9a8), Vector3(4.2, 3.2, 0), Vector3(1.1, 0, 0), 16, 4)
	_add_mesh(p["root"], mk, true, Vector3(-0.3, 0, 0), 0.15, 1.0, false)
	_add_banner(p, Vector3(-4.2, 5.6, 0), Color("#ffe08a"), 0.0)
	_add_beacon(p, Vector3(2.0, 0, -2.4), C(0xa8c8ff))
	_add_mote(Vector3(p["x"], float(p["y"]) + 1.2, float(p["z"])), C(0xa8c8ff), 3.2, 6)
	var kneelers: Array = [_base(-2.2, 0.05, 2.8, 0.25), _base(1.8, 0.05, 3.0, -0.2)]
	_add_crowd(p, _figure_mesh(C(0xb9c7e8), C(0xe8ecf5), {"hat": false, "kneel": true}), kneelers, "kneel", 0.6, 0.09, 0.2)
	var warden: Array = [_base(0.0, 0.05, 3.8, PI)]
	_add_crowd(p, _figure_mesh(C(0xcfd8ee), C(0xe8ecf5), {"hat": false, "sword": true}), warden, "sway", 0.5, 0.06, 0.6)

	# --- immortal-kneel: survivors before a broken god-statue ---------------
	p = _make_pad("immortal-kneel")
	mk = MeshKit.new()
	mk.box(Vector3(11.4, 0.24, 9.4), C(0x2a2f48), Vector3(0, 0.12, 0))
	mk.cyl(0.75, 1.0, 4.8, C(0xb9b3a4), Vector3(0, 2.4, -4.0))
	mk.box(Vector3(1.8, 0.9, 1.6), C(0xd6d0c2), Vector3(0.0, 5.0, -3.9), Vector3(0, 0, 0.18))
	mk.sphere(0.46, C(0xcfc8ba), Vector3(3.6, 0.5, 1.6), Vector3(1.0, 1.0, 1.0))
	mk.box(Vector3(1.4, 1.6, 1.4), C(0x8a8f9f), Vector3(-3.6, 0.8, 2.4), Vector3(0, 0, 0.4))
	_add_mesh(p["root"], mk)
	mk = MeshKit.new()
	mk.torus(1.2, 0.08, C(0xd8b268), Vector3(0, 5.4, -2.2), Vector3(1.2, 0, 0), 18, 4)
	_add_mesh(p["root"], mk, true, Vector3.ZERO, 0.0, 1.0, false)
	var kneelers2: Array = []
	for i in 5:
		var a2: float = -0.8 + float(i) * 0.4
		kneelers2.append(_base(sin(a2) * 3.2, 0.14, cos(a2) * 3.4, a2))
	_add_crowd(p, _figure_mesh(C(0xb9c7e8), C(0xe8ecf5), {"hat": false, "kneel": true}), kneelers2, "kneel", 0.6, 0.08, 0.2)
	var mourner: Array = [_base(-2.9, 0.14, -0.6, 1.3)]
	_add_crowd(p, _figure_mesh(C(0xa9b8de), C(0xe8ecf5), {"hat": false}), mourner, "sway", 0.5, 0.06, 0.0)
	_add_mote(Vector3(p["x"], float(p["y"]) + 1.2, float(p["z"]) - 1.0), C(0xa8c8ff), 3.0, 8)

	# --- immortal-scholar: a wanderer reading beside a fallen blade ---------
	p = _make_pad("immortal-scholar")
	mk = MeshKit.new()
	mk.box(Vector3(7.6, 0.24, 7.6), C(0x232a42), Vector3(0, 0.12, 0))
	mk.box(Vector3(0.05, 1.5, 0.05), C(0x8e93a8), Vector3(2.1, 0.32, 0.2), Vector3(0, 0, 1.32))
	mk.box(Vector3(1.2, 0.5, 0.8), C(0x2f3550), Vector3(-2.4, 0.37, 0.0))
	_add_mesh(p["root"], mk)
	mk = MeshKit.new()
	mk.sphere(0.22, C(0xffd98a), Vector3(0.9, 2.1, 0.5), Vector3(1.0, 1.3, 1.0))
	_add_mesh(p["root"], mk, true, Vector3.ZERO, 0.0, 1.0, false)
	var scholar: Array = [_base(0.0, 0.2, 0.0, 0.8)]
	_add_crowd(p, _figure_mesh(C(0xd8dcea), C(0x9fb6e8), {"hat": false}), scholar, "sway", 0.5, 0.055, 0.0)
	_add_mote(Vector3(p["x"] + 0.4, float(p["y"]) + 1.8, float(p["z"]) + 0.6), C(0xffd98a), 1.6, 4)


# ---------------------------------------------------------------------------
# DIVINE APEX: sermon, procession, cracked throne
# ---------------------------------------------------------------------------

func _build_divine() -> void:
	# --- divine-sermon: celestial preacher and kneeling host ----------------
	var p := _make_pad("divine-sermon")
	var mk := MeshKit.new()
	mk.cyl(3.5, 3.5, 0.8, C(0xece6d8), Vector3(0, 0.4, 0))
	mk.cyl(2.3, 2.3, 0.5, C(0xd8b268), Vector3(0, 1.05, 0), Vector3.ZERO, 14)
	mk.box(Vector3(0.9, 2.8, 0.1), C(0xf2c14e), Vector3(2.6, 2.2, 0.0))
	for px in [-4.4, 4.4]:
		mk.cyl(0.55, 0.55, 10.0, C(0xe8e2d4), Vector3(px, 5.0, -0.8), Vector3.ZERO, 10)
	mk.box(Vector3(10.0, 0.6, 1.4), C(0xd8b268), Vector3(0, 10.2, -0.8))
	_add_mesh(p["root"], mk)
	mk = MeshKit.new()
	mk.torus(0.8, 0.07, C(0xffe9a8), Vector3(0, 2.5, 0.3), Vector3(PI * 0.5, 0, 0), 16, 4)
	_add_mesh(p["root"], mk, true, Vector3.ZERO, 0.0, 1.0, false)
	var preacher2: Array = [_base(0.0, 0.95, 0.4, PI)]
	_add_crowd(p, _figure_mesh(C(0xe8c473), C(0x8a2a28), {"hat": false}), preacher2, "point", 0.9, 0.2, 0.0)
	var host: Array = []
	for i in 9:
		var a3: float = -1.1 + float(i) * 0.27
		host.append(_base(sin(a3) * 4.4, 0.12, cos(a3) * 4.4 + 0.3, a3))
	_add_crowd(p, _figure_mesh(C(0xf0e9da), C(0xd8b268), {"hat": false, "kneel": true}), host, "kneel", 0.7, 0.09, 0.5)
	_add_mote(Vector3(p["x"], float(p["y"]) + 2.4, float(p["z"])), C(0xffe08a), 3.2, 8)

	# --- divine-procession: five celestial figures swaying in a row ---------
	p = _make_pad("divine-procession")
	mk = MeshKit.new()
	mk.box(Vector3(16.0, 0.24, 6.0), C(0xe6dfd0), Vector3(0, 0.12, 0))
	for bx in [-7.0, 7.0]:
		mk.cyl(0.08, 0.08, 3.6, C(0xd8b268), Vector3(bx, 1.8, 0.0))
		mk.box(Vector3(2.2, 1.8, 0.08), C(0x8a2a28), Vector3(bx, 2.6, 0.0))
	_add_mesh(p["root"], mk)
	_add_banner(p, Vector3(-7.0, 2.6, 0.0), Color("#8a2a28"), 0.0)
	_add_banner(p, Vector3(7.0, 2.6, 0.0), Color("#8a2a28"), 0.0)
	var procs: Array = []
	for i in 5:
		procs.append(_base(-4.4 + float(i) * 2.2, 0.14, 0.4 if i % 2 == 1 else -0.4, PI + (0.2 if i % 2 == 1 else -0.2)))
	_add_crowd(p, _figure_mesh(C(0xf4efe4), C(0xd8b268), {"hat": false}), procs, "sway", 0.8, 0.07, 0.3)
	_add_mote(Vector3(p["x"], float(p["y"]) + 1.4, float(p["z"]) + 1.2), C(0xffe0b0), 2.4, 6)

	# --- divine-throne-ruin: the cracked throne of the fallen sovereign -----
	p = _make_pad("divine-throne-ruin")
	mk = MeshKit.new()
	mk.box(Vector3(13.0, 0.6, 11.0), C(0xd9d2c4), Vector3(0, 0.3, 0))
	mk.box(Vector3(10.5, 0.7, 8.6), C(0xe8e0d2), Vector3(0, 0.95, 0.6))
	mk.box(Vector3(8.2, 0.7, 6.6), C(0xf1ebdd), Vector3(0, 1.6, 0.9))
	mk.box(Vector3(6.2, 5.4, 1.5), C(0xf1ebdd), Vector3(0, 3.4, -3.0), Vector3(0, 0, 0.06))
	mk.box(Vector3(1.6, 7.0, 1.4), C(0xe8e0d2), Vector3(-3.6, 4.6, -2.6), Vector3(0, 0, 0.12))
	mk.box(Vector3(1.6, 6.0, 1.4), C(0xe8e0d2), Vector3(3.6, 4.2, -2.6), Vector3(0, 0, -0.1))
	mk.box(Vector3(3.0, 1.0, 4.0), C(0xe8e0d2), Vector3(0, 2.4, 1.3))
	mk.box(Vector3(0.6, 1.2, 3.6), C(0xcfc6b6), Vector3(-1.9, 2.2, 1.3))
	mk.box(Vector3(0.6, 1.2, 3.6), C(0xcfc6b6), Vector3(1.9, 2.2, 1.3))
	mk.box(Vector3(2.6, 2.0, 1.2), C(0xcfc6b6), Vector3(3.0, 5.2, -2.2), Vector3(0, 0, -0.5))
	mk.box(Vector3(2.2, 1.8, 1.6), C(0xe2dbcc), Vector3(4.6, 1.0, 3.2), Vector3(0, 0, 0.5))
	_add_mesh(p["root"], mk, false, Vector3(0, 0, 0.4), 0.35, 0.55)
	mk = MeshKit.new()
	mk.box(Vector3(6.0, 0.18, 1.5), C(0xffe8b0), Vector3(0, 7.0, -2.62))
	mk.box(Vector3(8.2, 0.14, 0.5), C(0xffe9a8), Vector3(0, 1.65, 4.2))
	mk.cone(0.95, 1.9, C(0xffe8b0), Vector3(0, 8.5, -2.6))
	mk.torus(1.05, 0.08, C(0xd8b268), Vector3(-4.2, 2.0, 2.6), Vector3(1.0, 0.3, 0.3), 16, 4)
	_add_mesh(p["root"], mk, true, Vector3(0, 0, 0.4), 0.35, 0.55, false)
	_add_beacon(p, Vector3(2.6, 0, -2.2), C(0xffd98a))
	_add_mote(Vector3(p["x"], float(p["y"]) + 1.2, float(p["z"]) + 1.0), C(0xffd9a0), 2.2, 6)
	var guards: Array = [_base(-3.0, 0.05, 3.4, -2.6), _base(3.0, 0.05, 3.4, 2.6)]
	_add_crowd(p, _figure_mesh(C(0xf0e9da), C(0xd8b268), {"hat": false, "sword": true}), guards, "sway", 0.55, 0.06, 0.0)
	var herald: Array = [_base(0.0, 0.05, 4.3, PI)]
	_add_crowd(p, _figure_mesh(C(0xe8c473), C(0x8a2a28), {"hat": false}), herald, "point", 0.8, 0.16, 0.3)


# ---------------------------------------------------------------------------
# Roadside life (from src/game/livingWorld.ts)
# ---------------------------------------------------------------------------

func _villager_mesh(pole: bool) -> ArrayMesh:
	var key := "villager_pole" if pole else "villager_broom"
	if _mesh_cache.has(key):
		return _mesh_cache[key]
	var mk := MeshKit.new()
	var robe := C(0x4a3626)
	var trim := C(0x8a6a48)
	var profile: Array = [Vector2(0.0, 0.0), Vector2(0.52, 0.06), Vector2(0.4, 0.7), Vector2(0.26, 1.28), Vector2(0.3, 1.44), Vector2(0.14, 1.55), Vector2(0.0, 1.58)]
	mk.lathe(profile, robe, Vector3.ZERO, Vector3.ZERO, Vector3.ONE, 10)
	mk.torus(0.3, 0.085, trim, Vector3(0, 1.0, 0), Vector3(PI * 0.5, 0, 0), 10, 4)
	mk.cone(0.17, 0.6, trim, Vector3(-0.34, 1.18, 0.0), Vector3(0, 0, 0.62))
	mk.cone(0.17, 0.6, trim, Vector3(0.34, 1.18, 0.0), Vector3(0, 0, -0.62))
	mk.sphere(0.19, C(C_SKIN), Vector3(0, 1.68, 0))
	mk.sphere(0.19, C(C_HAIR), Vector3(0, 1.76, 0.02), Vector3(1.02, 0.55, 1.02))
	mk.cone(0.36, 0.26, C(C_STRAW), Vector3(0, 1.88, 0))
	if pole:
		mk.box(Vector3(1.7, 0.06, 0.06), C(0x7a5a36), Vector3(0, 1.42, 0.2))
		mk.cone(0.3, 0.32, C(0xb79a63), Vector3(-0.8, 1.08, 0.2))
		mk.cone(0.3, 0.32, C(0xb79a63), Vector3(0.8, 1.08, 0.2))
	else:
		mk.box(Vector3(0.05, 1.35, 0.05), C(0x7a5a36), Vector3(0.38, 0.75, -0.28), Vector3(0.35, 0, 0))
		mk.cone(0.22, 0.32, C(0xb79a63), Vector3(0.38, 0.15, -0.4), Vector3(PI, 0, 0))
	var mesh := mk.commit()
	_mesh_cache[key] = mesh
	return mesh


func _build_walkers() -> void:
	for i in VILLAGER_SPOTS.size():
		var v: Dictionary = VILLAGER_SPOTS[i]
		var cx: float = WorldData.path_center_x(float(v["z"])) + float(v["x"])
		var mi := MeshInstance3D.new()
		mi.name = "Villager_%d" % i
		mi.mesh = _villager_mesh(bool(v["pole"]))
		mi.material_override = _mat
		mi.scale = Vector3(FIG_SCALE, FIG_SCALE, FIG_SCALE)
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
		add_child(mi)
		_walkers.append({
			"node": mi, "ox": cx, "oz": float(v["z"]), "ax": float(v["ax"]), "az": float(v["az"]),
			"range": float(v["range"]), "speed": float(v["speed"]), "phase": float(i) * 1.4, "z": float(v["z"]),
		})


func _build_sect_formations() -> void:
	var mesh := _figure_mesh(C(0xdce9e2), C(0x2f9c80), {"hat": false, "sword": true})
	for f in SECT_FORMATIONS.size():
		var fz: float = float(SECT_FORMATIONS[f]["z"])
		var cx: float = WorldData.path_center_x(fz) + float(SECT_FORMATIONS[f]["ox"])
		var bases: Array = []
		for i in 6:
			var col := i % 3
			var row := i / 3
			var dx: float = cx + float(col - 1) * 2.1
			var dz: float = fz + float(row) * 2.4
			bases.append(_base(dx, WorldData.ground_height_at(dx, dz) + 0.05, dz, PI))
		var mmi := MultiMeshInstance3D.new()
		mmi.name = "SectFormation_%d" % f
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.mesh = mesh
		mm.instance_count = bases.size()
		mmi.multimesh = mm
		mmi.material_override = _mat
		mmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
		add_child(mmi)
		var entry := {"mmi": mmi, "mm": mm, "bases": bases, "kind": "lunge", "speed": 1.7, "amp": 0.36, "phase": float(i_phase(f)), "scale": 0.98, "z": fz}
		_crowds.append(entry)
		_update_crowd(entry, 0.0)


static func i_phase(f: int) -> float:
	return float(f) * 0.9


func _build_duels() -> void:
	# Spiritual Mountain: Jade Sect cultivators against yao spirit-beasts.
	var cult_mesh := _figure_mesh(C(0xdce9e2), C(0x2f9c80), {"hat": false})
	var yao_mesh := _yao_mesh()
	for i in YAO_DUELS.size():
		var d: Dictionary = YAO_DUELS[i]
		var z: float = float(d["z"])
		var cx: float = WorldData.path_center_x(z) + float(d["ox"])
		var cy: float = WorldData.ground_height_at(cx, z)
		_add_duel(Vector3(cx, cy, z), 2.7, 2.3, float(d["ph"]), C(int(d["cA"])), C(int(d["cB"])), cult_mesh, yao_mesh, 1.24, 1.32, 0.0)
	# Xuan Abyss: xiandao and modao adepts circling above the chasm edge.
	var xian_mesh := _figure_mesh(C(0xd8e6f2), C(0x2f6f96), {"hat": false})
	var mo_mesh := _figure_mesh(C(0x3a1f28), C(0x9a2222), {"hat": true})
	for j in XIAN_MO_DUELS.size():
		var x: Dictionary = XIAN_MO_DUELS[j]
		var z2: float = float(x["z"])
		var cx2: float = WorldData.path_center_x(z2) + float(x["ox"])
		var cy2: float = WorldData.ground_height_at(cx2, z2) + float(x["hy"])
		_add_duel(Vector3(cx2, cy2, z2), 3.2, 2.8, float(x["ph"]), C(0x7ef9ff), C(0xe82e6b), xian_mesh, mo_mesh, 1.2, 1.24, float(x["hy"]))


func _add_duel(center: Vector3, radius: float, speed: float, phase: float, col_a: Color, col_b: Color, mesh_a: ArrayMesh, mesh_b: ArrayMesh, scale_a: float, scale_b: float, hover: float) -> void:
	var a := Node3D.new()
	a.name = "DuelA"
	var ma := MeshInstance3D.new()
	ma.mesh = mesh_a
	ma.material_override = _mat
	ma.scale = Vector3(scale_a, scale_a, scale_a)
	ma.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	a.add_child(ma)
	# Spirit blade / orb glow in the fighter's colour.
	var glow := MeshInstance3D.new()
	var gmk := MeshKit.new()
	gmk.box(Vector3(0.09, 1.6, 0.09), Color.WHITE, Vector3(0.55, 1.65, -0.35), Vector3(0.55, 0, 0.3))
	glow.mesh = gmk.commit()
	glow.material_override = _glow_for(col_a)
	glow.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	a.add_child(glow)
	add_child(a)

	var b := Node3D.new()
	b.name = "DuelB"
	var mb := MeshInstance3D.new()
	mb.mesh = mesh_b
	mb.material_override = _mat
	mb.scale = Vector3(scale_b, scale_b, scale_b)
	mb.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	b.add_child(mb)
	var glow2 := MeshInstance3D.new()
	glow2.mesh = glow.mesh
	glow2.material_override = _glow_for(col_b)
	glow2.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	glow2.position = Vector3(-0.5, 1.5, -0.4)
	b.add_child(glow2)
	add_child(b)

	var bolt := MeshInstance3D.new()
	bolt.name = "DuelBolt"
	var bmk := MeshKit.new()
	bmk.octa(0.36, Color.WHITE, Vector3.ZERO, Vector3(1.0, 1.3, 1.0))
	bolt.mesh = bmk.commit()
	bolt.material_override = _glow_for(col_a.lerp(col_b, 0.35))
	bolt.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(bolt)

	_duels.append({
		"a": a, "b": b, "bolt": bolt, "center": center, "radius": radius,
		"speed": speed, "phase": phase, "hover": hover, "z": center.z,
	})


func _ferry_boat_node() -> Node3D:
	var node := Node3D.new()
	node.name = "SoulFerryBoat"
	var mk := MeshKit.new()
	mk.box(Vector3(1.6, 0.55, 4.4), C(0x3d281f), Vector3(0, 0.0, 0))
	mk.cone(0.66, 2.0, C(0x46301f), Vector3(0, 0.05, -3.1), Vector3(-PI * 0.5, 0, 0))
	mk.cone(0.7, 1.6, C(0x3a261c), Vector3(0, 0.08, 3.0), Vector3(PI * 0.5, 0, 0))
	mk.box(Vector3(1.3, 0.12, 1.8), C(0x2a2036), Vector3(0, 1.2, 0.1))
	for cx in [-0.58, 0.58]:
		for cz in [-0.7, 0.9]:
			mk.cyl(0.05, 0.05, 1.1, C(0x2a2036), Vector3(cx, 0.65, cz))
	var hull := MeshInstance3D.new()
	hull.mesh = mk.commit()
	hull.material_override = _mat
	hull.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	node.add_child(hull)
	var boatman := MeshInstance3D.new()
	boatman.mesh = _figure_mesh(C(0x2a2440), C(0xffb0a0), {"hat": true})
	boatman.material_override = _mat
	boatman.position = Vector3(0, 0.3, 1.3)
	boatman.scale = Vector3(0.95, 0.95, 0.95)
	node.add_child(boatman)
	var lmk := MeshKit.new()
	lmk.octa(0.4, Color.WHITE, Vector3(0, 1.7, -1.8), Vector3(0.8, 1.2, 0.8))
	var lantern := MeshInstance3D.new()
	lantern.mesh = lmk.commit()
	lantern.material_override = _glow_for(C(0xff8a8a))
	lantern.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	node.add_child(lantern)
	var pole := MeshInstance3D.new()
	var pmk := MeshKit.new()
	pmk.cyl(0.04, 0.04, 0.9, C(0x2a2036), Vector3(0, 1.05, -1.8))
	pole.mesh = pmk.commit()
	pole.material_override = _mat
	node.add_child(pole)
	return node


func _build_ferry_boats() -> void:
	for f in FERRY_BOAT_COUNT:
		var node := _ferry_boat_node()
		add_child(node)
		_boats.append({
			"node": node,
			"speed": 2.6 + float(f % 2) * 0.7,
			"phase": float(f) * 54.0,
			"x_off": 30.0 + float(f % 2) * 3.6,
		})


# ---------------------------------------------------------------------------
# Motes
# ---------------------------------------------------------------------------

func _glow_texture() -> GradientTexture2D:
	var g := Gradient.new()
	g.set_color(0, Color(1, 1, 1, 1))
	g.set_color(1, Color(1, 1, 1, 0))
	var t := GradientTexture2D.new()
	t.gradient = g
	t.fill = GradientTexture2D.FILL_RADIAL
	t.fill_from = Vector2(0.5, 0.5)
	t.fill_to = Vector2(1.0, 0.5)
	t.width = 32
	t.height = 32
	return t


func _build_motes() -> void:
	if _motes.is_empty():
		return
	_mote_mm = MultiMesh.new()
	_mote_mm.transform_format = MultiMesh.TRANSFORM_3D
	_mote_mm.use_colors = true
	var q := QuadMesh.new()
	q.size = Vector2(0.42, 0.42)
	_mote_mm.mesh = q
	_mote_mm.instance_count = _motes.size()
	_mote_mat = StandardMaterial3D.new()
	_mote_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_mote_mat.vertex_color_use_as_albedo = true
	_mote_mat.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	_mote_mat.billboard_keep_scale = true
	_mote_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	_mote_mat.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	_mote_mat.albedo_texture = _glow_texture()
	_mote_mat.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
	var mmi := MultiMeshInstance3D.new()
	mmi.name = "VignetteMotes"
	mmi.multimesh = _mote_mm
	mmi.material_override = _mote_mat
	mmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mmi.custom_aabb = AABB(Vector3(-200, -40, -900), Vector3(400, 400, 1500))
	add_child(mmi)


func _update_motes(elapsed: float, viewer_z: float) -> void:
	if _mote_mm == null:
		return
	for i in _motes.size():
		var m: Dictionary = _motes[i]
		var base: Vector3 = m["base"]
		var near: bool = absf(viewer_z - float(m["z"])) < 140.0
		if not near:
			_mote_mm.set_instance_transform(i, Transform3D(Basis.from_scale(Vector3.ZERO), base))
			continue
		var ph: float = fposmod(elapsed * float(m["speed"]) + float(m["phase"]), 1.0)
		var pos := Vector3(
			base.x + sin(elapsed * 0.7 + float(m["phase"]) * 6.28) * 0.35,
			base.y + ph * float(m["rise"]),
			base.z + cos(elapsed * 0.6 + float(m["phase"]) * 6.28) * 0.35)
		_mote_mm.set_instance_transform(i, Transform3D(Basis.IDENTITY, pos))
		var fade: float = sin(ph * PI) * 0.9
		var tint: Color = m["tint"]
		_mote_mm.set_instance_color(i, Color(tint.r * fade, tint.g * fade, tint.b * fade, fade))


# ---------------------------------------------------------------------------
# Autonomous Xuan roadside skirmish: gather, clash, aftermath, rest (72 s loop)
# ---------------------------------------------------------------------------

static func skirmish_phase(elapsed: float) -> String:
	var t: float = fposmod(elapsed, SKIRMISH_PERIOD)
	if t < SKIRMISH_GATHER_AT:
		return "rest"
	if t < SKIRMISH_CLASH_AT:
		return "gather"
	if t < SKIRMISH_AFTER_AT:
		return "clash"
	return "aftermath"


func _build_skirmish() -> void:
	var z := SKIRMISH_Z
	var x: float = WorldData.path_center_x(z) + SKIRMISH_X_OFFSET
	var y: float = WorldData.ground_height_at(x, z)
	var root := Node3D.new()
	root.name = "XuanSkirmish"
	root.position = Vector3(x, y, z)
	root.visible = false
	add_child(root)
	var xian_mesh := _figure_mesh(C(0xd8e6f2), C(0x2f6f96), {"hat": false, "sword": true})
	var mo_mesh := _figure_mesh(C(0x3a1f28), C(0x9a2222), {"hat": true, "sword": true})
	var a := MeshInstance3D.new()
	a.mesh = xian_mesh
	a.material_override = _mat
	a.scale = Vector3(1.2, 1.2, 1.2)
	a.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	root.add_child(a)
	var b := MeshInstance3D.new()
	b.mesh = mo_mesh
	b.material_override = _mat
	b.scale = Vector3(1.24, 1.24, 1.24)
	b.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	root.add_child(b)
	var blade := MeshKit.new()
	blade.box(Vector3(0.09, 1.5, 0.09), Color.WHITE, Vector3(0.55, 1.9, -0.4), Vector3(0.5, 0, 0.3))
	var blade_mesh := blade.commit()
	var glow_a := MeshInstance3D.new()
	glow_a.mesh = blade_mesh
	glow_a.material_override = _glow_for(Color("#7ef9ff"))
	glow_a.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	a.add_child(glow_a)
	var glow_b := MeshInstance3D.new()
	glow_b.mesh = blade_mesh
	glow_b.material_override = _glow_for(Color("#ff4d6d"))
	glow_b.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	b.add_child(glow_b)
	var bolt := MeshInstance3D.new()
	var bmk := MeshKit.new()
	bmk.octa(0.32, Color.WHITE, Vector3.ZERO, Vector3(1.0, 1.25, 1.0))
	bolt.mesh = bmk.commit()
	bolt.material_override = _glow_for(Color("#ffd0e0"))
	bolt.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	root.add_child(bolt)
	# The fallen banner and scorch mark left behind after the clash.
	var flag := MeshInstance3D.new()
	var fmk := MeshKit.new()
	fmk.cyl(0.05, 0.06, 3.2, C(0x6a5a48), Vector3(0.0, 1.6, 0.0), Vector3(0, 0, 0.08), 6)
	fmk.box(Vector3(0.05, 0.05, 1.6), C(0x6a5a48), Vector3(0.0, 3.1, 0.7), Vector3(0, 0, 0))
	fmk.box(Vector3(0.04, 1.05, 1.35), C(0xa8283a), Vector3(0.02, 2.52, 0.72), Vector3(0, 0, 0.06))
	fmk.box(Vector3(0.04, 0.14, 1.35), C(0xe0b96a), Vector3(0.02, 2.05, 0.72), Vector3(0, 0, 0.06))
	flag.mesh = fmk.commit()
	flag.material_override = _mat
	flag.position = Vector3(1.7, 0.0, 1.1)
	flag.rotation.y = 0.45
	flag.visible = false
	root.add_child(flag)
	var scorch := MeshInstance3D.new()
	var smk := MeshKit.new()
	smk.octa(1.5, C(0x1c1220), Vector3.ZERO, Vector3(1.3, 0.04, 1.3))
	smk.octa(0.9, C(0x2e1a2e), Vector3(0.8, 0.02, 0.4), Vector3(1.1, 0.05, 1.1))
	scorch.mesh = smk.commit()
	scorch.material_override = _mat
	scorch.position = Vector3(0.2, 0.06, 0.3)
	scorch.visible = false
	root.add_child(scorch)
	_skirmish = {
		"root": root, "a": a, "b": b, "glow_a": glow_a, "glow_b": glow_b, "bolt": bolt,
		"flag": flag, "scorch": scorch, "center": root.position, "z": z,
	}


func _update_skirmish(elapsed: float, viewer_z: float, pilgrim_pos: Vector3) -> void:
	if _skirmish.is_empty():
		return
	var root: Node3D = _skirmish["root"]
	var near: bool = absf(viewer_z - float(_skirmish["z"])) < 150.0
	var phase: String = skirmish_phase(elapsed)
	if not near or phase == "rest":
		root.visible = false
		_sk_state = "rest"
		if phase == "rest":
			_sk_notice_at = -1.0
			_sk_outcome = "fall"
		return
	root.visible = true
	var t: float = fposmod(elapsed, SKIRMISH_PERIOD)
	var a: MeshInstance3D = _skirmish["a"]
	var b: MeshInstance3D = _skirmish["b"]
	var bolt: MeshInstance3D = _skirmish["bolt"]
	var flag: MeshInstance3D = _skirmish["flag"]
	var scorch: MeshInstance3D = _skirmish["scorch"]
	var glow_a: MeshInstance3D = _skirmish["glow_a"]
	var glow_b: MeshInstance3D = _skirmish["glow_b"]
	var ctr: Vector3 = _skirmish["center"]
	var pil_dx: float = pilgrim_pos.x - ctr.x
	var pil_dz: float = pilgrim_pos.z - ctr.z
	var pil_dist: float = sqrt(pil_dx * pil_dx + pil_dz * pil_dz)
	# Reaction to the pilgrim: if they come close during gather or clash, both adepts halt
	# and turn to face them. This changes the outcome from a fallen modao adept to a rout.
	if (phase == "gather" or phase == "clash") and pil_dist < SKIRMISH_NOTICE_RADIUS and _sk_notice_at < 0.0:
		_sk_notice_at = elapsed
		_sk_outcome = "flee"
	var pausing: bool = (phase == "gather" or phase == "clash") and _sk_notice_at >= 0.0 and elapsed < _sk_notice_at + SKIRMISH_NOTICE_PAUSE
	var escalated: bool = phase == "clash" and _sk_notice_at >= 0.0 and not pausing
	a.visible = true
	b.visible = true
	match phase:
		"gather":
			var u: float = clampf((t - SKIRMISH_GATHER_AT) / (SKIRMISH_CLASH_AT - SKIRMISH_GATHER_AT), 0.0, 1.0)
			if pausing:
				# Freeze both adepts at the pose they held when they spotted the pilgrim.
				var t_notice: float = fposmod(_sk_notice_at, SKIRMISH_PERIOD)
				var un: float = clampf((t_notice - SKIRMISH_GATHER_AT) / (SKIRMISH_CLASH_AT - SKIRMISH_GATHER_AT), 0.0, 1.0)
				u = un
			var dist: float = lerpf(9.5, 3.4, u)
			a.position = Vector3(-dist, 0.05 + (0.0 if pausing else absf(sin(t * 5.0)) * 0.04), 0.0)
			b.position = Vector3(dist, 0.05 + (0.0 if pausing else absf(sin(t * 5.0 + 1.0)) * 0.04), 0.0)
			if pausing:
				a.rotation = Vector3(0, atan2(-(pil_dx + dist), -(pil_dz)), 0)
				b.rotation = Vector3(0, atan2(-(pil_dx - dist), -(pil_dz)), 0)
			else:
				a.rotation = Vector3(0, -PI * 0.5, 0)
				b.rotation = Vector3(0, PI * 0.5, 0)
			bolt.visible = false
			flag.visible = false
			scorch.visible = false
			glow_a.visible = true
			glow_b.visible = true
			_sk_state = "notice" if pausing else "gather"
		"clash":
			var ang: float
			if pausing:
				var tc: float = maxf(float(SKIRMISH_CLASH_AT), fposmod(_sk_notice_at, SKIRMISH_PERIOD))
				ang = (tc - SKIRMISH_CLASH_AT) * 1.65
			else:
				ang = (t - SKIRMISH_CLASH_AT) * (2.35 if escalated else 1.65)
			var ax: float = cos(ang) * 2.6
			var az: float = sin(ang) * 2.6
			var bx: float = -ax
			var bz: float = -az
			if pausing:
				a.position = Vector3(ax, 0.08, az)
				b.position = Vector3(bx, 0.3, bz)
				a.rotation = Vector3(0, atan2(-(pil_dx - ax), -(pil_dz - az)), 0)
				b.rotation = Vector3(0, atan2(-(pil_dx - bx), -(pil_dz - bz)), 0)
				bolt.visible = false
				_sk_state = "notice"
				glow_a.visible = true
				glow_b.visible = true
			else:
				a.position = Vector3(ax, 0.08 + sin(t * 4.2) * 0.28, az)
				b.position = Vector3(bx, 0.3 + sin(t * 5.1 + 0.7) * 0.36, bz)
				a.rotation = Vector3(-0.14 * sin(t * 4.4), atan2(-(bx - ax), -(bz - az)), 0)
				b.rotation = Vector3(-0.2 * sin(t * 5.3 + 0.7), atan2(-(ax - bx), -(az - bz)), 0)
				bolt.visible = true
				bolt.position = Vector3((ax + bx) * 0.5, 1.6 + sin(t * 6.4) * 0.5, (az + bz) * 0.5)
				var pulse: float = (0.55 + 0.45 * absf(sin(t * 6.2))) * (1.35 if escalated else 1.0)
				bolt.scale = Vector3(pulse, pulse, pulse)
				bolt.rotation.y = t * (4.2 if escalated else 3.0)
				_sk_state = "escalate" if escalated else "clash"
				glow_a.visible = true
				glow_b.visible = true
			flag.visible = false
			scorch.visible = false
		"aftermath":
			var t2: float = t - SKIRMISH_AFTER_AT
			flag.visible = true
			scorch.visible = true
			bolt.visible = false
			glow_a.visible = false
			glow_b.visible = false
			flag.rotation.z = sin(t * 2.2) * 0.04
			if _sk_outcome == "flee":
				# The modao adept breaks away and escapes up the hillside; the xiandao victor
				# lowers their blade and remains standing beside the abandoned banner.
				a.position = Vector3(-1.9, 0.05 + absf(sin(t * 2.0)) * 0.02, 0.3)
				a.rotation = Vector3(0, PI * 0.6, 0)
				a.visible = t2 < 16.0
				b.visible = t2 < 2.6
				b.position = Vector3(1.5 - t2 * 4.2, 0.1 + absf(sin(t2 * 7.0)) * 0.35, 0.2)
				b.rotation = Vector3(-0.25, PI * 0.5, 0)
				_sk_state = "aftermath-flee"
			else:
				# The modao adept falls and fades; the xiandao victor sheathes and walks off.
				b.position = Vector3(1.5, 0.22 - clampf((t2 - 5.0) * 0.12, 0.0, 0.9), 0.2)
				b.rotation = Vector3(-PI * 0.5, 0.4, 0.0)
				b.visible = t2 < 13.0
				a.position = Vector3(-2.2 - minf(t2, 12.0) * 0.35, 0.05 + absf(sin(t * 4.0)) * 0.04, 0.4 + t2 * 0.12)
				a.rotation = Vector3(0, PI * 0.5, 0)
				a.visible = t2 < 17.2
				_sk_state = "aftermath-fall"


func skirmish_state() -> String:
	return _sk_state


func skirmish_outcome() -> String:
	return _sk_outcome


func _build_dialogue_spots() -> void:
	_dialogue_spots.clear()
	for def in Dialogue.SPOTS:
		var pad: Dictionary = {}
		for p in _pads:
			if p["id"] == String(def["pad"]):
				pad = p
				break
		if pad.is_empty():
			continue
		var root: Node3D = pad["root"]
		var local: Vector3 = def["local"]
		var wp: Vector3 = root.position + local
		var rec: Dictionary = def.duplicate(true)
		rec["x"] = wp.x
		rec["y"] = wp.y
		rec["z"] = wp.z
		_dialogue_spots.append(rec)


func dialogue_spots() -> Array:
	return _dialogue_spots


func dialogue_spot_near(pos: Vector3, radius: float) -> Dictionary:
	for s in _dialogue_spots:
		if Vector2(pos.x - float(s["x"]), pos.z - float(s["z"])).length() <= radius:
			return s
	return {}


# ---------------------------------------------------------------------------
# Per-frame update
# ---------------------------------------------------------------------------

func update(elapsed: float, viewer_z: float, pilgrim_pos: Vector3 = Vector3(1.0e9, 0.0, 1.0e9)) -> void:
	if not _built:
		return
	for pad in _pads:
		var root: Node3D = pad["root"]
		root.visible = absf(viewer_z - float(pad["z"])) < VIEW_RANGE + 20.0
	for c in _crowds:
		var near: bool = absf(viewer_z - float(c["z"])) < VIEW_RANGE
		(c["mmi"] as MultiMeshInstance3D).visible = near
		if near:
			_update_crowd(c, elapsed)
	for b in _beacons:
		if absf(viewer_z - float(b["z"])) < VIEW_RANGE + 20.0:
			var a: float = 0.78 + 0.22 * sin(elapsed * 1.3 + float(b["phase"]))
			var mat: StandardMaterial3D = b["mat"]
			mat.albedo_color.a = 0.32 * a
			var cm: StandardMaterial3D = b["core_mat"]
			cm.albedo_color.a = 0.55 * a

	for w in _walkers:
		var wn: Node3D = w["node"]
		var near_w: bool = absf(viewer_z - float(w["z"])) < WALK_RANGE
		wn.visible = near_w
		if not near_w:
			continue
		var t: float = elapsed * float(w["speed"]) + float(w["phase"])
		var s: float = sin(t)
		var axis := Vector3(float(w["ax"]), 0.0, float(w["az"])).normalized()
		var px: float = float(w["ox"]) + axis.x * s * float(w["range"])
		var pz: float = float(w["oz"]) + axis.z * s * float(w["range"])
		wn.position = Vector3(px, WorldData.ground_height_at(px, pz) + absf(sin(t * 2.0)) * 0.04, pz)
		var dir := axis * cos(t)
		if dir.length() > 0.01:
			wn.rotation.y = atan2(-dir.x, -dir.z)

	for d in _duels:
		var near_d: bool = absf(viewer_z - float(d["z"])) < 150.0
		var na: Node3D = d["a"]
		var nb: Node3D = d["b"]
		var bolt: Node3D = d["bolt"]
		na.visible = near_d
		nb.visible = near_d
		bolt.visible = near_d
		if not near_d:
			continue
		var td: float = elapsed * float(d["speed"]) + float(d["phase"])
		var ctr: Vector3 = d["center"]
		var rad: float = float(d["radius"])
		var ax: float = ctr.x + cos(td) * rad
		var az: float = ctr.z + sin(td) * rad
		var bx: float = ctr.x + cos(td + PI) * rad
		var bz: float = ctr.z + sin(td + PI) * rad
		na.position = Vector3(ax, ctr.y + 0.05 + sin(td * 2.3) * 0.25, az)
		nb.position = Vector3(bx, ctr.y + 0.45 + sin(td * 1.7) * 0.35, bz)
		na.rotation.y = atan2(-(bx - ax), -(bz - az))
		nb.rotation.y = atan2(-(ax - bx), -(az - bz))
		na.rotation.x = -0.12 * sin(td * 2.1)
		nb.rotation.x = -0.2 * sin(td * 2.6 + 0.7)
		bolt.position = Vector3((ax + bx) * 0.5, ctr.y + 1.5 + sin(td * 3.4) * 0.5, (az + bz) * 0.5)
		var pulse: float = 0.6 + 0.4 * absf(sin(td * 4.2))
		bolt.scale = Vector3(pulse, pulse, pulse)
		bolt.rotation.y = td * 1.8

	for fb in _boats:
		var bn: Node3D = fb["node"]
		var active: bool = viewer_z < 20.0 and viewer_z > -300.0
		bn.visible = active
		if not active:
			continue
		var travel: float = fposmod(elapsed * float(fb["speed"]) + float(fb["phase"]), 224.0)
		var bz2: float = -26.0 - travel
		var x_off: float = float(fb["x_off"])
		var bx2: float = WorldData.path_center_x(bz2) + x_off + sin(elapsed * 0.4 + float(fb["phase"])) * 0.8
		var by2: float = WorldData.base_elevation_at_z(bz2) - 7.0 + sin(elapsed * 1.1 + float(fb["phase"])) * 0.25
		bn.position = Vector3(bx2, by2, bz2)
		var ahead_x: float = WorldData.path_center_x(bz2 - 2.0) + x_off
		bn.rotation.y = atan2(-(ahead_x - bx2), 2.0)
		bn.rotation.z = sin(elapsed * 1.4 + float(fb["phase"])) * 0.05

	_update_skirmish(elapsed, viewer_z, pilgrim_pos)
	_update_motes(elapsed, viewer_z)


# ---------------------------------------------------------------------------
# Introspection helpers (tests, debug overlay)
# ---------------------------------------------------------------------------

func pad_report() -> Array:
	var out: Array = []
	for p in _pads:
		out.append({
			"id": p["id"], "x": snappedf(float(p["x"]), 0.01), "y": snappedf(float(p["y"]), 0.01),
			"z": snappedf(float(p["z"]), 0.01), "figures": int(p["figures"]), "kinds": (p["kinds"] as Array).duplicate(),
		})
	return out


func pad_figures(id: String) -> int:
	for p in _pads:
		if p["id"] == id:
			return int(p["figures"])
	return 0


func near_pad_ids(viewer_z: float) -> Array:
	var out: Array = []
	for p in _pads:
		if absf(viewer_z - float(p["z"])) < 110.0:
			out.append(p["id"])
	return out


func debug(viewer_z: float) -> Dictionary:
	return {
		"pads": _pads.size(), "crowds": _crowds.size(), "walkers": _walkers.size(),
		"duels": _duels.size(), "boats": _boats.size(), "motes": _motes.size(),
		"near_pads": near_pad_ids(viewer_z),
		"skirmish": not _skirmish.is_empty(), "skirmish_z": SKIRMISH_Z,
		"dialogue_spots": _dialogue_spots.size(),
	}
