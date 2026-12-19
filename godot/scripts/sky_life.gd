class_name SkyLife
extends Node3D
## Living sky: Yunhe Long (a serpentine dragon built from body segments that
## follow its route with a travelling wave), Wutong Fenghuang (nests, preens,
## flies), Qingyan Qilin, spirit cranes, underworld spirit koi, astral koi and
## drifting wish lanterns.
## All motion is deterministic from elapsed time; Qilin reacts to the pilgrim.
## Ordering of path points: index 0 is the head, the tail trails behind.

const DRAGON_LENGTH := 72.0
const FENGHUANG_YAW_FIX := 0.0
const CRANE_YAW_FIX := 0.0
const QILIN_NOTICE_RADIUS := 24.0
const QILIN_FLEE_RADIUS := 15.0
const QILIN_NOTICE_TIME := 2.2
const QILIN_FLEE_TIME := 7.0
const QILIN_FLEE_SPEED := 7.5

var dragon_holder: Node3D
var dragon_body_mm: MultiMesh
var dragon_body_mmi: MultiMeshInstance3D
var dragon_fin_mm: MultiMesh
var dragon_head: Node3D
var dragon_limbs: Array = []
var dragon_pearl: MeshInstance3D
var _dragon_mat: StandardMaterial3D
var _dragon_fin_mat: StandardMaterial3D
var _dragon_points: Array = []
var _fenghuang_state := "perched"
var fenghuang_nest: Node3D
var fenghuang_holder: Node3D
var fenghuang_body: Node3D
var fenghuang_head: Node3D
var fenghuang_wing_r: Node3D
var fenghuang_wing_l: Node3D
var fenghuang_tails: Array = []
var qilin_holder: Node3D
var qilin_body: Node3D
var qilin_head: Node3D
var qilin_tail: Node3D
var _qilin_state := "calm"
var _qilin_notice_at := -1.0
var _qilin_flee_at := -1.0
var _qilin_calm_until := -1.0
var _qilin_freeze := Vector3.ZERO
var _qilin_flee_from := Vector3.ZERO
var _qilin_flee_dir := Vector3.ZERO
var _qilin_look := Vector3.ZERO
var cranes: Array = []
var spirit_koi: Array = []
var astral_koi: Array = []
var wish_lanterns: Array = []


func _unshaded_glow(radius: float, color: Color, energy := 1.0) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = radius
	sm.height = radius * 2.0
	sm.radial_segments = 12
	sm.rings = 6
	mi.mesh = sm
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(color.r * energy, color.g * energy, color.b * energy)
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	mi.material_override = mat
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return mi


func _set_transparency(node: Node, t: float) -> void:
	if node is GeometryInstance3D:
		(node as GeometryInstance3D).transparency = clampf(t, 0.0, 1.0)
	for c in node.get_children():
		_set_transparency(c, t)


func setup() -> void:
	name = "SkyLife"
	_build_dragon()
	_build_fenghuang()
	_build_qilin()
	_build_cranes()
	_build_koi()
	_build_wish_lanterns()


