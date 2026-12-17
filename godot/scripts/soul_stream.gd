class_name SoulStream
extends Node3D
## The eternal Soulstream: a flowing ribbon and ~640 luminous soul motes
## following the pilgrimage spline, plus ambient spirit motes and pulse bursts.
## Ported from src/game/soulStream.ts.

const STREAM_PARTICLES := 620
const AMBIENT_MOTES := 150
const BURST_POOL := 160
const TOTAL_MOTES := STREAM_PARTICLES + AMBIENT_MOTES + BURST_POOL
const LOOKUP_STEPS := 1024

var _lookup: PackedVector3Array = PackedVector3Array()
var _lookup_arc: PackedFloat32Array = PackedFloat32Array()
var _stream_progress: PackedFloat32Array = PackedFloat32Array()
var _stream_phase: PackedFloat32Array = PackedFloat32Array()
var _stream_radius: PackedFloat32Array = PackedFloat32Array()
var _stream_speed: PackedFloat32Array = PackedFloat32Array()
var _mote_offsets: Array = []
var _burst_pos: PackedVector3Array = PackedVector3Array()
var _burst_vel: PackedVector3Array = PackedVector3Array()
var _burst_life: PackedFloat32Array = PackedFloat32Array()
var _burst_col: PackedColorArray = PackedColorArray()
var _burst_cursor := 0

var _mote_mm: MultiMesh
var _ribbon_mat: ShaderMaterial
var _mote_mi: MultiMeshInstance3D
var _ring: MeshInstance3D
var _ring_mat: ShaderMaterial
var _ring_timer := 0.0
var _pulse_origin := Vector3(0, -100, 0)
var _pulse_age := 10.0
var _rng := RandomNumberGenerator.new()


func setup() -> void:
	name = "SoulStream"
	_rng.seed = 90210
	_build_curve()
	_build_ribbon()
	_build_motes()
	_build_ring()


# ---------------------------------------------------------------------------
# Spline (Catmull-Rom through the waypoints, resampled evenly by arc length)
# ---------------------------------------------------------------------------

func _catmull(p0: Vector3, p1: Vector3, p2: Vector3, p3: Vector3, t: float) -> Vector3:
	var t2 := t * t
	var t3 := t2 * t
	return 0.5 * ((2.0 * p1) + (-p0 + p2) * t + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2 + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3)


func _build_curve() -> void:
	var pts: Array = WorldData.build_soul_stream_waypoints()
	var n := pts.size()
	var fine: Array = []
	for i in n - 1:
		var p0: Vector3 = pts[maxi(i - 1, 0)]
		var p1: Vector3 = pts[i]
		var p2: Vector3 = pts[i + 1]
		var p3: Vector3 = pts[mini(i + 2, n - 1)]
		for s in 14:
			fine.append(_catmull(p0, p1, p2, p3, float(s) / 14.0))
	fine.append(pts[n - 1])
	var cum := PackedFloat32Array()
	cum.resize(fine.size())
	cum[0] = 0.0
	for i in range(1, fine.size()):
		cum[i] = cum[i - 1] + (fine[i] - fine[i - 1]).length()
	var total: float = cum[cum.size() - 1]
	_lookup.resize(LOOKUP_STEPS + 1)
	var seg := 0
	for k in LOOKUP_STEPS + 1:
		var target: float = total * float(k) / float(LOOKUP_STEPS)
		while seg < fine.size() - 2 and cum[seg + 1] < target:
			seg += 1
		var span: float = maxf(0.0001, cum[seg + 1] - cum[seg])
		var f: float = clampf((target - cum[seg]) / span, 0.0, 1.0)
		_lookup[k] = (fine[seg] as Vector3).lerp(fine[seg + 1], f)
	_lookup_arc.resize(LOOKUP_STEPS + 1)
	for k in LOOKUP_STEPS + 1:
		_lookup_arc[k] = total * float(k) / float(LOOKUP_STEPS)


