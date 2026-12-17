class_name Pilgrim
extends Node3D
## The anonymous pilgrim: a hooded, robed wanderer with a luminous scarf
## (the Journey-like signature) that grows with every relic and breakthrough.

const SCARF_SEG := 0.34
const SCARF_MAX := 30

var body: Node3D
var scarf_mi: MeshInstance3D
var scarf_mat: ShaderMaterial
var _scarf_pts: PackedVector3Array = PackedVector3Array()
var _seg_count := 5
var _last_yaw := 0.0
var _walk_phase := 0.0
var _lean := 0.0


func _mat(color: Color, rough := 0.9, emission := 0.0) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = color
	m.roughness = rough
	m.metallic = 0.0
	if emission > 0.0:
		m.emission_enabled = true
		m.emission = color
		m.emission_energy_multiplier = emission
	return m


func _mesh(primitive: PrimitiveMesh, mat: Material, pos: Vector3, rot_deg := Vector3.ZERO, scl := Vector3.ONE) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	mi.mesh = primitive
	mi.material_override = mat
	mi.position = pos
	mi.rotation_degrees = rot_deg
	mi.scale = scl
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return mi


func setup() -> void:
	name = "Pilgrim"
	body = Node3D.new()
	body.name = "Body"
	add_child(body)

	var robe_col := Color("#a8542a")
	var robe_dark := Color("#7a3a1f")
	var sash_col := Color("#e8d2a2")
	var skin_col := Color("#e6c6a2")
	var hood_col := Color("#8f4524")

	var robe := CylinderMesh.new()
	robe.top_radius = 0.2
	robe.bottom_radius = 0.56
	robe.height = 1.52
	robe.radial_segments = 14
	robe.rings = 2
	body.add_child(_mesh(robe, _mat(robe_col), Vector3(0, 0.76, 0)))

	# Lower hem flare
	var hem := CylinderMesh.new()
	hem.top_radius = 0.5
	hem.bottom_radius = 0.64
	hem.height = 0.28
	hem.radial_segments = 14
	hem.rings = 1
	body.add_child(_mesh(hem, _mat(robe_dark), Vector3(0, 0.14, 0)))

	# Torso / shoulders
	var torso := CylinderMesh.new()
	torso.top_radius = 0.17
	torso.bottom_radius = 0.24
	torso.height = 0.42
	torso.radial_segments = 12
	torso.rings = 1
	body.add_child(_mesh(torso, _mat(robe_col), Vector3(0, 1.52, 0)))

	# Sash
	var sash := CylinderMesh.new()
	sash.top_radius = 0.235
	sash.bottom_radius = 0.245
	sash.height = 0.12
	sash.radial_segments = 14
	sash.rings = 1
	body.add_child(_mesh(sash, _mat(sash_col, 0.7), Vector3(0, 1.32, 0)))

	# Sleeves (angled cylinders)
	for side in [-1.0, 1.0]:
		var sleeve := CylinderMesh.new()
		sleeve.top_radius = 0.075
		sleeve.bottom_radius = 0.14
		sleeve.height = 0.62
		sleeve.radial_segments = 8
		sleeve.rings = 1
		body.add_child(_mesh(sleeve, _mat(robe_col), Vector3(side * 0.3, 1.42, 0.02), Vector3(0, 0, side * 24.0)))
		var hand := SphereMesh.new()
		hand.radius = 0.06
		hand.height = 0.12
		hand.radial_segments = 8
		hand.rings = 4
		body.add_child(_mesh(hand, _mat(skin_col, 0.8), Vector3(side * 0.43, 1.14, 0.02)))

	# Head and hood
	var head := SphereMesh.new()
	head.radius = 0.185
	head.height = 0.37
	head.radial_segments = 14
	head.rings = 8
	body.add_child(_mesh(head, _mat(skin_col, 0.8), Vector3(0, 1.93, 0)))

	var hood := SphereMesh.new()
	hood.radius = 0.245
	hood.height = 0.5
	hood.radial_segments = 14
	hood.rings = 8
	body.add_child(_mesh(hood, _mat(hood_col), Vector3(0, 1.98, 0.085), Vector3(-16, 0, 0), Vector3(1.0, 1.06, 1.04)))

	# Small back-mounted lantern / scroll bundle for silhouette
	var bundle := CylinderMesh.new()
	bundle.top_radius = 0.09
	bundle.bottom_radius = 0.11
	bundle.height = 0.56
	bundle.radial_segments = 8
	bundle.rings = 1
	body.add_child(_mesh(bundle, _mat(Color("#d8b878"), 0.8), Vector3(0.02, 1.56, 0.26), Vector3(12, 0, 0)))

	# Scarf ribbon mesh
	scarf_mi = MeshInstance3D.new()
	scarf_mi.name = "Scarf"
	var im := ImmediateMesh.new()
	scarf_mi.mesh = im
	scarf_mat = ShaderMaterial.new()
	scarf_mat.shader = load("res://shaders/scarf.gdshader")
	scarf_mi.material_override = scarf_mat
	scarf_mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(scarf_mi)
	_init_scarf(5, 0.0)


