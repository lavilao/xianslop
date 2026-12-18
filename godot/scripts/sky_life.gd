class_name SkyLife
extends Node3D
## Living sky: Yunhe Long (celestial dragon), Wutong Fenghuang, spirit cranes,
## underworld spirit koi, astral koi and drifting wish lanterns.
## All motion is deterministic from elapsed time; nothing reacts to the player.

const DRAGON_LENGTH := 72.0
const FENGHUANG_YAW_FIX := 0.0
const CRANE_YAW_FIX := 0.0
const QILIN_NOTICE_RADIUS := 24.0
const QILIN_FLEE_RADIUS := 15.0
const QILIN_NOTICE_TIME := 2.2
const QILIN_FLEE_TIME := 7.0
const QILIN_FLEE_SPEED := 7.5

var dragon_holder: Node3D
var dragon_model: Node3D
var dragon_pearl: MeshInstance3D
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
	dragon_model = MeshLib.make_creature("chinese-dragon", DRAGON_LENGTH)
	MeshLib.set_cast_shadow(dragon_model, false)
	# Lay the creature along -Z (forward) so look_at() aims it along its route.
	var sz: Vector3 = dragon_model.get_meta("size", Vector3.ONE)
	if sz.x > sz.z:
		dragon_model.rotation_degrees.y = 90.0
	dragon_holder.add_child(dragon_model)
	dragon_pearl = _unshaded_glow(2.1, Color(1.0, 0.86, 0.5), 1.6)
	dragon_pearl.position = Vector3(0, 1.0, -30.0)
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
	var p: Vector3 = WorldData.long_route_point(def, u)
	var ahead: Vector3 = WorldData.long_route_point(def, minf(1.0, u + 0.025))
	var dir := ahead - p
	if dir.length() < 0.01:
		dir = Vector3(0, 0, -1)
	# Serpentine drift of the head keeps the gaze fixed on the valley.
	var wave := elapsed * 1.15 + u * 44.0
	p += Vector3(sin(wave) * 1.6, sin(wave * 0.72 + 1.4) * 1.4, 0)
	# The head route point is the front of the creature; pull back so the body trails behind.
	var heading := dir.normalized()
	dragon_holder.position = p - heading * (DRAGON_LENGTH * 0.38)
	var look := dragon_holder.position + heading * 10.0
	dragon_holder.look_at_from_position(dragon_holder.position, look, Vector3.UP)
	var fade: float = sight["fade"]
	_set_transparency(dragon_holder, 1.0 - fade)
	dragon_pearl.position = Vector3(sin(elapsed * 1.7) * 1.2, 1.6 + sin(elapsed * 2.3) * 0.8, -DRAGON_LENGTH * 0.52)


func _update_fenghuang(elapsed: float, viewer_z: float) -> void:
	var def: Dictionary = WorldData.get_sky_habitat("wutong-fenghuang")
	if not WorldData.sky_habitat_in_view(def, viewer_z):
		fenghuang_holder.visible = false
		return
	fenghuang_holder.visible = true
	var st: Dictionary = WorldData.fenghuang_state_at(def, elapsed)
	var flying: bool = st["phase"] == "flying"
	var open: float = float(st.get("wing_open", 1.0 if flying else 0.0))
	fenghuang_holder.position = Vector3(st["x"], st["y"], st["z"])
	fenghuang_holder.rotation = Vector3(0, _yaw_for_dir(st["heading_x"], st["heading_z"]), 0)
	var flap: float = sin(elapsed * 2.6) if flying else 0.0
	fenghuang_body.position.y = sin(elapsed * 1.4) * 0.18 * (1.0 if flying else 0.4)
	fenghuang_body.rotation.x = (-0.12 if flying else 0.05) + sin(elapsed * 1.1) * 0.04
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
	fenghuang_head.rotation.x = sin(elapsed * 1.3 + 0.5) * 0.1 - (0.12 if flying else -0.05)
	for t in fenghuang_tails:
		var node: Node3D = t["node"]
		var k: int = int(t["index"])
		var spread: float = float(t["spread"])
		var wave: float = sin(elapsed * 2.0 + float(k) * 0.7)
		node.rotation = Vector3(
			(0.32 - 0.3 * open) + sin(elapsed * 1.7 + float(k)) * 0.08 - 0.1 * open,
			spread * (0.8 + 0.9 * open) + wave * 0.12 * open,
			sin(elapsed * 1.5 + float(k) * 0.9) * 0.08)
		node.scale = Vector3.ONE * (0.72 + 0.28 * open)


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