func get_point_at(t: float) -> Vector3:
	var f: float = clampf(t, 0.0, 1.0) * float(LOOKUP_STEPS)
	var i: int = mini(int(f), LOOKUP_STEPS - 1)
	return _lookup[i].lerp(_lookup[i + 1], f - float(i))


func _stream_color_at(z: float, phase_mix: float) -> Color:
	var idx: int = WorldData.get_realm_index_at_z(z)
	var cfg: Dictionary = WorldData.REALMS[idx]
	return (cfg["stream_color_a"] as Color).lerp(cfg["stream_color_b"], clampf(phase_mix, 0.0, 1.0))


# ---------------------------------------------------------------------------
# Glowing ribbon tube
# ---------------------------------------------------------------------------

func _build_ribbon() -> void:
	var sides := 5
	var step := 2
	var rings := LOOKUP_STEPS / step + 1
	var radius := 0.13
	var verts := PackedVector3Array()
	var cols := PackedColorArray()
	var uvs := PackedVector2Array()
	var indices := PackedInt32Array()
	for r in rings:
		var k := mini(r * step, LOOKUP_STEPS)
		var p := _lookup[k]
		var pn := _lookup[mini(k + 2, LOOKUP_STEPS)]
		var pp := _lookup[maxi(k - 2, 0)]
		var tangent := (pn - pp).normalized()
		if tangent.length() < 0.01:
			tangent = Vector3(0, 0, -1)
		var side := tangent.cross(Vector3.UP).normalized()
		if side.length() < 0.01:
			side = Vector3(1, 0, 0)
		var up2 := side.cross(tangent).normalized()
		var cfg: Dictionary = WorldData.REALMS[WorldData.get_realm_index_at_z(p.z)]
		var col: Color = (cfg["stream_color_a"] as Color).lerp(cfg["stream_color_b"], 0.5 + 0.5 * sin(p.z * 0.11))
		for s in sides + 1:
			var a := TAU * float(s % sides) / float(sides)
			verts.append(p + (side * cos(a) + up2 * sin(a)) * radius)
			cols.append(col)
			uvs.append(Vector2(float(s) / float(sides), float(r) / float(rings - 1)))
	for r in rings - 1:
		for s in sides:
			var a := r * (sides + 1) + s
			var b := a + 1
			var c := a + (sides + 1)
			var d := c + 1
			indices.append_array([a, c, b, b, c, d])
	var arrays: Array = []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = verts
	arrays[Mesh.ARRAY_COLOR] = cols
	arrays[Mesh.ARRAY_TEX_UV] = uvs
	arrays[Mesh.ARRAY_INDEX] = indices
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	_ribbon_mat = ShaderMaterial.new()
	_ribbon_mat.shader = load("res://shaders/ribbon.gdshader")
	var mi := MeshInstance3D.new()
	mi.name = "SoulRibbon"
	mi.mesh = mesh
	mi.material_override = _ribbon_mat
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.custom_aabb = AABB(Vector3(-120, -20, -900), Vector3(240, 420, 1520))
	add_child(mi)


# ---------------------------------------------------------------------------
# Mote MultiMesh (stream + ambient + bursts)
# ---------------------------------------------------------------------------