func _build_dragon() -> void:
	dragon_holder = Node3D.new()
	dragon_holder.name = "YunheLong"
	dragon_holder.visible = false
	add_child(dragon_holder)
	var def: Dictionary = WorldData.get_sky_habitat("yunhe-long")
	var n: int = int(def["segments"])
	_dragon_mat = StandardMaterial3D.new()
	_dragon_mat.vertex_color_use_as_albedo = true
	_dragon_mat.roughness = 0.5
	_dragon_mat.metallic = 0.08
	_dragon_mat.emission_enabled = true
	_dragon_mat.emission = Color(0.14, 0.48, 0.46)
	_dragon_mat.emission_energy_multiplier = 0.24
	_dragon_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	_dragon_fin_mat = _dragon_mat.duplicate() as StandardMaterial3D
	_dragon_fin_mat.emission = Color(1.0, 0.62, 0.22)

	# Body: one shared ellipsoid mesh placed once per segment through a MultiMesh.
	var seg_mk := MeshKit.new()
	seg_mk.sphere(1.0, Color.WHITE, Vector3.ZERO, Vector3.ONE, 7, 10)
	var seg_mesh := seg_mk.commit()
	dragon_body_mm = MultiMesh.new()
	dragon_body_mm.transform_format = MultiMesh.TRANSFORM_3D
	dragon_body_mm.use_colors = true
	dragon_body_mm.mesh = seg_mesh
	dragon_body_mm.instance_count = n
	dragon_body_mmi = MultiMeshInstance3D.new()
	dragon_body_mmi.name = "DragonBody"
	dragon_body_mmi.multimesh = dragon_body_mm
	dragon_body_mmi.material_override = _dragon_mat
	dragon_body_mmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	dragon_holder.add_child(dragon_body_mmi)

	# Dorsal fins: a second MultiMesh riding on top of the body segments.
	var fin_mk := MeshKit.new()
	fin_mk.cone(0.34, 1.15, Color.WHITE, Vector3(0, 0.5, 0), Vector3(-0.4, 0, 0), 5)
	dragon_fin_mm = MultiMesh.new()
	dragon_fin_mm.transform_format = MultiMesh.TRANSFORM_3D
	dragon_fin_mm.use_colors = true
	dragon_fin_mm.mesh = fin_mk.commit()
	dragon_fin_mm.instance_count = n
	var fin_mmi := MultiMeshInstance3D.new()
	fin_mmi.name = "DragonFins"
	fin_mmi.multimesh = dragon_fin_mm
	fin_mmi.material_override = _dragon_fin_mat
	fin_mmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	dragon_holder.add_child(fin_mmi)

	# Head: sculpted jade skull with gold eyes, ivory antlers and long whiskers.
	dragon_head = Node3D.new()
	dragon_head.name = "DragonHead"
	dragon_holder.add_child(dragon_head)
	var jade := Color("#3a9a92")
	var deep := Color("#1c5662")
	var gold := Color("#f2c25a")
	var ivory := Color("#efe2bd")
	var vermilion := Color("#d8562a")
	var hk := MeshKit.new()
	hk.sphere(1.15, jade, Vector3(0, 0.05, 0), Vector3(0.95, 0.86, 1.25), 7, 12)
	hk.sphere(0.8, jade, Vector3(0, -0.1, -1.15), Vector3(1.0, 0.82, 1.3), 6, 10)
	hk.box(Vector3(1.15, 0.62, 1.9), jade, Vector3(0, -0.08, -1.95), Vector3(0.05, 0, 0))
	hk.sphere(0.52, deep, Vector3(0, 0.06, -2.85), Vector3(1.1, 0.86, 0.8))
	hk.box(Vector3(0.95, 0.3, 1.55), ivory, Vector3(0, -0.48, -1.92), Vector3(0.08, 0, 0))
	for sx in [-1.0, 1.0]:
		# Brow ridges and bright eyes.
		hk.box(Vector3(0.62, 0.26, 0.9), deep, Vector3(sx * 0.55, 0.44, -1.15), Vector3(0.28, sx * 0.2, sx * -0.25))
		hk.octa(0.24, gold, Vector3(sx * 0.68, 0.14, -1.42), Vector3(0.8, 1.0, 1.3))
		hk.octa(0.12, Color("#fff6c8"), Vector3(sx * 0.76, 0.16, -1.5), Vector3(0.8, 1.0, 1.3))
		# Antlers sweeping back with one branch each.
		hk.cone(0.15, 2.5, ivory, Vector3(sx * 0.5, 1.3, 0.55), Vector3(0.62, 0, sx * -0.34), 5)
		hk.cone(0.1, 1.25, ivory, Vector3(sx * 0.78, 1.95, 1.35), Vector3(1.0, 0, sx * -0.5), 5)
		hk.cone(0.08, 0.85, ivory, Vector3(sx * 0.36, 1.75, 1.15), Vector3(0.85, 0, sx * 0.3), 5)
		# Long whiskers trailing from the snout.
		hk.box(Vector3(0.07, 0.07, 3.9), ivory, Vector3(sx * 0.72, -0.3, -2.55), Vector3(0.12, sx * 0.32, 0))
		# Teeth.
		for tk in 3:
			hk.cone(0.07, 0.34, ivory, Vector3(sx * 0.36, -0.42, -1.55 - float(tk) * 0.5), Vector3(PI, 0, 0), 4)
		# Flame mane sweeping behind the jaw.
		for mk_i in 4:
			hk.cone(0.2, 1.25 - float(mk_i) * 0.14, gold if mk_i % 2 == 0 else vermilion,
				Vector3(sx * (0.72 + 0.1 * float(mk_i)), 0.25 + float(mk_i) * 0.26, 0.95 + float(mk_i) * 0.3),
				Vector3(1.25, sx * -0.35, 0), 5)
	hk.cone(0.14, 1.6, gold, Vector3(0, 1.2, 0.55), Vector3(0.9, 0, 0), 5)
	hk.cone(0.12, 1.35, vermilion, Vector3(0, 1.15, 1.15), Vector3(1.1, 0, 0), 5)
	var head_mi := MeshInstance3D.new()
	head_mi.name = "HeadMesh"
	head_mi.mesh = hk.commit()
	head_mi.material_override = _dragon_mat
	head_mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	dragon_head.add_child(head_mi)

	# Four clawed limbs that paddle as the body passes.
	for k in 4:
		var limb := Node3D.new()
		limb.name = "Limb%d" % k
		var lk := MeshKit.new()
		lk.cyl(0.34, 0.24, 1.9, jade, Vector3(0, -0.85, 0), Vector3(0.25, 0, 0), 7)
		lk.sphere(0.3, deep, Vector3(0, -1.8, 0.3))
		lk.cyl(0.2, 0.14, 1.25, jade, Vector3(0, -2.35, -0.15), Vector3(-0.55, 0, 0), 6)
		for c in 3:
			lk.cone(0.11, 0.62, gold, Vector3((float(c) - 1.0) * 0.24, -2.86, -0.72), Vector3(-1.15, 0, (float(c) - 1.0) * 0.35), 5)
		var lmi := MeshInstance3D.new()
		lmi.mesh = lk.commit()
		lmi.material_override = _dragon_mat
		lmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		limb.add_child(lmi)
		dragon_holder.add_child(limb)
		dragon_limbs.append(limb)

	dragon_pearl = _unshaded_glow(2.1, Color(1.0, 0.86, 0.5), 1.6)
	dragon_pearl.position = Vector3(0, 0, 0)
	dragon_holder.add_child(dragon_pearl)


func _phoenix_mat() -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.vertex_color_use_as_albedo = true
	m.roughness = 0.62
	m.metallic = 0.05
	m.emission_enabled = true
	m.emission = Color(1.0, 0.34, 0.12)
	m.emission_energy_multiplier = 0.32
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	return m


