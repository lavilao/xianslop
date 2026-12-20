class_name SimState
extends RefCounted
## Pure movement / progression simulation for the pilgrim.
## Ported from src/game/simulation.ts. Holds no rendering state, so it can be
## driven by the game loop and by headless tests alike.

const GRAVITY := 23.0
const GLIDE_GRAVITY := 4.2
const GLIDE_MAX_FALL := -2.4
const JUMP_VELOCITY := 11.4
const MOVE_SPEED := 11.5
const GLIDE_SPEED := 14.0
const DASH_SPEED := 24.0
const DASH_DURATION := 0.24
const DASH_COOLDOWN := 0.9
const PULSE_COOLDOWN := 0.75
const COYOTE_TIME := 0.12
const JUMP_BUFFER_TIME := 0.12
const RELIC_DISCOVERY_RADIUS := 5.4
const PULSE_RELIC_RADIUS := 11.0

var phase: String = "title"  # title | playing | paused | gameover
var x: float = 0.0
var y: float = 0.0
var z: float = 545.0
var vx: float = 0.0
var vy: float = 0.0
var vz: float = 0.0
var facing_yaw: float = 0.0
var grounded: bool = true
var gliding: bool = false
var coyote_timer: float = COYOTE_TIME
var jump_buffer_timer: float = 0.0
var dash_cooldown: float = 0.0
var dash_timer: float = 0.0
var pulse_cooldown: float = 0.0
var pulse_wave_timer: float = 0.0
var qi: float = 100.0
var max_qi: float = 100.0
var scarf_segments: int = 5
var realm_index: int = 0
var highest_realm_reached: int = 0
var cultivation_stage_index: int = 0
var cultivation_stage_name: String = "Qi Gathering"
var cultivation_chinese: String = "炼气期"
var discovered_relic_ids: Array = []
var active_relic_toast: Variant = null
var active_realm_banner: Variant = null
var elapsed_seconds: float = 0.0
var stride_distance: float = 0.0
var last_step_stride: float = 0.0
var in_updraft: bool = false
var ascended_divine: bool = false
var pulse_origin: Vector3 = Vector3.ZERO
var visited_places: Array = []
var active_place_toast: Variant = null
## Optional CollisionWorld (Godot physics). Null keeps the pure height-field
## simulation used by most headless tests.
var collider: Variant = null


func _init(start_phase: String = "title", start_realm_index: int = 0, spawn_z_override: Variant = null) -> void:
	var spawn_zs := [545.0, 265.0, -15.0, -295.0, -575.0]
	var requested_z: Variant = null
	if spawn_z_override != null and is_finite(float(spawn_z_override)):
		requested_z = clampf(float(spawn_z_override), WorldData.WORLD_Z_MIN + 6.0, WorldData.WORLD_Z_MAX - 6.0)
	var spawn_z: float = float(requested_z) if requested_z != null else float(spawn_zs[clampi(start_realm_index, 0, 4)])
	var clamped_realm: int = WorldData.get_realm_index_at_z(spawn_z) if requested_z != null else clampi(start_realm_index, 0, 4)
	var spawn_x: float = WorldData.path_center_x(spawn_z)
	var spawn_y: float = WorldData.ground_height_at(spawn_x, spawn_z)
	var start_stage: Dictionary = WorldData.resolve_cultivation_stage(clamped_realm, clamped_realm * 3, spawn_z, false)
	phase = start_phase
	x = spawn_x
	y = spawn_y
	z = spawn_z
	qi = 100.0 + float(start_stage["qi_bonus"])
	max_qi = qi
	scarf_segments = 5 + clamped_realm * 2
	realm_index = clamped_realm
	highest_realm_reached = clamped_realm
	cultivation_stage_index = int(start_stage["index"])
	cultivation_stage_name = String(start_stage["name"])
	cultivation_chinese = String(start_stage["chinese"])