func _build_motes() -> void:
	for i in STREAM_PARTICLES:
		_stream_progress.append(float(i) / float(STREAM_PARTICLES))
		_stream_phase.append(fposmod(i * 1.6180339, 1.0) * TAU)
		_stream_radius.append(0.32 + float((i * 73) % 100) / 100.0 * 1.15)
		_stream_speed.append(0.0038 + float((i * 29) % 100) / 100.0 * 0.0028)
	for i in AMBIENT_MOTES:
		_mote_offsets.append(Vector3(
			(float((i * 97) % 100) / 100.0 - 0.5) * 68.0,
			float((i * 53) % 100) / 100.0 * 18.0 - 2.0,
			(float((i * 131) % 100) / 100.0 - 0.5) * 76.0))
	_burst_pos.resize(BURST_POOL)
	_burst_vel.resize(BURST_POOL)
	_burst_life.resize(BURST_POOL)
	_burst_col.resize(BURST_POOL)
	for i in BURST_POOL:
		_burst_pos[i] = Vector3(0, -9999, 0)
		_burst_vel[i] = Vector3.ZERO
		_burst_life[i] = 0.0
		_burst_col[i] = Color.WHITE

	var quad := QuadMesh.new()
	quad.size = Vector2(1.0, 1.0)
	_mote_mm = MultiMesh.new()
	_mote_mm.transform_format = MultiMesh.TRANSFORM_3D
	_mote_mm.use_colors = true
	_mote_mm.mesh = quad
	_mote_mm.instance_count = TOTAL_MOTES
	var mat := ShaderMaterial.new()
	mat.shader = load("res://shaders/mote.gdshader")
	_mote_mi = MultiMeshInstance3D.new()
	_mote_mi.name = "SoulMotes"
	_mote_mi.multimesh = _mote_mm
	_mote_mi.material_override = mat
	_mote_mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_mote_mi.custom_aabb = AABB(Vector3(-160, -40, -960), Vector3(320, 480, 2200))
	add_child(_mote_mi)
	# Hide all instances on the first frame.
	var hidden := Transform3D(Basis.IDENTITY.scaled(Vector3.ZERO), Vector3(0, -9999, 0))
	for i in TOTAL_MOTES:
		_mote_mm.set_instance_transform(i, hidden)
		_mote_mm.set_instance_color(i, Color(1, 1, 1, 0))


func _build_ring() -> void:
	var qm := QuadMesh.new()
	qm.size = Vector2(2.2, 2.2)
	_ring = MeshInstance3D.new()
	_ring.name = "PulseRing"
	_ring.mesh = qm
	_ring_mat = ShaderMaterial.new()
	_ring_mat.shader = load("res://shaders/ring.gdshader")
	_ring_mat.set_shader_parameter("opacity", 0.0)
	_ring.material_override = _ring_mat
	_ring.rotation_degrees.x = -90.0
	_ring.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_ring.visible = false
	add_child(_ring)


func trigger_pulse(origin: Vector3, color: Color) -> void:
	_pulse_origin = origin + Vector3(0, 1.0, 0)
	_pulse_age = 0.0
	_ring.position = origin + Vector3(0, 0.4, 0)
	_ring.scale = Vector3.ONE
	_ring_mat.set_shader_parameter("ring_color", color)
	_ring_mat.set_shader_parameter("opacity", 0.95)
	_ring.visible = true
	_ring_timer = 1.1
	spawn_burst(origin + Vector3(0, 0.6, 0), color, 22)


func spawn_burst(pos: Vector3, color: Color, count := 14) -> void:
	for n in count:
		var idx := _burst_cursor
		_burst_cursor = (_burst_cursor + 1) % BURST_POOL
		var ang := float(n) / float(count) * TAU + _rng.randf() * 0.5
		var spd := 2.2 + _rng.randf() * 4.6
		_burst_pos[idx] = pos + Vector3(0, 0.4, 0)
		_burst_vel[idx] = Vector3(cos(ang) * spd, 1.6 + _rng.randf() * 4.4, sin(ang) * spd)
		_burst_life[idx] = 0.55 + _rng.randf() * 0.45
		_burst_col[idx] = color


func _set_mote(idx: int, pos: Vector3, size: float, color: Color, alpha: float) -> void:
	var basis := Basis.IDENTITY.scaled(Vector3(size, size, size))
	_mote_mm.set_instance_transform(idx, Transform3D(basis, pos))
	_mote_mm.set_instance_color(idx, Color(color.r, color.g, color.b, clampf(alpha, 0.0, 1.0)))


