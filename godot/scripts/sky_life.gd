class_name SkyLife
extends Node3D
## Living sky: Yunhe Long (celestial dragon), Wutong Fenghuang, spirit cranes,
## underworld spirit koi, astral koi and drifting wish lanterns.
## All motion is deterministic from elapsed time; nothing reacts to the player.

const DRAGON_LENGTH := 72.0
const FENGHUANG_YAW_FIX := 0.0
const CRANE_YAW_FIX := 0.0

var dragon_holder: Node3D
var dragon_model: Node3D
var dragon_pearl: MeshInstance3D
var fenghuang_holder: Node3D
var fenghuang_model: Node3D
var fenghuang_plumes: Array = []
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


func _build_fenghuang() -> void:
	fenghuang_holder = Node3D.new()
	fenghuang_holder.name = "WutongFenghuang"
	add_child(fenghuang_holder)
	fenghuang_model = MeshLib.make_creature("peacock", 6.5, Color(1.0, 0.5, 0.26), 0.45, Color(1.0, 0.35, 0.12))
	MeshLib.set_cast_shadow(fenghuang_model, false)
	if FENGHUANG_YAW_FIX != 0.0:
		fenghuang_model.rotation_degrees.y = FENGHUANG_YAW_FIX
	fenghuang_holder.add_child(fenghuang_model)
	for i in 6:
		var plume := _unshaded_glow(0.42 - i * 0.04, Color(1.0, 0.62, 0.26), 1.7)
		plume.position = Vector3(sin(i * 1.7) * 0.7, 0.2 + i * 0.12, 3.0 + i * 1.5)
		fenghuang_holder.add_child(plume)
		fenghuang_plumes.append(plume)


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
	dragon_holder.look_at(look, Vector3.UP)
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
	fenghuang_holder.position = Vector3(st["x"], st["y"], st["z"])
	fenghuang_holder.rotation = Vector3(0, _yaw_for_dir(st["heading_x"], st["heading_z"]), 0)
	fenghuang_model.rotation_degrees.z = deg_to_rad(sin(elapsed * 2.6) * 6.0) if flying else 0.0
	for i in fenghuang_plumes.size():
		var plume: MeshInstance3D = fenghuang_plumes[i]
		plume.position = Vector3(
			sin(elapsed * 2.2 + i * 0.9) * (0.5 + i * 0.25),
			0.15 + i * 0.14 + sin(elapsed * 3.1 + i) * 0.25,
			2.6 + i * (1.4 if flying else 0.5) + sin(elapsed * 1.7 - i * 0.8) * 0.5)
		var sc: float = 1.0 if flying else 0.45
		plume.scale = Vector3(sc, sc, sc)
		_set_transparency(plume, 0.0)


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