func step(input: Dictionary, raw_dt: float) -> Array:
	var dt := clampf(raw_dt, 0.0, 0.05)
	var events: Array = []
	if phase != "playing":
		return events

	var forward: bool = input.get("forward", false)
	var backward: bool = input.get("backward", false)
	var left: bool = input.get("left", false)
	var right: bool = input.get("right", false)
	var jump_held: bool = input.get("jump_held", false)
	var jump_pressed: bool = input.get("jump_pressed", false)
	var dash_pressed: bool = input.get("dash_pressed", false)
	var pulse_pressed: bool = input.get("pulse_pressed", false)
	var camera_yaw: float = input.get("camera_yaw", 0.0)

	elapsed_seconds += dt

	if dash_cooldown > 0.0:
		dash_cooldown = maxf(0.0, dash_cooldown - dt)
	if dash_timer > 0.0:
		dash_timer = maxf(0.0, dash_timer - dt)
	if pulse_cooldown > 0.0:
		pulse_cooldown = maxf(0.0, pulse_cooldown - dt)
	if pulse_wave_timer > 0.0:
		pulse_wave_timer = maxf(0.0, pulse_wave_timer - dt)

	if active_relic_toast != null:
		active_relic_toast["timer"] = float(active_relic_toast["timer"]) - dt
		if float(active_relic_toast["timer"]) <= 0.0:
			active_relic_toast = null
	if active_place_toast != null:
		active_place_toast["timer"] = float(active_place_toast["timer"]) - dt
		if float(active_place_toast["timer"]) <= 0.0:
			active_place_toast = null
	if active_realm_banner != null:
		active_realm_banner["timer"] = float(active_realm_banner["timer"]) - dt
		if float(active_realm_banner["timer"]) <= 0.0:
			active_realm_banner = null

	if jump_pressed:
		jump_buffer_timer = JUMP_BUFFER_TIME
	elif jump_buffer_timer > 0.0:
		jump_buffer_timer = maxf(0.0, jump_buffer_timer - dt)

	if grounded:
		coyote_timer = COYOTE_TIME
	elif coyote_timer > 0.0:
		coyote_timer = maxf(0.0, coyote_timer - dt)

	var move_forward: float = (1.0 if forward else 0.0) - (1.0 if backward else 0.0)
	var move_right: float = (1.0 if right else 0.0) - (1.0 if left else 0.0)
	var mag := sqrt(move_forward * move_forward + move_right * move_right)
	if mag > 0.0:
		move_forward /= mag
		move_right /= mag

	# Forward for yaw: (-sin, -cos); right: (cos, -sin). Yaw 0 looks down -Z.
	var sin_y := sin(camera_yaw)
	var cos_y := cos(camera_yaw)
	var wish_x := -sin_y * move_forward + cos_y * move_right
	var wish_z := -cos_y * move_forward - sin_y * move_right

	if mag > 0.05:
		var target_facing := atan2(-wish_x, -wish_z)
		var diff := wrapf(target_facing - facing_yaw, -PI, PI)
		facing_yaw += diff * minf(1.0, dt * 12.0)

	# Wind Step Dash (Qinggong)
	if dash_pressed and dash_cooldown <= 0.0 and qi >= 15.0:
		dash_timer = DASH_DURATION
		dash_cooldown = DASH_COOLDOWN
		qi = maxf(0.0, qi - 15.0)
		var dir_x: float = wish_x if mag > 0.05 else -sin(facing_yaw)
		var dir_z: float = wish_z if mag > 0.05 else -cos(facing_yaw)
		vx = dir_x * DASH_SPEED
		vz = dir_z * DASH_SPEED
		if not grounded and vy < 1.5:
			vy = 2.2
		events.append({"type": "dash"})

	# Spirit Pulse
	if pulse_pressed and pulse_cooldown <= 0.0:
		pulse_cooldown = PULSE_COOLDOWN
		pulse_wave_timer = 1.1
		pulse_origin = Vector3(x, y, z)
		if WorldData.distance_to_soul_stream_path(x, z) < 12.0:
			qi = minf(max_qi, qi + 14.0)
		events.append({"type": "pulse"})

	if dash_timer <= 0.0:
		var stage: Dictionary = WorldData.CULTIVATION_STAGES[cultivation_stage_index]
		var target_speed: float = (GLIDE_SPEED if gliding else MOVE_SPEED) + float(stage["speed_bonus"])
		var accel: float = 16.0 if grounded else 8.5
		vx += (wish_x * target_speed - vx) * minf(1.0, accel * dt)
		vz += (wish_z * target_speed - vz) * minf(1.0, accel * dt)

	if jump_buffer_timer > 0.0 and coyote_timer > 0.0:
		vy = JUMP_VELOCITY
		grounded = false
		coyote_timer = 0.0
		jump_buffer_timer = 0.0
		events.append({"type": "jump"})

	if not jump_held and vy > 4.5 and not in_updraft:
		vy *= 0.65

	# Spirit updrafts
	var active_updraft: Variant = null
	for u in WorldData.SPIRIT_UPDRAFTS:
		var dist := Vector2(x - float(u["x"]), z - float(u["z"])).length()
		var base_h := WorldData.ground_height_at(float(u["x"]), float(u["z"]))
		if dist <= float(u["radius"]) and y >= base_h - 2.0 and y <= base_h + float(u["height"]):
			active_updraft = u
			break
	var was_in_updraft := in_updraft
	in_updraft = active_updraft != null
	if in_updraft and not was_in_updraft:
		events.append({"type": "updraft"})

	var can_glide: bool = (not grounded) and jump_held and vy < 1.5 and qi > 1.0
	gliding = can_glide

	if active_updraft != null:
		vy = minf(13.5, vy + float(active_updraft["lift_accel"]) * dt)
		qi = minf(max_qi, qi + 36.0 * dt)
		grounded = false
	elif gliding:
		vy = maxf(GLIDE_MAX_FALL, vy - GLIDE_GRAVITY * dt)
		qi = maxf(0.0, qi - 16.0 * dt)
	elif not grounded:
		vy -= GRAVITY * dt

	var prev_x := x
	var prev_z := z
	x += vx * dt
	z += vz * dt

	# Solid world: Godot physics capsule query with wall sliding.
	if collider != null:
		var resolved: Vector3 = collider.resolve_move(Vector3(prev_x, y, prev_z), Vector3(x, y, z), 0.42, 1.68)
		# Steep step limit: a grounded pilgrim cannot climb a near-vertical face.
		if grounded:
			var moved: float = Vector2(resolved.x - prev_x, resolved.z - prev_z).length()
			if moved > 0.0001:
				var next_ground: float = collider.ground_height(resolved.x, resolved.z, y)
				if is_finite(next_ground) and next_ground - y > maxf(0.35, moved * 1.8):
					resolved = Vector3(prev_x, y, prev_z)
					vx = 0.0
					vz = 0.0
		if absf(resolved.x - x) > 0.001:
			vx = 0.0
		if absf(resolved.z - z) > 0.001:
			vz = 0.0
		x = resolved.x
		z = resolved.z
	y += vy * dt

	# Soft corridor bounds; open pockets (the Wutong Grove) widen one side.
	var path_cx := WorldData.path_center_x(z)
	var side: float = -1.0 if x < path_cx else 1.0
	var max_offset: float = WorldData.corridor_limit(z, side)
	if x < path_cx - max_offset:
		x = path_cx - max_offset
		if vx < 0.0:
			vx = 0.0
	elif x > path_cx + max_offset:
		x = path_cx + max_offset
		if vx > 0.0:
			vx = 0.0
	if z > WorldData.WORLD_Z_MAX - 2.0:
		z = WorldData.WORLD_Z_MAX - 2.0
		if vz > 0.0:
			vz = 0.0
	elif z < WorldData.WORLD_Z_MIN + 4.0:
		z = WorldData.WORLD_Z_MIN + 4.0
		if vz < 0.0:
			vz = 0.0

	var floor_y := WorldData.ground_height_at(x, z)
	if collider != null:
		# Real Godot ground collision: terrain mesh, bridge deck and pads.
		var gy: float = collider.ground_height(x, z, y)
		if is_finite(gy):
			floor_y = gy
	var was_grounded := grounded
	if y < floor_y - 12.0 and _z_is_abyss(z):
		var safe_x := WorldData.path_center_x(z)
		x = safe_x
		y = WorldData.ground_height_at(safe_x, z) + 3.5
		vx = 0.0
		vy = 2.0
		vz = 0.0
		qi = max_qi
	elif y <= floor_y + 0.05 and vy <= 0.0:
		y = floor_y
		if not was_grounded and vy < -5.0:
			events.append({"type": "land"})
		vy = 0.0
		grounded = true
		gliding = false
	elif y > floor_y + 0.35:
		grounded = false

	if grounded:
		var near_stream_bonus := 14.0 if WorldData.distance_to_soul_stream_path(x, z) < 8.0 else 0.0
		qi = minf(max_qi, qi + (26.0 + near_stream_bonus) * dt)

	var horiz_speed := sqrt(vx * vx + vz * vz)
	if grounded and horiz_speed > 0.6:
		stride_distance += horiz_speed * dt

	# Relic discovery
	var pulse_active := pulse_wave_timer > 0.4
	var discover_radius: float = PULSE_RELIC_RADIUS if pulse_active else RELIC_DISCOVERY_RADIUS
	for relic in WorldData.RELIC_SECRETS:
		if discovered_relic_ids.has(relic["id"]):
			continue
		var dist := Vector2(x - float(relic["x"]), z - float(relic["z"])).length()
		if dist <= discover_radius:
			discovered_relic_ids.append(relic["id"])
			max_qi += 8.0
			qi = max_qi
			scarf_segments = 5 + discovered_relic_ids.size()
			active_relic_toast = {
				"id": relic["id"], "title": relic["title"],
				"inscription": relic["inscription"], "timer": 6.5,
			}
			events.append({"type": "relic", "relic_id": relic["id"],
				"relic_title": relic["title"], "relic_inscription": relic["inscription"]})
			break

	# Place discovery: named destinations off the road (grove, terrace, lantern field).
	for place in WorldData.PLACES:
		var pid: String = place["id"]
		if visited_places.has(pid):
			continue
		if Vector2(x - float(place["x"]), z - float(place["z"])).length() <= float(place["radius"]):
			visited_places.append(pid)
			active_place_toast = {
				"id": pid, "title": place["title"], "chinese": place["chinese"],
				"inscription": place["inscription"], "timer": 6.5,
			}
			events.append({"type": "place", "place_id": pid})
			break

	# Realm transition
	var new_realm := WorldData.get_realm_index_at_z(z)
	if new_realm != realm_index:
		realm_index = new_realm
		if new_realm > highest_realm_reached:
			highest_realm_reached = new_realm
			var cfg: Dictionary = WorldData.REALMS[new_realm]
			active_realm_banner = {
				"name": cfg["name"], "chinese_title": cfg["chinese_title"],
				"subtitle": cfg["subtitle"], "rank": cfg["cultivation_rank"], "timer": 5.0,
			}
			events.append({"type": "realm", "realm_index": new_realm})

	# Victory at the Apex Altar
	if not ascended_divine:
		var dist_altar := Vector2(x - WorldData.APEX_ALTAR_X, z - WorldData.APEX_ALTAR_Z).length()
		if dist_altar <= WorldData.APEX_ALTAR_RADIUS and grounded:
			ascended_divine = true
			phase = "gameover"
			events.append({"type": "victory"})

	# Cultivation stage breakthrough
	var resolved: Dictionary = WorldData.resolve_cultivation_stage(
		highest_realm_reached, discovered_relic_ids.size(), z, ascended_divine)
	if int(resolved["index"]) > cultivation_stage_index:
		var prev_bonus: float = float(WorldData.CULTIVATION_STAGES[cultivation_stage_index]["qi_bonus"])
		var delta_qi: float = maxf(0.0, float(resolved["qi_bonus"]) - prev_bonus)
		cultivation_stage_index = int(resolved["index"])
		cultivation_stage_name = String(resolved["name"])
		cultivation_chinese = String(resolved["chinese"])
		max_qi += delta_qi
		qi = max_qi
		scarf_segments = maxi(scarf_segments, 5 + discovered_relic_ids.size() + cultivation_stage_index)
		events.append({"type": "breakthrough", "cultivation_stage_index": cultivation_stage_index})

	return events


