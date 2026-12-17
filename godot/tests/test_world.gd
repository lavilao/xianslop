extends SceneTree
# Headless invariant tests for the Godot rewrite.
# Run: godot --headless --path godot --script res://tests/test_world.gd

var _passed := 0
var _failed := 0
var _fail_lines: Array = []


func check(cond: bool, label: String) -> void:
	if cond:
		_passed += 1
	else:
		_failed += 1
		_fail_lines.append(label)
		print("  FAIL: ", label)


func check_near(a: float, b: float, tol: float, label: String) -> void:
	check(absf(a - b) <= tol, "%s (got %.3f, want %.3f ± %.3f)" % [label, a, b, tol])


func _initialize() -> void:
	test_realms()
	test_path_and_terrain()
	test_stages()
	test_relics_and_updrafts()
	test_soul_stream()
	test_cloud_palace()
	test_sky_life()
	test_simulation()
	test_models()
	print("TESTS_PASSED=%d TESTS_FAILED=%d" % [_passed, _failed])
	quit(1 if _failed > 0 else 0)


func test_realms() -> void:
	var R: Array = WorldData.REALMS
	check(R.size() == 5, "five realms defined")
	check_near(float(R[0]["z_start"]), 560.0, 0.001, "mortal starts at 560")
	check_near(float(R[4]["z_end"]), -860.0, 0.001, "divine ends at -860")
	for i in range(1, 5):
		check_near(float(R[i]["z_start"]), float(R[i - 1]["z_end"]), 0.001, "realm %d abuts previous" % i)
	check(WorldData.get_realm_index_at_z(545.0) == 0, "spawn is mortal")
	check(WorldData.get_realm_index_at_z(279.5) == 1, "z=279.5 spiritual")
	check(WorldData.get_realm_index_at_z(-10.0) == 2, "z=-10 xuan")
	check(WorldData.get_realm_index_at_z(-300.0) == 3, "z=-300 immortal")
	check(WorldData.get_realm_index_at_z(-700.0) == 4, "z=-700 divine")
	var blend: Dictionary = WorldData.get_realm_blend_at_z(290.0)
	check(blend["t"] > 0.0 and blend["t"] <= 1.0, "realm blend active near boundary")
	check(WorldData.get_realm_blend_at_z(400.0)["t"] == 0.0, "no blend mid-realm")
	check(String(R[0]["id"]) == "mortal" and String(R[2]["id"]) == "xuan", "realm ids preserved")


func test_path_and_terrain() -> void:
	check_near(WorldData.path_center_x(545.0), 0.7, 0.3, "spawn path centre x")
	check_near(WorldData.base_elevation_at_z(545.0), 0.0, 0.05, "spawn elevation is 0")
	check_near(WorldData.base_elevation_at_z(-840.0), 165.0, 0.05, "apex elevation is 165")
	var max_dev := 0.0
	var max_step := 0.0
	var prev_h := WorldData.ground_height_at(WorldData.path_center_x(560.0), 560.0)
	var z := 558.0
	while z > -858.0:
		var cx := WorldData.path_center_x(z)
		var h := WorldData.ground_height_at(cx, z)
		max_dev = maxf(max_dev, absf(h - WorldData.base_elevation_at_z(z)))
		max_step = maxf(max_step, absf(h - prev_h))
		prev_h = h
		z -= 2.0
	check(max_dev < 3.6, "road stays close to base profile (max dev %.2f)" % max_dev)
	check(max_step < 3.2, "road height is continuous (max 2m step %.2f)" % max_step)
	# Side hills rise away from the road (outside cleared vignette zones).
	var rise := WorldData.ground_height_at(WorldData.path_center_x(400.0) + 36.0, 400.0) - WorldData.base_elevation_at_z(400.0)
	check(rise > 1.0, "flanking ridge rises above road (%.2f)" % rise)
	# Immortal shelf drops into the void off the island edge.
	var shelf := WorldData.ground_height_at(WorldData.path_center_x(-400.0) + 5.0, -400.0)
	var void_y := WorldData.ground_height_at(WorldData.path_center_x(-400.0) + 30.0, -400.0)
	check(shelf - void_y > 10.0, "immortal island edge drops into void")
	# Xuan flanking chasm.
	var xchasm := WorldData.ground_height_at(WorldData.path_center_x(-100.0) + 30.0, -100.0)
	check(WorldData.base_elevation_at_z(-100.0) - xchasm > 10.0, "xuan chasm drops beside road")
	# World bounds clamp path smoothly.
	check(is_finite(WorldData.path_center_x(WorldData.WORLD_Z_MAX)) and is_finite(WorldData.path_center_x(WorldData.WORLD_Z_MIN)), "path defined at world bounds")