## Procedural Wutong Fenghuang: a vermilion-and-gold firebird with a crested
## head, a nine-feather wing fan on each side and six long tail plumes with
## peacock-like gold eyes. Replaces the interim tinted peacock model.
func _build_fenghuang() -> void:
	fenghuang_holder = Node3D.new()
	fenghuang_holder.name = "WutongFenghuang"
	add_child(fenghuang_holder)
	var mat := _phoenix_mat()
	# Nest in the old wutong canopy where the firebird settles after each flight.
	var nest := Node3D.new()
	nest.name = "FenghuangNest"
	var fh_def: Dictionary = WorldData.get_sky_habitat("wutong-fenghuang")
	var grove: Vector3 = WorldData.fenghuang_grove(fh_def)
	nest.position = Vector3(grove.x, grove.y + float(fh_def["perch_height"]) - 1.15, grove.z)
	add_child(nest)
	var nk := MeshKit.new()
	nk.torus(2.35, 0.42, Color("#6b4a2c"), Vector3.ZERO, Vector3.ZERO, 16, 5)
	for tw in 13:
		var ang_t: float = float(tw) / 13.0 * TAU
		nk.box(Vector3(2.9, 0.12, 0.26), Color("#7d5a36") if tw % 2 == 0 else Color("#5a3d25"),
			Vector3(cos(ang_t) * 2.1, 0.28 + 0.1 * sin(float(tw) * 1.7), sin(ang_t) * 2.1),
			Vector3(0.1 * sin(float(tw)), ang_t + 1.2, 0.16 * cos(float(tw) * 2.0)))
	# Three warm eggs resting in the nest cup.
	for ek in 3:
		var ea: float = float(ek) * TAU / 3.0 + 0.4
		nk.octa(0.36, Color("#ffd27a") if ek != 1 else Color("#ff9a5c"), Vector3(cos(ea) * 0.55, 0.12, sin(ea) * 0.55), Vector3(0.85, 1.15, 0.85))
	var nest_mi := MeshInstance3D.new()
	nest_mi.name = "NestMesh"
	nest_mi.mesh = nk.commit()
	nest_mi.material_override = _phoenix_mat()
	nest_mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	nest.add_child(nest_mi)
	fenghuang_nest = nest
	var vermilion := Color("#e2451f")
	var flame := Color("#f2762b")
	var gold := Color("#ffc24a")
	var deep := Color("#b8281a")

	fenghuang_body = Node3D.new()
	fenghuang_body.name = "PhoenixBody"
	fenghuang_body.scale = Vector3(0.8, 0.8, 0.8)
	fenghuang_holder.add_child(fenghuang_body)

	var mk := MeshKit.new()
	mk.sphere(0.95, vermilion, Vector3(0, 0, 0), Vector3(0.75, 0.72, 1.75), 8, 12)
	mk.sphere(0.62, flame, Vector3(0, 0.1, -1.0), Vector3(0.95, 0.95, 0.9), 6, 10)
	mk.sphere(0.32, vermilion, Vector3(0, 0.62, -1.42))
	mk.sphere(0.26, flame, Vector3(0, 1.05, -1.68))
	mk.sphere(0.22, vermilion, Vector3(0, 1.42, -1.86))
	# Shoulder coverts and a darker back ridge.
	mk.sphere(0.5, gold, Vector3(0.55, 0.4, -0.2), Vector3(0.7, 0.45, 1.2), 5, 8)
	mk.sphere(0.5, gold, Vector3(-0.55, 0.4, -0.2), Vector3(0.7, 0.45, 1.2), 5, 8)
	mk.box(Vector3(0.42, 0.22, 1.5), deep, Vector3(0, 0.58, 0.55), Vector3(-0.12, 0, 0))
	# Legs and talons tucked back under the body.
	for lx in [-0.26, 0.26]:
		mk.cyl(0.07, 0.09, 0.8, deep, Vector3(lx, -0.72, 0.55), Vector3(0.75, 0, 0))
		mk.cone(0.12, 0.34, gold, Vector3(lx, -1.0, 0.92), Vector3(1.3, 0, 0), 5)
	var body_mi := MeshInstance3D.new()
	body_mi.name = "BodyMesh"
	body_mi.mesh = mk.commit()
	body_mi.material_override = mat
	body_mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	fenghuang_body.add_child(body_mi)

	# Head with swept-back crest, beak and bright eyes.
	fenghuang_head = Node3D.new()
	fenghuang_head.name = "PhoenixHead"
	fenghuang_head.position = Vector3(0, 1.6, -1.96)
	fenghuang_body.add_child(fenghuang_head)
	mk = MeshKit.new()
	mk.sphere(0.3, flame, Vector3.ZERO, Vector3(1.0, 0.95, 1.1), 6, 10)
	mk.cone(0.11, 0.6, gold, Vector3(0, -0.04, -0.5), Vector3(-PI * 0.5, 0, 0), 6)
	mk.box(Vector3(0.09, 1.0, 0.16), gold, Vector3(0, 0.42, 0.34), Vector3(-0.95, 0, 0))
	mk.box(Vector3(0.08, 0.82, 0.14), vermilion, Vector3(0.16, 0.36, 0.38), Vector3(-1.05, 0.15, 0.2))
	mk.box(Vector3(0.08, 0.82, 0.14), vermilion, Vector3(-0.16, 0.36, 0.38), Vector3(-1.05, -0.15, -0.2))
	mk.octa(0.09, Color("#fff3c0"), Vector3(0.2, 0.04, -0.2))
	mk.octa(0.09, Color("#fff3c0"), Vector3(-0.2, 0.04, -0.2))
	var head_mi := MeshInstance3D.new()
	head_mi.name = "HeadMesh"
	head_mi.mesh = mk.commit()
	head_mi.material_override = mat
	head_mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	fenghuang_head.add_child(head_mi)

	# Wings: a fan of nine long feathers, mirror-built for the left side.
	var wmk := MeshKit.new()
	var n := 9
	for k in n:
		var u := float(k) / float(n - 1)
		var ang := -0.5 + u * 1.15
		var length := 2.0 + 2.9 * u
		var d := Vector3(cos(ang), 0.0, sin(ang))
		var col := gold.lerp(flame, 0.35 + 0.35 * u).lerp(vermilion, 0.55 * u)
		var c := d * (length * 0.5 + 0.45) + Vector3(0, 0.02 + 0.05 * sin(u * 5.0), 0)
		wmk.box(Vector3(length, 0.09, 0.46 - 0.12 * u), col, c, Vector3(0, -ang, 0.07 + 0.05 * u))
		wmk.box(Vector3(0.5, 0.08, 0.26), gold, d * (length + 0.6) + Vector3(0, 0.06, 0), Vector3(0, -ang, 0.12))
	var wing_mesh := wmk.commit()
	fenghuang_wing_r = Node3D.new()
	fenghuang_wing_r.name = "WingR"
	fenghuang_wing_r.position = Vector3(0.7, 0.32, -0.25)
	fenghuang_body.add_child(fenghuang_wing_r)
	var wr := MeshInstance3D.new()
	wr.mesh = wing_mesh
	wr.material_override = mat
	wr.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	fenghuang_wing_r.add_child(wr)
	fenghuang_wing_l = Node3D.new()
	fenghuang_wing_l.name = "WingL"
	fenghuang_wing_l.position = Vector3(-0.7, 0.32, -0.25)
	fenghuang_wing_l.scale = Vector3(-1, 1, 1)
	fenghuang_body.add_child(fenghuang_wing_l)
	var wl := MeshInstance3D.new()
	wl.mesh = wing_mesh
	wl.material_override = mat
	wl.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	fenghuang_wing_l.add_child(wl)

	# Tail: six long plumes with gold eyes at the tips.
	for k in 6:
		var tk := MeshKit.new()
		var segs := 8
		var length := 4.2 + float(k % 3) * 0.9
		var spread := (float(k) - 2.5) * 0.14
		var pts: Array = []
		for s in segs + 1:
			var u2 := float(s) / float(segs)
			pts.append(Vector3(sin(u2 * 3.2 + float(k) * 0.6) * 0.34 + spread * u2 * 3.4, sin(u2 * PI) * 0.55 - u2 * u2 * 0.5, u2 * length))
		for s in segs:
			var p0: Vector3 = pts[s]
			var p1: Vector3 = pts[s + 1]
			var u0 := float(s) / float(segs)
			var w0 := 0.42 * (1.0 - u0 * 0.6)
			var col2 := gold.lerp(vermilion, clampf(u0 * 1.5, 0.0, 1.0))
			if u0 > 0.55:
				col2 = col2.lerp(deep, (u0 - 0.55) / 0.45)
			var dirv := p1 - p0
			var yaw := atan2(dirv.x, dirv.z)
			var pitch := -asin(clampf(dirv.normalized().y, -1.0, 1.0))
			tk.box(Vector3(w0, 0.07, dirv.length() + 0.05), col2, (p0 + p1) * 0.5, Vector3(pitch, yaw, 0))
		var tip: Vector3 = pts[segs]
		tk.octa(0.3, gold, tip + Vector3(0, 0.05, 0.1), Vector3(0.85, 0.12, 1.25))
		tk.octa(0.17, Color("#2aa8a0"), tip + Vector3(0, 0.14, 0.16), Vector3(0.85, 0.12, 1.25))
		tk.cone(0.12, 0.7, gold, tip + Vector3(0, 0.1, 0.55), Vector3(PI * 0.5, 0, 0), 5)
		var tnode := Node3D.new()
		tnode.name = "Tail%d" % k
		tnode.position = Vector3((float(k) - 2.5) * 0.12, 0.1, 1.35)
		var tmi := MeshInstance3D.new()
		tmi.mesh = tk.commit()
		tmi.material_override = mat
		tmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		tnode.add_child(tmi)
		fenghuang_body.add_child(tnode)
		fenghuang_tails.append({"node": tnode, "spread": spread, "index": k})