func _z_is_abyss(zv: float) -> bool:
	return zv < -286.0 and zv > -556.0


## Move the pilgrim to another point on the route while keeping relics, places,
## qi and cultivation progress. The next step() emits a realm event if the realm changed.
func warp_to_place(target_z: float, target_x: Variant = null) -> void:
	z = clampf(target_z, WorldData.WORLD_Z_MIN + 6.0, WorldData.WORLD_Z_MAX - 6.0)
	x = WorldData.path_center_x(z) if target_x == null else float(target_x)
	y = WorldData.ground_height_at(x, z)
	if collider != null:
		var gy: float = collider.ground_height(x, z, y + 12.0)
		if is_finite(gy):
			y = gy
	vx = 0.0
	vy = 0.0
	vz = 0.0
	grounded = true
	gliding = false
	in_updraft = false
	dash_timer = 0.0
	jump_buffer_timer = 0.0


# ---------------------------------------------------------------------------
# Save / restore (plain dictionaries; SaveGame handles the file)
# ---------------------------------------------------------------------------

func to_save_dict() -> Dictionary:
	return {
		"version": 1,
		"z": z, "x": x, "y": y, "realm_index": realm_index,
		"highest_realm_reached": highest_realm_reached,
		"cultivation_stage_index": cultivation_stage_index,
		"cultivation_stage_name": cultivation_stage_name,
		"cultivation_chinese": cultivation_chinese,
		"discovered_relic_ids": discovered_relic_ids.duplicate(),
		"visited_places": visited_places.duplicate(),
		"qi": qi, "max_qi": max_qi, "scarf_segments": scarf_segments,
		"ascended_divine": ascended_divine, "elapsed_seconds": elapsed_seconds,
	}