func test_stages() -> void:
	check(WorldData.VIGNETTE_SPOTS.size() == 15, "15 vignette stages")
	check(WorldData.STAGE_PADS.size() == 15, "15 stage pads")
	for pad in WorldData.STAGE_PADS:
		var px: float = pad["x"]
		var pz: float = pad["z"]
		var py: float = pad["y"]
		check_near(WorldData.ground_height_at(px, pz), py, 0.06, "pad flat at centre (%s)" % str(pad["z"]))
		check_near(WorldData.ground_height_at(px + 8.0, pz), py, 0.06, "pad flat 8m east (%s)" % str(pad["z"]))
		check_near(WorldData.ground_height_at(px - 6.0, pz + 6.0), py, 0.06, "pad flat diagonal (%s)" % str(pad["z"]))
		check(WorldData.is_vignette_clear(px, pz), "pad is inside a cleared vignette")
	check(WorldData.is_on_spur(WorldData.path_center_x(470.0) - 14.0, 470.0 + sin(0.2 * 2.6 + 0.7) * 3.0), "spur trail carve detected")
	check(WorldData.SPUR_TRAILS.size() == 9, "nine side trails")


func test_relics_and_updrafts() -> void:
	check(WorldData.RELIC_SECRETS.size() == 15, "15 relic secrets")
	var seen: Dictionary = {}
	var per_realm := [0, 0, 0, 0, 0]
	for relic in WorldData.RELIC_SECRETS:
		var id: String = relic["id"]
		check(not seen.has(id), "unique relic id " + id)
		seen[id] = true
		var ri: int = relic["realm_index"]
		per_realm[ri] += 1
		var cfg: Dictionary = WorldData.REALMS[ri]
		check(relic["z"] <= cfg["z_start"] and relic["z"] >= cfg["z_end"], "relic %s inside its realm" % id)
		var off := absf(float(relic["x"]) - WorldData.path_center_x(relic["z"]))
		if id == "divine-heart":
			check(off < 0.5, "final relic stands on the final approach")
		else:
			check(off > 4.0 and off < 14.0, "relic %s beside the road (%.1f m)" % [id, off])
	check(per_realm == [3, 3, 3, 3, 3], "three relics per realm")
	check(String(WorldData.RELIC_SECRETS[14]["id"]) == "divine-heart", "final relic id preserved")
	check(WorldData.SPIRIT_UPDRAFTS.size() == 12, "12 spirit updrafts")
	for u in WorldData.SPIRIT_UPDRAFTS:
		var base := WorldData.ground_height_at(u["x"], u["z"])
		check(is_finite(base) and u["radius"] > 0.0 and u["height"] >= 18.0, "updraft %s valid" % u["id"])


func test_soul_stream() -> void:
	var pts: Array = WorldData.build_soul_stream_waypoints()
	check(pts.size() > 100, "soul stream has many waypoints")
	var first: Vector3 = pts[0]
	var last: Vector3 = pts[pts.size() - 1]
	check_near(first.z, 552.0, 0.01, "stream starts at 552")
	check_near(last.x, WorldData.APEX_ALTAR_X, 0.01, "stream ends at altar x")
	check_near(last.z, WorldData.APEX_ALTAR_Z - 3.0, 0.01, "stream ends above altar")
	var ok := true
	for p in pts:
		var gy := WorldData.ground_height_at(p.x, p.z)
		if p.y <= gy + 0.3:
			ok = false
	check(ok, "every stream waypoint floats above terrain")
	var lateral := absf(first.x - WorldData.path_center_x(first.z))
	check(lateral > 1.5, "stream drifts beside the road, not over the camera")