## Procedural Qingyan Qilin: a jade-scaled, deer-bodied auspicious beast with a
## dragon head, antlers, flame mane and hooves. It grazes and prances on the
## Spiritual Mountain hillside, facing -Z in its local space.
func _build_qilin() -> void:
	qilin_holder = Node3D.new()
	qilin_holder.name = "QingyanQilin"
	qilin_holder.visible = false
	add_child(qilin_holder)
	var m := StandardMaterial3D.new()
	m.vertex_color_use_as_albedo = true
	m.roughness = 0.58
	m.metallic = 0.06
	m.emission_enabled = true
	m.emission = Color(0.24, 0.62, 0.55)
	m.emission_energy_multiplier = 0.22
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	var jade := Color("#3f8a86")
	var deep := Color("#1f4a52")
	var gold := Color("#ffcf6b")
	var cream := Color("#d9e6d2")
	var ivory := Color("#efe2bd")

	qilin_body = Node3D.new()
	qilin_body.name = "QilinBody"
	qilin_holder.add_child(qilin_body)
	var mk := MeshKit.new()
	# Barrel, chest and haunches.
	mk.sphere(0.86, jade, Vector3(0, 1.76, 0.1), Vector3(0.8, 0.82, 1.75), 7, 12)
	mk.sphere(0.7, jade, Vector3(0, 1.86, -0.78), Vector3(0.86, 0.95, 0.9), 6, 10)
	mk.sphere(0.74, jade, Vector3(0, 1.72, 0.92), Vector3(0.9, 0.95, 0.95), 6, 10)
	mk.sphere(0.62, cream, Vector3(0, 1.42, 0.08), Vector3(0.78, 0.5, 1.6), 5, 10)
	# Scale ridge along the spine and flame tufts on the shoulders.
	for k in 7:
		var sz: float = -0.7 + float(k) * 0.27
		mk.cone(0.16, 0.42, gold if k % 2 == 0 else deep, Vector3(0, 2.52 - absf(sz) * 0.1, sz), Vector3(-0.42, 0, 0), 5)
	mk.octa(0.3, gold, Vector3(0.52, 2.25, -0.5), Vector3(0.8, 1.3, 0.8))
	mk.octa(0.3, gold, Vector3(-0.52, 2.25, -0.5), Vector3(0.8, 1.3, 0.8))
	# Four slender legs with gold hooves and fetlock flames.
	for lx in [-0.46, 0.46]:
		for lz in [-0.68, 0.86]:
			mk.cyl(0.13, 0.11, 1.2, jade, Vector3(lx, 0.72, lz), Vector3.ZERO, 7)
			mk.octa(0.18, gold, Vector3(lx, 1.15, lz - 0.06), Vector3(0.9, 1.2, 0.9))
			mk.cyl(0.15, 0.17, 0.2, deep, Vector3(lx, 0.12, lz), Vector3.ZERO, 7)
	# Neck and head.
	mk.cyl(0.42, 0.3, 1.05, jade, Vector3(0, 2.42, -1.08), Vector3(-0.62, 0, 0), 8)
	qilin_head = Node3D.new()
	qilin_head.name = "QilinHead"
	qilin_head.position = Vector3(0, 2.9, -1.32)
	qilin_body.add_child(qilin_head)
	var hk := MeshKit.new()
	hk.sphere(0.34, jade, Vector3.ZERO, Vector3(0.92, 0.9, 1.15), 6, 10)
	hk.box(Vector3(0.34, 0.28, 0.58), jade, Vector3(0, -0.06, -0.38), Vector3(0.12, 0, 0))
	hk.box(Vector3(0.28, 0.12, 0.46), cream, Vector3(0, -0.2, -0.4), Vector3(0.12, 0, 0))
	hk.sphere(0.1, deep, Vector3(0, -0.02, -0.68), Vector3(1.2, 0.9, 0.9))
	# Antlers: two branching ivory cones swept back.
	for sx in [-1.0, 1.0]:
		hk.cone(0.075, 0.78, ivory, Vector3(sx * 0.2, 0.4, 0.08), Vector3(0.45, 0, sx * -0.38), 5)
		hk.cone(0.055, 0.42, ivory, Vector3(sx * 0.33, 0.62, 0.28), Vector3(0.95, 0, sx * -0.5), 5)
		hk.sphere(0.12, deep, Vector3(sx * 0.3, 0.18, 0.08), Vector3(0.5, 1.0, 0.8))
		hk.octa(0.07, gold, Vector3(sx * 0.32, 0.08, -0.22))
		# Whiskers.
		hk.box(Vector3(0.03, 0.03, 0.62), ivory, Vector3(sx * 0.26, -0.1, -0.62), Vector3(0.15, sx * 0.35, 0))
	# Flame mane under the jaw and behind the head.
	for k2 in 4:
		hk.cone(0.12, 0.5, gold if k2 % 2 == 0 else deep, Vector3(0, -0.22 - float(k2) * 0.02, 0.12 + float(k2) * 0.16), Vector3(1.35, 0, 0), 5)
	var head_mi := MeshInstance3D.new()
	head_mi.name = "HeadMesh"
	head_mi.mesh = hk.commit()
	head_mi.material_override = m
	head_mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	qilin_head.add_child(head_mi)
	# Tail: a curved plume of jade and gold.
	qilin_tail = Node3D.new()
	qilin_tail.name = "QilinTail"
	qilin_tail.position = Vector3(0, 2.05, 1.52)
	qilin_body.add_child(qilin_tail)
	var tk := MeshKit.new()
	tk.cyl(0.16, 0.07, 0.9, jade, Vector3(0, 0.3, 0.28), Vector3(-0.7, 0, 0), 6)
	tk.octa(0.34, gold, Vector3(0, 0.72, 0.56), Vector3(0.7, 1.4, 1.1))
	tk.cone(0.22, 0.85, deep, Vector3(0, 0.92, 0.7), Vector3(-0.95, 0, 0), 5)
	tk.octa(0.22, gold, Vector3(0, 1.22, 0.62), Vector3(0.7, 1.1, 0.9))
	var tail_mi := MeshInstance3D.new()
	tail_mi.name = "TailMesh"
	tail_mi.mesh = tk.commit()
	tail_mi.material_override = m
	tail_mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	qilin_tail.add_child(tail_mi)
	var body_mi := MeshInstance3D.new()
	body_mi.name = "BodyMesh"
	body_mi.mesh = mk.commit()
	body_mi.material_override = m
	body_mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	qilin_body.add_child(body_mi)