func update(dt: float, elapsed: float, player_pos: Vector3, cam_pos: Vector3, brightness: float) -> void:
	_pulse_age += dt
	_ribbon_mat.set_shader_parameter("stream_time", elapsed)
	_ribbon_mat.set_shader_parameter("brightness", brightness)

	# Stream motes.
	for i in STREAM_PARTICLES:
		var t: float = _stream_progress[i] + _stream_speed[i] * dt
		if t >= 1.0:
			t -= 1.0
		_stream_progress[i] = t
		var base := get_point_at(t)
		var ang: float = elapsed * 1.45 + _stream_phase[i] + t * 24.0
		var rad: float = _stream_radius[i] * (0.75 + 0.25 * sin(elapsed * 0.9 + _stream_phase[i]))
		var p := Vector3(base.x + cos(ang) * rad, base.y + sin(ang * 1.15) * rad * 0.55, base.z)
		var depth := p.distance_to(cam_pos)
		var near_fade: float = clampf((depth - 4.0) / 14.0, 0.0, 1.0)
		var flicker := 0.72 + 0.28 * sin(elapsed * 3.0 + _stream_phase[i])
		var pulse_d: float = p.distance_to(_pulse_origin)
		var wave_ring: float = exp(-absf(pulse_d - _pulse_age * 26.0) * 0.22) if _pulse_age < 1.5 else 0.0
		var col := _stream_color_at(p.z, 0.5 + 0.5 * sin(_stream_phase[i] + elapsed * 0.5))
		var size: float = clampf(0.5 + (i % 7) * 0.1 + wave_ring * 0.5, 0.35, 1.4)
		_set_mote(i, p, size, col, (flicker * near_fade + wave_ring * 0.6 * clampf((depth - 2.0) / 6.0, 0.0, 1.0)) * 0.9 * brightness)

	# Ambient spirit motes drifting around the pilgrim.
	var p_realm: Dictionary = WorldData.REALMS[WorldData.get_realm_index_at_z(player_pos.z)]
	var p_col: Color = p_realm["stream_color_a"]
	for i in AMBIENT_MOTES:
		var idx := STREAM_PARTICLES + i
		var off: Vector3 = _mote_offsets[i]
		var drift_x := sin(elapsed * 0.35 + i) * 1.6
		var drift_y := fposmod(elapsed * 0.5 + i * 1.7 + cos(elapsed * 0.45 + i * 0.7) * 1.2, 12.0)
		var p := Vector3(player_pos.x + off.x + drift_x, player_pos.y + off.y + drift_y, player_pos.z + off.z)
		var d := p.distance_to(cam_pos)
		var fade: float = clampf((d - 2.0) / 5.0, 0.0, 1.0) * (0.55 + 0.35 * sin(elapsed * 1.8 + i))
		_set_mote(idx, p, 0.26, p_col, fade * 0.55)

	# Bursts.
	for i in BURST_POOL:
		var idx2 := STREAM_PARTICLES + AMBIENT_MOTES + i
		if _burst_life[i] > 0.0:
			_burst_life[i] -= dt
			_burst_pos[i] += _burst_vel[i] * dt
			_burst_vel[i].y -= 6.5 * dt
			if _burst_life[i] <= 0.0:
				_set_mote(idx2, Vector3(0, -9999, 0), 0.0, Color.BLACK, 0.0)
			else:
				_set_mote(idx2, _burst_pos[i], 0.62, _burst_col[i], clampf(_burst_life[i] * 1.6, 0.0, 1.0))
		elif i < 8:
			pass

	# Pulse ring.
	if _ring_timer > 0.0:
		_ring_timer -= dt
		var progress: float = 1.0 - maxf(0.0, _ring_timer) / 1.1
		_ring.scale = Vector3.ONE * (1.0 + progress * 11.0)
		_ring_mat.set_shader_parameter("opacity", (1.0 - progress) * 0.9)
		if _ring_timer <= 0.0:
			_ring.visible = false