func test_cloud_palace() -> void:
	var cp: Dictionary = WorldData.CLOUD_PALACE
	check_near(cp["x"], WorldData.path_center_x(40.0) + 55.0, 0.001, "palace x derived from path")
	check_near(cp["peak_height"], 48.0, 0.001, "palace peak height")
	check_near(cp["summit_y"], WorldData.ground_height_at(cp["x"], 40.0) + 48.0, 0.01, "summit above ground")
	var road_dist := absf(float(cp["x"]) - WorldData.path_center_x(float(cp["z"])))
	check(road_dist >= 40.0, "palace clear of the road (%.1f m)" % road_dist)
	for s in WorldData.VIGNETTE_SPOTS:
		var sx: float = WorldData.vignette_anchor_x(s["id"], s["z"]) + float(s["side"]) * float(s["offset"])
		var d := Vector2(cp["x"] - sx, cp["z"] - float(s["z"])).length()
		check(d >= 40.0, "palace clear of stage %s (%.1f m)" % [s["id"], d])
	for isl in WorldData.SKY_ISLANDS:
		var iy: float = float(cp["summit_y"]) + float(isl["oy"])
		check(iy > float(cp["summit_y"]) - 2.0, "sky island floats near summit")
	check(WorldData.SKY_ISLANDS.size() == 3, "three sky islands")


func test_sky_life() -> void:
	var long_def: Dictionary = WorldData.get_sky_habitat("yunhe-long")
	check(not long_def.is_empty(), "dragon habitat exists")
	var s0: Dictionary = WorldData.long_sighting_at(long_def, 0.0)
	check(s0["visible"] and s0["fade"] == 0.0, "dragon starts hidden in cloud at t=0")
	var mid: Dictionary = WorldData.long_sighting_at(long_def, 33.0)
	check(mid["visible"], "dragon crossing mid-cycle")
	check_near(mid["u"], 0.5, 0.01, "dragon crossing progress at half")
	check_near(mid["fade"], 1.0, 0.01, "dragon fully visible mid-crossing")
	var idle: Dictionary = WorldData.long_sighting_at(long_def, 100.0)
	check(not idle["visible"], "dragon absent between crossings")
	for i in 21:
		var u := float(i) / 20.0
		var p: Vector3 = WorldData.long_route_point(long_def, u)
		var terrain: float = maxf(WorldData.base_elevation_at_z(p.z), WorldData.ground_height_at(p.x, p.z))
		check(p.y >= terrain + 11.9, "dragon route keeps clearance at u=%.2f" % u)
	check(WorldData.sky_habitat_in_view(long_def, 150.0), "dragon habitat in view from valley")
	check(not WorldData.sky_habitat_in_view(long_def, 540.0), "dragon culled for distant viewers")

	var fh: Dictionary = WorldData.get_sky_habitat("wutong-fenghuang")
	check(not fh.is_empty(), "fenghuang habitat exists")
	var grove: Vector3 = WorldData.fenghuang_grove(fh)
	var st0: Dictionary = WorldData.fenghuang_state_at(fh, 5.0)
	check(st0["phase"] == "perched", "fenghuang perches at start of cycle")
	check_near(st0["y"], grove.y + float(fh["perch_height"]), 0.15, "fenghuang perched at grove height")
	var st1: Dictionary = WorldData.fenghuang_state_at(fh, float(fh["perched_seconds"]) + float(fh["flight_seconds"]) * 0.5)
	check(st1["phase"] == "flying", "fenghuang flies mid-loop")
	check(float(st1["lift"]) > 5.0, "fenghuang climbs during flight (%.1f m)" % st1["lift"])
	check_near(st1["wing_open"], 1.0, 0.05, "fenghuang wings open mid-flight")
	check(st1["y"] >= WorldData.ground_height_at(st1["x"], st1["z"]) + WorldData.FENGHUANG_TERRAIN_CLEARANCE - 0.01, "fenghuang clears hillside")
	for i in 104:
		var st: Dictionary = WorldData.fenghuang_state_at(fh, float(i))
		if st["phase"] == "flying":
			check(st["y"] >= WorldData.ground_height_at(st["x"], st["z"]) + WorldData.FENGHUANG_TERRAIN_CLEARANCE - 0.05, "fenghuang clearance at t=%d" % i)


func _mk_playing(z: Variant = null) -> SimState:
	return SimState.new("playing", 0, z)