## Qingyan Qilin reacts to the pilgrim: within QILIN_NOTICE_RADIUS it stops and
## turns its head to watch; if the pilgrim stays within QILIN_FLEE_RADIUS after
## the pause it leaps away up the hillside for a few seconds, then settles.
func _update_qilin(elapsed: float, viewer_z: float, viewer_pos: Vector3) -> void:
	var def: Dictionary = WorldData.get_sky_habitat("qingyan-qilin")
	if not WorldData.sky_habitat_in_view(def, viewer_z):
		qilin_holder.visible = false
		return
	qilin_holder.visible = true
	var st: Dictionary = WorldData.qilin_state_at(def, elapsed)
	var base_pos := Vector3(st["x"], st["y"], st["z"])
	var d_to_pil: float = Vector2(viewer_pos.x - base_pos.x, viewer_pos.z - base_pos.z).length()
	if _qilin_state == "calm" and elapsed >= _qilin_calm_until and d_to_pil < QILIN_NOTICE_RADIUS:
		_qilin_state = "notice"
		_qilin_notice_at = elapsed
		_qilin_freeze = base_pos
		_qilin_look = viewer_pos
	var pos := base_pos
	var yaw: float = _yaw_for_dir(float(st["heading_x"]), float(st["heading_z"]))
	var graze: bool = st["phase"] == "graze"
	var leap: float = float(st["leap"])
	var alert_tilt := 0.0
	if _qilin_state == "notice":
		# Frozen, staring at the pilgrim with head raised.
		pos = _qilin_freeze
		_qilin_look = viewer_pos
		graze = false
		leap = 0.0
		alert_tilt = 0.1
		if elapsed >= _qilin_notice_at + QILIN_NOTICE_TIME:
			var near_now: float = Vector2(viewer_pos.x - pos.x, viewer_pos.z - pos.z).length()
			if near_now < QILIN_FLEE_RADIUS:
				_qilin_state = "flee"
				_qilin_flee_at = elapsed
				_qilin_flee_from = pos
				var away := Vector3(pos.x - viewer_pos.x, 0.0, pos.z - viewer_pos.z)
				if away.length() < 0.5:
					away = Vector3(1.0, 0.0, 0.0)
				_qilin_flee_dir = away.normalized()
			else:
				_qilin_state = "calm"
				_qilin_calm_until = elapsed + 4.0
	elif _qilin_state == "flee":
		var ft: float = elapsed - _qilin_flee_at
		if ft >= QILIN_FLEE_TIME:
			_qilin_state = "calm"
			_qilin_calm_until = elapsed + 8.0
		else:
			var fx: float = _qilin_flee_from.x + _qilin_flee_dir.x * QILIN_FLEE_SPEED * ft
			var fz: float = _qilin_flee_from.z + _qilin_flee_dir.z * QILIN_FLEE_SPEED * ft
			var fy: float = WorldData.ground_height_at(fx, fz) + 0.08 + absf(sin(ft * 7.0)) * 1.5
			pos = Vector3(fx, fy, fz)
			yaw = atan2(-_qilin_flee_dir.x, -_qilin_flee_dir.z)
			graze = false
			leap = absf(sin(ft * 7.0)) * 1.2
			alert_tilt = -0.08
	if _qilin_state == "notice" or _qilin_state == "flee":
		var ldx: float = _qilin_look.x - pos.x
		var ldz: float = _qilin_look.z - pos.z
		if _qilin_state == "notice" and Vector2(ldx, ldz).length() > 0.2:
			yaw = atan2(-ldx, -ldz)
	qilin_holder.position = pos
	qilin_holder.rotation.y = yaw
	qilin_body.position.y = sin(elapsed * 1.8) * 0.04 - (0.12 if graze else 0.0) + leap * 0.1
	qilin_body.rotation.x = (-0.14 if graze else 0.05) + alert_tilt + sin(elapsed * 2.4) * (0.03 if graze else 0.09) - leap * 0.07
	qilin_head.rotation.x = (0.85 if graze else -0.06) + sin(elapsed * (1.3 if graze else 2.6)) * (0.12 if graze else 0.06)
	qilin_head.rotation.y = 0.0 if _qilin_state == "notice" else sin(elapsed * 0.6) * (0.25 if graze else 0.08)
	qilin_tail.rotation.x = -0.28 - (0.12 if graze else 0.36) + sin(elapsed * 2.2) * 0.18
	qilin_tail.rotation.z = sin(elapsed * 1.5) * 0.22