func _init_scarf(n: int, yaw: float) -> void:
	_seg_count = clampi(n, 3, SCARF_MAX)
	_scarf_pts.resize(_seg_count)
	var back := Vector3(sin(yaw), 0, cos(yaw))
	for i in _seg_count:
		_scarf_pts[i] = Vector3(back.x * 0.2, 1.42, back.z * 0.2) + back * (float(i) * SCARF_SEG) + Vector3(0, -0.05 * float(i), 0)
	_last_yaw = yaw


func update_pilgrim(sim: SimState, dt: float, elapsed: float, cam_pos: Vector3) -> void:
	position = Vector3(sim.x, sim.y, sim.z)
	var speed := sqrt(sim.vx * sim.vx + sim.vz * sim.vz)
	body.rotation.y = sim.facing_yaw

	# Body lean and bob.
	var target_lean := 0.0
	if sim.gliding:
		target_lean = -0.5
	elif sim.dash_timer > 0.0:
		target_lean = -0.3
	elif speed > 0.8 and sim.grounded:
		target_lean = -0.07 * (speed / 11.5)
	_lean = lerpf(_lean, target_lean, clampf(dt * 8.0, 0.0, 1.0))
	body.rotation.x = _lean
	if sim.grounded and speed > 0.6:
		_walk_phase += dt * (4.2 + speed * 0.4)
		body.position.y = absf(sin(_walk_phase)) * 0.07
		body.rotation.z = sin(_walk_phase) * 0.035
	else:
		body.position.y = lerpf(body.position.y, 0.0, clampf(dt * 6.0, 0.0, 1.0))
		body.rotation.z = lerpf(body.rotation.z, 0.0, clampf(dt * 6.0, 0.0, 1.0))

	# Scarf chain.
	var want_segments: int = clampi(sim.scarf_segments + 3, 3, SCARF_MAX)
	if _seg_count != want_segments:
		_init_scarf(want_segments, sim.facing_yaw)
	var back := Vector3(sin(sim.facing_yaw), 0, cos(sim.facing_yaw))
	var anchor := Vector3(back.x * 0.2, 1.42, back.z * 0.2)
	var wind_x := sin(elapsed * 1.1) * 0.9
	var wind_z := cos(elapsed * 0.8) * 0.6
	var flutter: float = 1.0 + speed * 0.06 + (2.4 if sim.gliding else 0.0)
	for i in range(_seg_count - 1, 0, -1):
		var p := _scarf_pts[i]
		var fl := Vector3(sin(elapsed * 4.2 + i * 0.7), sin(elapsed * 5.0 + i * 0.55) * 0.45, cos(elapsed * 3.6 + i * 0.85))
		var frac := float(i) / float(maxi(1, _seg_count - 1))
		p += back * (1.5 + speed * 0.14) * dt
		p += Vector3(sin(elapsed * 2.6 + i * 0.55), 0.0, cos(elapsed * 2.2 + i * 0.45)) * 1.5 * dt
		p += Vector3(wind_x, 0.0, wind_z) * 0.35 * dt
		p += fl * 1.0 * flutter * dt
		p.y += (1.15 - 0.55 * frac) * dt
		# Pull the tail away from the body so it never collapses to a point.
		var prev := _scarf_pts[i - 1]
		var d := p - prev
		if d.length() < 0.0001:
			d = back
		p = prev + d.normalized() * SCARF_SEG
		_scarf_pts[i] = p
	_scarf_pts[0] = anchor

	# Ribbon strip, camera-facing.
	var realm_cfg: Dictionary = WorldData.REALMS[WorldData.get_realm_index_at_z(sim.z)]
	var tail_col: Color = realm_cfg["stream_color_a"]
	var head_col := Color("#ffe9ae")
	var im := scarf_mi.mesh as ImmediateMesh
	im.clear_surfaces()
	im.surface_begin(Mesh.PRIMITIVE_TRIANGLES, scarf_mat)
	for i in _seg_count - 1:
		var p0 := _scarf_pts[i]
		var p1 := _scarf_pts[i + 1]
		var dir := (p1 - p0).normalized()
		if dir.length() < 0.01:
			dir = back
		var mid_world := global_position + (p0 + p1) * 0.5
		var to_cam := (cam_pos - mid_world).normalized()
		var side := dir.cross(to_cam)
		if side.length() < 0.001:
			side = Vector3(1, 0, 0)
		side = side.normalized()
		var f0 := float(i) / float(maxi(1, _seg_count - 1))
		var f1 := float(i + 1) / float(maxi(1, _seg_count - 1))
		var w0 := lerpf(0.2, 0.075, f0)
		var w1 := lerpf(0.2, 0.075, f1)
		var c0 := head_col.lerp(tail_col, f0)
		var c1 := head_col.lerp(tail_col, f1)
		var a := p0 - side * w0
		var b := p0 + side * w0
		var c := p1 + side * w1
		var d := p1 - side * w1
		im.surface_set_color(c0); im.surface_add_vertex(a)
		im.surface_set_color(c0); im.surface_add_vertex(b)
		im.surface_set_color(c1); im.surface_add_vertex(c)
		im.surface_set_color(c0); im.surface_add_vertex(a)
		im.surface_set_color(c1); im.surface_add_vertex(c)
		im.surface_set_color(c1); im.surface_add_vertex(d)
	im.surface_end()