func test_simulation() -> void:
	var s: SimState = _mk_playing()
	check_near(s.z, 545.0, 0.01, "sim spawn z")
	check_near(s.y, 0.0, 0.05, "sim spawn y")
	check(s.grounded, "sim spawns grounded")

	# Walk forward (yaw 0 looks down -Z).
	var start_z := s.z
	for i in 120:
		s.step({"forward": true, "camera_yaw": 0.0}, 1.0 / 60.0)
	check(s.z < start_z - 18.0, "walking forward moves down -Z (moved %.1f m)" % (start_z - s.z))
	check(s.z > start_z - 45.0, "walk speed is pilgrim-paced, not teleport")

	# Jump then land.
	var s2: SimState = _mk_playing()
	var jump_events: Array = s2.step({"jump_pressed": true, "jump_held": true, "camera_yaw": 0.0}, 1.0 / 60.0)
	check(jump_events.size() > 0 and jump_events[0]["type"] == "jump", "jump event fires")
	var max_y := 0.0
	var landed := false
	for i in 240:
		s2.step({"jump_held": true, "camera_yaw": 0.0}, 1.0 / 60.0)
		max_y = maxf(max_y, s2.y)
		if i > 20 and s2.grounded:
			landed = true
			break
	check(max_y > 1.8, "jump gains height (%.2f m)" % max_y)
	check(landed, "pilgrim lands again")

	# Glide: hold jump after apex -> slow fall, drains qi.
	var s3: SimState = _mk_playing()
	s3.step({"jump_pressed": true, "jump_held": true, "camera_yaw": 0.0}, 1.0 / 60.0)
	for i in 34:
		s3.step({"jump_held": true, "camera_yaw": 0.0}, 1.0 / 60.0)
	check(s3.gliding, "holding jump past apex starts Qi Glide")
	var qi_before := s3.qi
	for i in 30:
		s3.step({"jump_held": true, "camera_yaw": 0.0}, 1.0 / 60.0)
	check(s3.vy >= SimState.GLIDE_MAX_FALL - 0.05, "glide caps fall speed (vy=%.2f)" % s3.vy)
	check(s3.qi < qi_before, "glide drains qi")

	# Dash costs qi and is faster.
	var s4: SimState = _mk_playing()
	var dash_ev: Array = s4.step({"dash_pressed": true, "forward": true, "camera_yaw": 0.0}, 1.0 / 60.0)
	check(dash_ev.size() > 0 and dash_ev[0]["type"] == "dash", "dash event fires")
	check(s4.qi >= 84.6 and s4.qi <= 86.0, "dash costs 15 qi (qi=%.2f)" % s4.qi)
	check(sim_speed(s4) > 20.0, "dash speed exceeds run speed (%.1f)" % sim_speed(s4))
	check(s4.dash_cooldown > 0.8, "dash cooldown starts")

	# Spirit pulse near the stream restores qi.
	var s5: SimState = _mk_playing()
	s5.qi = 40.0
	var pulse_ev: Array = s5.step({"pulse_pressed": true, "camera_yaw": 0.0}, 1.0 / 60.0)
	check(pulse_ev.size() > 0 and pulse_ev[0]["type"] == "pulse", "pulse event fires")
	check(s5.qi > 40.0, "pulse near the stream restores qi")
	check(s5.pulse_wave_timer > 1.0, "pulse wave starts")

	# Relic discovery.
	var s6: SimState = _mk_playing()
	var relic: Dictionary = WorldData.RELIC_SECRETS[0]
	s6.x = float(relic["x"]) + 1.0
	s6.z = float(relic["z"])
	s6.y = WorldData.ground_height_at(s6.x, s6.z) + 0.2
	var relic_evs: Array = []
	for i in 10:
		var evs: Array = s6.step({"camera_yaw": 0.0}, 1.0 / 60.0)
		relic_evs.append_array(evs)
	var found := false
	for ev in relic_evs:
		if ev["type"] == "relic" and ev["relic_id"] == "mortal-hearth":
			found = true
	check(found, "approaching a shrine discovers its relic")
	check(s6.discovered_relic_ids.size() == 1, "relic recorded")
	check(s6.max_qi > 100.0, "relic raises max qi")
	check(s6.active_relic_toast != null, "relic toast starts")

	# Realm transition event.
	var s7: SimState = _mk_playing(281.0)
	s7.x = WorldData.path_center_x(279.0)
	s7.z = 279.0
	s7.y = WorldData.ground_height_at(s7.x, s7.z)
	var realm_evs: Array = s7.step({"forward": true, "camera_yaw": 0.0}, 1.0 / 60.0)
	var realm_fired := false
	for ev in realm_evs:
		if ev["type"] == "realm" and ev["realm_index"] == 1:
			realm_fired = true
	check(realm_fired, "crossing into Spiritual Mountain fires realm event")
	check(s7.active_realm_banner != null, "realm banner starts")
	check(s7.highest_realm_reached == 1, "highest realm updates")

	# Victory at the Apex Altar.
	var s8: SimState = _mk_playing(-840.0)
	s8.x = WorldData.APEX_ALTAR_X
	s8.z = WorldData.APEX_ALTAR_Z
	s8.y = WorldData.ground_height_at(s8.x, s8.z)
	var vic: Array = s8.step({"camera_yaw": 0.0}, 1.0 / 60.0)
	var won := false
	for ev in vic:
		if ev["type"] == "victory":
			won = true
	check(won and s8.ascended_divine and s8.phase == "gameover", "standing on the Apex Altar ends the pilgrimage")
	check(String(WorldData.resolve_cultivation_stage(0, 0, 545.0, false)["name"]) == "Qi Gathering", "stage 0 at start")
	check(String(WorldData.resolve_cultivation_stage(1, 0, 250.0, false)["name"]) == "Foundation Establishment", "stage 1 at spiritual")
	check(String(WorldData.resolve_cultivation_stage(3, 12, -430.0, false)["name"]) == "Soul Formation", "stage 4 deep in immortal")
	check(String(WorldData.resolve_cultivation_stage(4, 15, -800.0, false)["name"]) == "Dao Integration", "stage 5 at divine")
	check(String(WorldData.resolve_cultivation_stage(4, 15, -840.0, true)["name"]) == "Almighty Sovereign", "final stage after ascension")

	# Corridor clamp keeps the pilgrim inside the scenic bounds.
	var s9: SimState = _mk_playing()
	s9.x = 500.0
	s9.y = 60.0
	for i in 5:
		s9.step({"right": false, "camera_yaw": 0.0}, 1.0 / 60.0)
	check(absf(s9.x - WorldData.path_center_x(s9.z)) <= 44.01, "corridor clamp limits lateral offset")

	# Updraft lifts the pilgrim.
	var s10: SimState = _mk_playing()
	var up: Dictionary = WorldData.SPIRIT_UPDRAFTS[0]
	s10.x = float(up["x"])
	s10.z = float(up["z"])
	s10.y = WorldData.ground_height_at(s10.x, s10.z) + 1.0
	s10.grounded = false
	var up_ev: Array = s10.step({"jump_held": true, "camera_yaw": 0.0}, 1.0 / 60.0)
	var lifted := false
	for ev in up_ev:
		if ev["type"] == "updraft":
			lifted = true
	check(lifted and s10.in_updraft, "spirit updraft activates and lifts")


func sim_speed(s: SimState) -> float:
	return sqrt(s.vx * s.vx + s.vz * s.vz)


func test_models() -> void:
	var required := ["ancient-chinese-house", "big-wild-goose-pagoda", "cherry-blossom-tree", "chinese-buddhist-temple",
		"chinese-dragon", "chinese-garden-pavilion", "chinese-pagoda", "chinese-paifang-archway", "chinese-palace-hall",
		"chinese-temple-pavilion", "forbidden-city-gate", "great-wall-section", "iron-lantern", "koi-fish", "peacock",
		"pine-tree", "red-crowned-crane", "temple-of-heaven", "terracotta-warrior-statue", "wish-sky-lantern"]
	for name in required:
		var path := "res://assets/models/%s.glb" % name
		check(ResourceLoader.exists(path), "model exists: " + name)
		var scene: PackedScene = load(path)
		if scene != null:
			var inst: Node3D = scene.instantiate()
			var aabb := MeshLib.model_aabb(inst)
			check(aabb.size.x > 0.1 and aabb.size.y > 0.1 and aabb.size.z > 0.1, "model has geometry: " + name)
			inst.free()