func qilin_state() -> String:
	return _qilin_state


func _build_cranes() -> void:
	var cfg: Dictionary = WorldData.REALMS[1]
	var center_z := 150.0
	var center_x := WorldData.path_center_x(center_z)
	var center_y := WorldData.base_elevation_at_z(center_z) + 24.0
	for i in 3:
		var node := MeshLib.make_creature("red-crowned-crane", 4.2, Color.WHITE, 0.18, Color(0.85, 0.9, 1.0))
		MeshLib.set_cast_shadow(node, false)
		node.name = "SpiritCrane_%d" % i
		add_child(node)
		cranes.append({
			"node": node, "center": Vector3(center_x + (i - 1) * 9.0, center_y + i * 5.0, center_z + (i - 1) * 16.0),
			"radius": 30.0 + i * 9.0, "speed": 0.11 + i * 0.025, "phase": float(i) * 2.1, "tilt": 0.18 + i * 0.05,
		})


func _build_koi() -> void:
	# Underworld spirit koi drifting above the Yellow Springs.
	var z0 := -140.0
	var cx := WorldData.path_center_x(z0)
	for i in 3:
		var node := MeshLib.make_creature("koi-fish", 3.4 + i * 0.4, Color(0.8, 0.86, 1.0), 1.5, Color(0.5, 0.62, 1.0))
		MeshLib.set_cast_shadow(node, false)
		add_child(node)
		spirit_koi.append({
			"node": node, "center": Vector3(cx + 26.0 + i * 5.0, WorldData.base_elevation_at_z(z0) + 5.0 + i * 2.5, z0 - 8.0 + i * 9.0),
			"radius": 13.0 + i * 3.0, "speed": 0.24 + i * 0.05, "phase": float(i) * 2.0, "vprime": 0.0,
		})
	# Astral koi swimming through the immortal void.
	for i in 2:
		var z1 := -372.0 - float(i) * 104.0
		var cx1 := WorldData.path_center_x(z1)
		var node := MeshLib.make_creature("koi-fish", 17.0 + i * 4.0, Color(0.9, 0.82, 0.62), 0.9, Color(1.0, 0.8, 0.45))
		MeshLib.set_cast_shadow(node, false)
		add_child(node)
		astral_koi.append({
			"node": node, "center": Vector3(cx1 + (30.0 if i == 0 else -34.0), WorldData.base_elevation_at_z(z1) + 40.0 + i * 8.0, z1),
			"radius": 34.0 + i * 8.0, "speed": 0.07 + i * 0.02, "phase": float(i) * 2.6,
		})


func _build_wish_lanterns() -> void:
	var spots := [[536.0, -12.0, 0.0], [522.0, 16.0, 0.0], [498.0, -18.0, 0.0], [470.0, 13.0, 0.0], [444.0, -11.0, 0.0],
		[412.0, 15.0, 0.0], [372.0, -14.0, 0.0], [330.0, 12.0, 0.0],
		[250.0, -14.0, 1.0], [190.0, 13.0, 1.0], [120.0, -14.0, 1.0], [60.0, 12.0, 1.0],
		[-590.0, -13.0, 4.0], [-612.0, 14.0, 4.0], [-670.0, -15.0, 4.0], [-700.0, 16.0, 4.0], [-735.0, -12.0, 4.0], [-770.0, 13.0, 4.0]]
	for i in spots.size():
		var sp: Array = spots[i]
		var z: float = sp[0]
		var x: float = WorldData.path_center_x(z) + float(sp[1])
		var y: float = WorldData.ground_height_at(x, z)
		var node := MeshLib.make_prop("wish-sky-lantern", 1.3, Color.WHITE, 1.4, Color(1.0, 0.68, 0.34))
		MeshLib.set_cast_shadow(node, false)
		add_child(node)
		wish_lanterns.append({"node": node, "x": x, "y": y, "z": z + sin(i * 1.9) * 6.0, "phase": float(i) * 3.7, "realm": int(sp[2])})