static func from_save_dict(data: Dictionary, start_phase: String) -> SimState:
	var sz: float = clampf(float(data.get("z", 545.0)), WorldData.WORLD_Z_MIN + 6.0, WorldData.WORLD_Z_MAX - 6.0)
	var rx: float = float(data.get("x", WorldData.path_center_x(sz)))
	var s := SimState.new(start_phase, int(data.get("realm_index", 0)), sz)
	s.x = rx
	s.y = WorldData.ground_height_at(rx, sz)
	s.highest_realm_reached = clampi(int(data.get("highest_realm_reached", s.realm_index)), 0, 4)
	s.cultivation_stage_index = clampi(int(data.get("cultivation_stage_index", s.cultivation_stage_index)), 0, WorldData.CULTIVATION_STAGES.size() - 1)
	var stage: Dictionary = WorldData.CULTIVATION_STAGES[s.cultivation_stage_index]
	s.cultivation_stage_name = String(stage["name"])
	s.cultivation_chinese = String(stage["chinese"])
	for id in data.get("discovered_relic_ids", []):
		var rid := String(id)
		if rid != "" and not s.discovered_relic_ids.has(rid):
			s.discovered_relic_ids.append(rid)
	for pid in data.get("visited_places", []):
		var place := String(pid)
		if place != "" and not s.visited_places.has(place):
			s.visited_places.append(place)
	s.max_qi = maxf(100.0, float(data.get("max_qi", 100.0)))
	s.qi = clampf(float(data.get("qi", s.max_qi)), 0.0, s.max_qi)
	s.scarf_segments = maxi(5, int(data.get("scarf_segments", 5)))
	s.elapsed_seconds = maxf(0.0, float(data.get("elapsed_seconds", 0.0)))
	s.ascended_divine = bool(data.get("ascended_divine", false))
	# A continued pilgrimage starts clean: no stale toast from an earlier session.
	s.active_relic_toast = null
	s.active_place_toast = null
	s.active_realm_banner = null
	if s.ascended_divine:
		s.phase = "gameover"
	return s