func _yaw_for_dir(dx: float, dz: float) -> float:
	return atan2(-dx, -dz)


func update(elapsed: float, viewer_z: float, viewer_pos: Vector3) -> void:
	_update_dragon(elapsed, viewer_z)
	_update_fenghuang(elapsed, viewer_z)
	_update_qilin(elapsed, viewer_z, viewer_pos)
	_update_cranes(elapsed, viewer_z)
	_update_koi(elapsed, viewer_z)
	_update_lanterns(elapsed, viewer_pos)


static func _smooth01(v: float) -> float:
	var t: float = clampf(v, 0.0, 1.0)
	return t * t * (3.0 - 2.0 * t)


## Position of one body segment (0 = head) for tests and review.
func dragon_segment_position(index: int) -> Vector3:
	return _dragon_points[index] if index >= 0 and index < _dragon_points.size() else Vector3.ZERO


func fenghuang_state() -> String:
	return _fenghuang_state


func _update_dragon(elapsed: float, viewer_z: float) -> void:
	var def: Dictionary = WorldData.get_sky_habitat("yunhe-long")
	if not WorldData.sky_habitat_in_view(def, viewer_z):
		dragon_holder.visible = false
		return
	var sight: Dictionary = WorldData.long_sighting_at(def, elapsed)
	if not sight["visible"]:
		dragon_holder.visible = false
		return
	dragon_holder.visible = true
	var u: float = sight["u"]
	var n: int = int(def["segments"])
	var seg_len: float = float(def["segment_spacing"])
	var base_radius: float = float(def["body_radius"])
	var points: Array = []
	points.resize(n)
	for i in n:
		points[i] = WorldData.long_body_point(def, u, i, elapsed)
	_dragon_points = points
	var head_dir: Vector3 = ((points[0] as Vector3) - (points[1] as Vector3)).normalized()
	var tail_c := Color("#1d4a6e")
	var face_c := Color("#3fa79c")
	var last_dir := head_dir
	for i in n:
		var p: Vector3 = points[i]
		var dir: Vector3 = ((points[i] as Vector3) - (points[mini(i + 1, n - 1)] as Vector3)).normalized() if i < n - 1 else last_dir
		if dir.length() < 0.01:
			dir = head_dir
		last_dir = dir
		var frac: float = float(i) / float(maxi(1, n - 1))
		var neck: float = lerpf(0.55, 1.0, _smooth01(float(i) / 4.0))
		var taper: float = lerpf(1.0, 0.2, _smooth01((frac - 0.55) / 0.45))
		var rad: float = base_radius * neck * taper
		var look := Basis.looking_at(dir, Vector3.UP)
		dragon_body_mm.set_instance_transform(i, Transform3D(look.scaled(Vector3(rad, rad * 0.9, seg_len * 0.84)), p))
		dragon_body_mm.set_instance_color(i, face_c.lerp(tail_c, frac))
		# Gold-to-vermilion dorsal fins along the back.
		var fin_basis := look.scaled(Vector3(rad * 0.8, rad * (0.7 + 0.5 * sin(PI * frac)), rad * 0.8))
		dragon_fin_mm.set_instance_transform(i, Transform3D(fin_basis, p + Vector3(0.0, rad * 0.72, 0.0)))
		dragon_fin_mm.set_instance_color(i, Color("#ffd36a").lerp(Color("#e2542a"), frac))
	# The head rides just in front of the first segment and looks down the route.
	var p0: Vector3 = points[0]
	dragon_head.position = p0 + head_dir * 1.9
	dragon_head.rotation = Basis.looking_at(head_dir, Vector3.UP).get_euler()
	dragon_head.rotate_object_local(Vector3.FORWARD, sin(elapsed * 2.1) * 0.08)
	# Four limbs paddle beside segments 8, 12, 25 and 29.
	var limb_idx := [8, 12, 25, 29]
	for k in dragon_limbs.size():
		var idx: int = mini(int(limb_idx[k]), n - 2)
		var lp: Vector3 = points[idx]
		var ld: Vector3 = (lp - (points[idx + 1] as Vector3)).normalized()
		var side_k: float = -1.0 if k % 2 == 0 else 1.0
		var side_vec := Vector3(-ld.z, 0.0, ld.x) * side_k
		var limb: Node3D = dragon_limbs[k]
		limb.position = lp + side_vec * base_radius * 1.15 + Vector3(0.0, -base_radius * 0.35, 0.0)
		limb.rotation = Vector3(0.45 + sin(elapsed * 3.0 + float(k) * 1.4) * 0.5, atan2(-ld.x, -ld.z), side_k * 0.6)
	# Drifting pearl leading the head.
	dragon_pearl.position = p0 + head_dir * 8.5 + Vector3(sin(elapsed * 1.7) * 1.4, 1.2 + sin(elapsed * 2.3) * 0.8, 0.0)
	var fade: float = sight["fade"]
	_set_transparency(dragon_holder, 1.0 - fade)


func _update_fenghuang(elapsed: float, viewer_z: float) -> void:
	var def: Dictionary = WorldData.get_sky_habitat("wutong-fenghuang")
	if not WorldData.sky_habitat_in_view(def, viewer_z):
		fenghuang_holder.visible = false
		_fenghuang_state = "away"
		return
	fenghuang_holder.visible = true
	var st: Dictionary = WorldData.fenghuang_state_at(def, elapsed)
	var flying: bool = st["phase"] == "flying"
	var activity: String = WorldData.fenghuang_phase_at(def, elapsed)
	_fenghuang_state = activity
	var nesting: bool = activity == "nesting"
	var open: float = float(st.get("wing_open", 1.0 if flying else 0.0))
	fenghuang_holder.position = Vector3(st["x"], st["y"], st["z"])
	fenghuang_holder.rotation = Vector3(0, _yaw_for_dir(st["heading_x"], st["heading_z"]), 0)
	var flap: float = sin(elapsed * 2.6) if flying else 0.0
	fenghuang_body.position.y = sin(elapsed * 1.4) * (0.18 if flying else 0.04) - (0.62 if nesting else 0.0)
	fenghuang_body.rotation.x = (-0.12 if flying else 0.05) + (0.12 if nesting else 0.0) + sin(elapsed * 1.1) * 0.04
	# Perched: wings sweep back along the body and fold; flying: spread and flap.
	var sweep: float = (1.0 - open) * -1.15
	fenghuang_wing_r.rotation.y = sweep
	fenghuang_wing_l.rotation.y = sweep
	var fold_angle: float = (1.0 - open) * 0.35 + flap * 0.42 * open
	fenghuang_wing_r.rotation.z = fold_angle
	fenghuang_wing_l.rotation.z = -fold_angle
	var wing_len: float = 0.55 + 0.45 * open
	fenghuang_wing_r.scale = Vector3(wing_len, 1.0, 1.0)
	fenghuang_wing_l.scale = Vector3(-wing_len, 1.0, 1.0)
	if nesting:
		# Head bowed over the nest, tail settled, wings tucked.
		fenghuang_head.rotation.x = 0.62 + sin(elapsed * 0.9 + 0.4) * 0.06
		fenghuang_head.rotation.y = sin(elapsed * 0.5) * 0.18
	elif flying:
		fenghuang_head.rotation.x = sin(elapsed * 1.3 + 0.5) * 0.1 - 0.12
		fenghuang_head.rotation.y = 0.0
	else:
		# Preening: the head sweeps across the shoulder feathers.
		fenghuang_head.rotation.x = 0.18 + sin(elapsed * 1.8) * 0.12
		fenghuang_head.rotation.y = sin(elapsed * 0.9) * 0.55
	for t in fenghuang_tails:
		var node: Node3D = t["node"]
		var k: int = int(t["index"])
		var spread: float = float(t["spread"])
		var wave: float = sin(elapsed * 2.0 + float(k) * 0.7)
		node.rotation = Vector3(
			(0.32 - 0.3 * open) + sin(elapsed * 1.7 + float(k)) * (0.02 if nesting else 0.08) - 0.1 * open,
			spread * (0.8 + 0.9 * open) + wave * (0.03 if nesting else 0.12) * open,
			sin(elapsed * 1.5 + float(k) * 0.9) * (0.02 if nesting else 0.08))
		node.scale = Vector3.ONE * (0.72 + 0.28 * open - (0.12 if nesting else 0.0))


func _update_cranes(elapsed: float, viewer_z: float) -> void:
	var active: bool = viewer_z > -80.0 and viewer_z < 360.0
	for c in cranes:
		var node: Node3D = c["node"]
		node.visible = active
		if not active:
			continue
		var ang: float = elapsed * float(c["speed"]) + float(c["phase"])
		var ctr: Vector3 = c["center"]
		var r: float = c["radius"]
		var px := ctr.x + cos(ang) * r
		var pz := ctr.z + sin(ang) * r
		var py := ctr.y + sin(ang * 2.0 + float(c["phase"])) * 4.0
		var dx := -sin(ang)
		var dz := cos(ang)
		node.position = Vector3(px, py, pz)
		node.rotation = Vector3(0, _yaw_for_dir(dx, dz), deg_to_rad(10.0) * sin(ang * 3.0))


func _update_koi(elapsed: float, viewer_z: float) -> void:
	var xuan_active: bool = viewer_z < 80.0 and viewer_z > -360.0
	for k in spirit_koi:
		var node: Node3D = k["node"]
		node.visible = xuan_active
		if not xuan_active:
			continue
		var ang: float = elapsed * float(k["speed"]) + float(k["phase"])
		var ctr: Vector3 = k["center"]
		var r: float = k["radius"]
		node.position = Vector3(ctr.x + cos(ang) * r, ctr.y + sin(ang * 1.7) * 2.4, ctr.z + sin(ang) * r)
		node.rotation = Vector3(deg_to_rad(8.0) * sin(ang * 2.0), _yaw_for_dir(-sin(ang), cos(ang)), 0)
	var immortal_active: bool = viewer_z < -180.0 and viewer_z > -660.0
	for k in astral_koi:
		var node2: Node3D = k["node"]
		node2.visible = immortal_active
		if not immortal_active:
			continue
		var ang2: float = elapsed * float(k["speed"]) + float(k["phase"])
		var ctr2: Vector3 = k["center"]
		var r2: float = k["radius"]
		node2.position = Vector3(ctr2.x + cos(ang2) * r2, ctr2.y + sin(ang2 * 1.3) * 6.0, ctr2.z + sin(ang2) * r2 * 0.7)
		node2.rotation = Vector3(0, _yaw_for_dir(-sin(ang2), cos(ang2) * 0.7), deg_to_rad(6.0))


func _update_lanterns(elapsed: float, viewer_pos: Vector3) -> void:
	for l in wish_lanterns:
		var node: Node3D = l["node"]
		var base := Vector3(float(l["x"]), float(l["y"]), float(l["z"]))
		var dist := Vector2(viewer_pos.x - base.x, viewer_pos.z - base.z).length()
		var active: bool = dist < 230.0
		node.visible = active
		if not active:
			continue
		var t := fposmod(elapsed * 0.85 + float(l["phase"]), 46.0)
		var fade_in: float = clampf(t / 3.0, 0.0, 1.0)
		var fade_out: float = clampf((46.0 - t) / 4.0, 0.0, 1.0)
		node.position = Vector3(
			base.x + sin(elapsed * 0.5 + float(l["phase"])) * 2.2,
			base.y + 3.0 + t,
			base.z + cos(elapsed * 0.4 + float(l["phase"])) * 2.2)
		node.rotation_degrees.y = elapsed * 6.0 + float(l["phase"]) * 20.0
		_set_transparency(node, 1.0 - minf(fade_in, fade_out))
