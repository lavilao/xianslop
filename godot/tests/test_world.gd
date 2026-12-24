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


var _ran := false
var _post_frames := 0
var _exit_code := 0
var _collision_world: CollisionWorld
var _collision_built := false
var _collision_wait := 0


func _initialize() -> void:
	pass


## Run after the root window is inside the tree, so audio players really play.
## One extra frame lets the audio server mix out the stopped voices before exit.
func _process(_delta: float) -> bool:
	if _ran:
		_post_frames += 1
		if _post_frames < 20:
			return false
		quit(_exit_code)
		return true
	if not _collision_built:
		# Build the Godot physics colliders one frame before the tests so the
		# physics server has stepped them before the capsule queries run.
		_collision_built = true
		_collision_world = CollisionWorld.new()
		get_root().add_child(_collision_world)
		_collision_world.setup(_test_collision_specs())
		return false
	if _collision_wait < 2:
		# Let the physics server flush the new shapes before shape casts run.
		_collision_wait += 1
		return false
	_ran = true
	_run_all()
	return false


func _test_collision_specs() -> Array:
	var specs: Array = WorldData.interior_colliders() + WorldData.pocket_colliders() + WorldData.garden_colliders()
	specs.append_array(WorldData.bridge_colliders())
	specs.append_array(WorldData.boundary_colliders())
	for site in WorldData.PROP_SITES:
		specs.append_array(WorldData.prop_colliders(String(site["model"]), float(site["height"]), WorldData.prop_site_pos(site), float(site.get("rot", 0.0))))
	return specs


func _run_all() -> void:
	test_realms()
	test_path_and_terrain()
	test_stages()
	test_relics_and_updrafts()
	test_soul_stream()
	test_cloud_palace()
	test_sky_life()
	test_dragon_body()
	test_simulation()
	test_pilgrim_feel()
	test_open_pocket()
	test_new_places()
	test_interiors()
	test_warp_keeps_progress()
	test_dialogue()
	test_realm_life()
	test_audio()
	test_persistence()
	test_models()
	test_prop_sites()
	test_collisions()
	if _collision_world != null:
		get_root().remove_child(_collision_world)
		_collision_world.free()
		_collision_world = null
	print("TESTS_PASSED=%d TESTS_FAILED=%d" % [_passed, _failed])
	_exit_code = 1 if _failed > 0 else 0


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


	# Procedural vermilion phoenix (replaces the interim tinted peacock).
	var sky := SkyLife.new()
	get_root().add_child(sky)
	sky.setup()
	check(sky.fenghuang_body != null and sky.fenghuang_head != null, "fenghuang has a procedural body and head")
	check(sky.fenghuang_wing_r != null and sky.fenghuang_wing_l != null, "fenghuang has two procedural wings")
	check(sky.fenghuang_tails.size() == 6, "fenghuang has six tail plumes")
	# Colour invariant: the phoenix must be vermilion/gold, not green (catches RGBA-int colour mistakes).
	var body_mi: MeshInstance3D = sky.fenghuang_body.get_node_or_null("BodyMesh")
	check(body_mi != null, "fenghuang body mesh exists")
	if body_mi != null:
		var arrays: Array = body_mi.mesh.surface_get_arrays(0)
		var vcols: PackedColorArray = arrays[Mesh.ARRAY_COLOR]
		check(vcols.size() > 0, "fenghuang body has vertex colours")
		var sum := Color(0, 0, 0, 0)
		for c in vcols:
			sum += c
		var avg := sum / float(maxi(1, vcols.size()))
		check(avg.r > avg.g and avg.r > avg.b and avg.a > 0.9, "fenghuang body is warm red/gold with full alpha (avg %.2f, %.2f, %.2f, a %.2f)" % [avg.r, avg.g, avg.b, avg.a])
	sky.update(5.0, 430.0, Vector3.ZERO)
	var perched_ang: float = sky.fenghuang_wing_r.rotation.y
	var perched_span: float = sky.fenghuang_wing_r.scale.x
	var perched_y: float = sky.fenghuang_holder.position.y
	sky.update(float(fh["perched_seconds"]) + float(fh["flight_seconds"]) * 0.5, 430.0, Vector3.ZERO)
	var flight_ang: float = sky.fenghuang_wing_r.rotation.y
	var flight_span: float = sky.fenghuang_wing_r.scale.x
	check(absf(perched_ang - flight_ang) > 0.5 and flight_span > perched_span + 0.2, "fenghuang sweeps its wings back when perched and spreads them in flight (sweep %.2f vs %.2f, span %.2f vs %.2f)" % [perched_ang, flight_ang, perched_span, flight_span])
	check(sky.fenghuang_holder.visible and sky.fenghuang_holder.position.y > perched_y + 3.0, "fenghuang climbs when flying")
	var perch_visible := WorldData.sky_habitat_in_view(fh, 430.0)
	check(perch_visible, "fenghuang habitat in view from its grove")

	# Qingyan Qilin: a third living creature on the Spiritual hillside.
	var qd: Dictionary = WorldData.get_sky_habitat("qingyan-qilin")
	check(not qd.is_empty(), "qilin habitat exists")
	var q_graze: Dictionary = WorldData.qilin_state_at(qd, 10.0)
	var q_prance: Dictionary = WorldData.qilin_state_at(qd, 60.0)
	check(q_graze["phase"] == "graze" and q_prance["phase"] == "prance", "qilin grazes then prances")
	check(float(q_prance["leap"]) > 0.2, "qilin leaps while prancing")
	check(Vector2(float(q_graze["x"]) - float(q_prance["x"]), float(q_graze["z"]) - float(q_prance["z"])).length() > 4.0, "qilin moves across the hillside")
	check(float(q_graze["y"]) >= WorldData.ground_height_at(float(q_graze["x"]), float(q_graze["z"])), "qilin stays on the ground")
	check(WorldData.sky_habitat_in_view(qd, 150.0) and not WorldData.sky_habitat_in_view(qd, 420.0), "qilin culled for distant viewers")
	check(sky.qilin_holder != null and sky.qilin_head != null and sky.qilin_tail != null, "procedural qilin built")
	sky.update(10.0, 150.0, Vector3.ZERO)
	check(sky.qilin_holder.visible, "qilin visible from the Spiritual road")
	var qp0: Vector3 = sky.qilin_holder.position
	var qhead_graze: float = sky.qilin_head.rotation.x
	sky.update(60.0, 150.0, Vector3.ZERO)
	var qp1: Vector3 = sky.qilin_holder.position
	check(qp0.distance_to(qp1) > 4.0, "qilin holder moves over its cycle")
	check(qhead_graze > 0.4 and sky.qilin_head.rotation.x < 0.3, "qilin lowers its head to graze and raises it to prance")
	sky.update(60.0, 420.0, Vector3.ZERO)
	check(not sky.qilin_holder.visible, "qilin hidden when viewer is far")
	# Reactive Qilin: notices the pilgrim, freezes and watches, then flees if approached.
	var qfar := Vector3(1000.0, 0.0, 1000.0)
	sky.update(20.0, 150.0, qfar)
	check(sky.qilin_state() == "calm", "qilin is calm with the pilgrim far away")
	var qbase: Vector3 = sky.qilin_holder.position
	sky.update(20.0, 150.0, Vector3(qbase.x + 18.0, 0.0, qbase.z))
	check(sky.qilin_state() == "notice", "qilin notices a pilgrim within 24 m")
	var qfrozen: Vector3 = sky.qilin_holder.position
	sky.update(21.0, 150.0, Vector3(qbase.x + 18.0, 0.0, qbase.z))
	check(sky.qilin_holder.position.distance_to(qfrozen) < 0.01, "qilin freezes while it watches the pilgrim")
	check(absf(wrapf(sky.qilin_holder.rotation.y - (-PI * 0.5), -PI, PI)) < 0.3, "qilin turns its head toward the pilgrim")
	sky.update(22.5, 150.0, Vector3(qfrozen.x + 8.0, 0.0, qfrozen.z))
	check(sky.qilin_state() == "flee", "qilin flees when the pilgrim stays close")
	var qflee0: Vector3 = sky.qilin_holder.position
	sky.update(24.0, 150.0, Vector3(qfrozen.x + 8.0, 0.0, qfrozen.z))
	check(sky.qilin_holder.position.distance_to(qfrozen) > 8.0, "qilin leaps away from the pilgrim")
	check(sky.qilin_holder.position.distance_to(qflee0) > 4.0, "qilin keeps running while fleeing")
	sky.update(31.0, 150.0, qfar)
	check(sky.qilin_state() == "calm", "qilin settles after its flight")
	# Notice then walk away: it calms without fleeing.
	sky.update(40.0, 150.0, qfar)
	var qbase2: Vector3 = sky.qilin_holder.position
	sky.update(40.0, 150.0, Vector3(qbase2.x + 18.0, 0.0, qbase2.z))
	check(sky.qilin_state() == "notice", "qilin notices a second time after calming")
	sky.update(45.0, 150.0, qfar)
	check(sky.qilin_state() == "calm", "qilin returns to its routine if the pilgrim leaves")
	get_root().remove_child(sky)
	sky.free()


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


func test_realm_life() -> void:
	var rl := RealmLife.new()
	get_root().add_child(rl)
	rl.setup()
	var rep: Array = rl.pad_report()
	check(rep.size() == 15, "realm life builds all 15 stage scenes")
	var pad_by_id: Dictionary = {}
	for pad in WorldData.STAGE_PADS:
		var key := "%.2f|%.2f" % [pad["x"], pad["z"]]
		pad_by_id[key] = pad
	# Every pad has figures and motion kinds.
	for r in rep:
		var id: String = r["id"]
		check(int(r["figures"]) >= 1, "stage %s has figures (%d)" % [id, int(r["figures"])])
		check((r["kinds"] as Array).size() >= 1, "stage %s has motion" % id)
		var key2 := "%.2f|%.2f" % [float(r["x"]), float(r["z"])]
		check(pad_by_id.has(key2), "stage %s sits on its stage pad" % id)
		if pad_by_id.has(key2):
			check_near(float(r["y"]), float(pad_by_id[key2]["y"]), 0.06, "stage %s stands on the flat pad" % id)
	# Scene content per pad (mirrors src/game/realmLife.ts).
	check(rl.pad_figures("mortal-fields") == 4, "four farmers at mortal-fields")
	check(rl.pad_figures("mortal-sermon") == 8, "preacher and seven listeners at mortal-sermon")
	check(rl.pad_figures("spirit-drill") == 9, "nine disciples at spirit-drill")
	check(rl.pad_figures("spirit-yao") == 4, "two yao beasts and two cultivators at spirit-yao")
	check(rl.pad_figures("xuan-standoff") == 8, "four xiandao and four modao at xuan-standoff")
	check(rl.pad_figures("xuan-ferry") == 5, "four lantern bearers and boatman at xuan-ferry")
	check(rl.pad_figures("immortal-kneel") == 6, "five kneelers and mourner at immortal-kneel")
	check(rl.pad_figures("divine-sermon") == 10, "preacher and nine listeners at divine-sermon")
	check(rl.pad_figures("divine-procession") == 5, "five figures at divine-procession")
	var kinds_ok := true
	for r in rep:
		var id2: String = r["id"]
		var want := ""
		if id2 == "mortal-fields": want = "chop"
		if id2 == "spirit-drill": want = "lunge"
		if id2 == "xuan-standoff": want = "point"
		if id2 == "xuan-ferry": want = "walk"
		if id2 == "immortal-kneel" or id2 == "mortal-sermon": want = "kneel"
		if want != "" and not (r["kinds"] as Array).has(want):
			kinds_ok = false
			print("    pad %s missing kind %s (%s)" % [id2, want, str(r["kinds"])])
	check(kinds_ok, "expected motion kinds are staged on the key pads")
	# Roadside life counts (src/game/livingWorld.ts).
	check(rl._walkers.size() == 8, "eight roadside villagers on chores (got %d)" % rl._walkers.size())
	check(rl._duels.size() == 10, "ten roadside duels: four yao skirmishes + six xian/modao duels (got %d)" % rl._duels.size())
	check(rl._boats.size() == 4, "four soul-ferry boats in the Yellow Springs (got %d)" % rl._boats.size())
	check(rl._beacons.size() == 5, "five soul-flame beacons mark the story ruins")
	check(rl._motes.size() >= 50, "vignette motes present (%d)" % rl._motes.size())
	# Banner tints must be opaque RGB colours (catches RGBA-int colour mistakes).
	var banner_ok := true
	var banner_count := 0
	for p3 in rl._pads:
		for ch in (p3["root"] as Node3D).get_children():
			if ch is MeshInstance3D and (ch as MeshInstance3D).material_override is ShaderMaterial:
				var sm: ShaderMaterial = (ch as MeshInstance3D).material_override
				if sm.shader != null and sm.shader.resource_path.ends_with("banner.gdshader"):
					banner_count += 1
					var tint: Color = sm.get_shader_parameter("tint")
					if tint.a < 0.99 or tint.r + tint.g + tint.b < 0.3:
						banner_ok = false
						print("    bad banner tint ", tint)
	check(banner_count == 5, "five stage banners placed (%d)" % banner_count)
	check(banner_ok, "banner tints are opaque colours")
	check(rl._crowds.size() >= 20, "crowds: 15 pad crowds + 2 sect formations + extras (%d)" % rl._crowds.size())
	# Every stage pad has a father than 0 ground clearance for its figures: figures are inside 12 m of the pad centre.
	# Motion: lunge crowd transforms change over time.
	var moved := false
	for c in rl._crowds:
		if c["kind"] == "lunge" and absf(float(c["z"]) - 259.5) < 1.0:
			rl.update(0.0, float(c["z"]))
			var tr0: Transform3D = c["sample"]
			rl.update(1.3, float(c["z"]))
			var tr1: Transform3D = c["sample"]
			moved = tr0.origin.distance_to(tr1.origin) > 0.02 or absf(tr0.basis.x.x - tr1.basis.x.x) > 0.01
			break
	check(moved, "stage figures move over time")
	# Distance culling: near pads visible, far pads hidden.
	rl.update(0.5, 507.5)
	var near_visible := 0
	var far_hidden := 0
	for p2 in rl._pads:
		var root: Node3D = p2["root"]
		if absf(float(p2["z"]) - 507.5) < 20.0 and root.visible:
			near_visible += 1
		if absf(float(p2["z"]) - 507.5) > 230.0 and not root.visible:
			far_hidden += 1
	check(near_visible == 3, "mortal pads visible from the mortal valley (%d)" % near_visible)
	check(far_hidden == 12, "distant realm pads culled (%d)" % far_hidden)
	var near_ids: Array = rl.near_pad_ids(507.5)
	check(near_ids.size() == 3 and near_ids.has("mortal-sermon"), "near_pad_ids reports the three mortal scenes")
	check(rl.near_pad_ids(-664.5).has("divine-throne-ruin"), "near_pad_ids reports the divine scenes")
	# Duel motion: fighters circle and the bolt moves.
	rl.update(0.0, -136.5)
	var d0: Dictionary = rl._duels[5]
	var a0: Vector3 = (d0["a"] as Node3D).position
	rl.update(1.7, -136.5)
	var a1: Vector3 = (d0["a"] as Node3D).position
	check(a0.distance_to(a1) > 0.5, "duel fighters circle over time")
	check(Vector2(a0.x - a1.x, a0.z - a1.z).length() < 5.5, "duel fighters stay near their arena")
	# Ferry boat motion.
	var b0: Vector3 = (rl._boats[0]["node"] as Node3D).position
	rl.update(3.4, -136.5)
	var b1: Vector3 = (rl._boats[0]["node"] as Node3D).position
	check((rl._boats[0]["node"] as Node3D).visible, "ferry boats visible from Xuan Abyss")
	check(absf(b1.z - b0.z) > 1.0, "ferry boats glide along the Yellow Springs")
	# Autonomous Xuan roadside skirmish: gather, clash, aftermath, rest.
	check(RealmLife.skirmish_phase(10.0) == "rest", "skirmish rests at t=10")
	check(RealmLife.skirmish_phase(30.0) == "gather", "skirmish gathers at t=30")
	check(RealmLife.skirmish_phase(44.0) == "clash", "skirmish clashes at t=44")
	check(RealmLife.skirmish_phase(60.0) == "aftermath", "skirmish leaves an aftermath at t=60")
	check(RealmLife.skirmish_phase(77.0) == "rest", "skirmish cycle repeats")
	check(not rl._skirmish.is_empty(), "skirmish is built")
	var sk_root: Node3D = rl._skirmish["root"]
	var sk_a: Node3D = rl._skirmish["a"]
	var sk_b: Node3D = rl._skirmish["b"]
	var sk_bolt: Node3D = rl._skirmish["bolt"]
	var sk_flag: Node3D = rl._skirmish["flag"]
	var sk_scorch: Node3D = rl._skirmish["scorch"]
	rl.update(10.0, -62.0)
	check(not sk_root.visible, "skirmish hidden during rest")
	rl.update(30.0, -62.0)
	check(sk_root.visible and sk_a.visible and sk_b.visible, "skirmish fighters appear and gather")
	check(not sk_flag.visible, "no fallen banner before the clash")
	var ga: Vector3 = sk_a.position
	rl.update(33.0, -62.0)
	var ga2: Vector3 = sk_a.position
	check(ga.distance_to(ga2) > 1.0, "gathering fighters approach each other")
	rl.update(44.0, -62.0)
	var ca: Vector3 = sk_a.position
	check(sk_bolt.visible, "spirit bolt flies during the clash")
	rl.update(45.5, -62.0)
	var ca2: Vector3 = sk_a.position
	check(ca.distance_to(ca2) > 0.5, "skirmish fighters circle during the clash")
	rl.update(58.0, -62.0)
	check(sk_flag.visible and sk_scorch.visible, "aftermath leaves a banner and scorch mark")
	check(not sk_bolt.visible, "bolt gone in the aftermath")
	rl.update(58.0, 300.0)
	check(not sk_root.visible, "skirmish culled for distant viewers")
	# Reactive skirmish: the pilgrim's approach changes the fight and its outcome.
	var sk_ctr: Vector3 = rl._skirmish["center"]
	var near_pilgrim := sk_ctr + Vector3(3.0, 0.0, 1.0)
	var far_pilgrim := sk_ctr + Vector3(120.0, 0.0, 0.0)
	rl.update(80.0, -62.0, far_pilgrim)   # rest resets the event
	rl.update(30.0, -62.0, near_pilgrim)
	check(rl.skirmish_state() == "notice", "gather halts when the pilgrim comes close")
	rl.update(80.0, -62.0, far_pilgrim)
	rl.update(40.0, -62.0, near_pilgrim)
	check(rl.skirmish_state() == "notice", "clash halts and both adepts watch the pilgrim")
	check(not sk_bolt.visible, "spirit bolt vanishes while the adepts stare")
	var pa: Vector3 = sk_a.position
	rl.update(41.0, -62.0, near_pilgrim)
	check(sk_a.position.distance_to(pa) < 0.01, "adepts stay frozen during the notice pause")
	rl.update(43.0, -62.0, near_pilgrim)
	check(rl.skirmish_state() == "escalate" and sk_bolt.visible, "clash resumes harder after the pause")
	rl.update(58.0, -62.0, far_pilgrim)
	check(rl.skirmish_state() == "aftermath-flee" and rl.skirmish_outcome() == "flee", "approaching makes the modao adept flee")
	check(not sk_b.visible, "fleeing modao adept has left the field")
	check(sk_a.visible and sk_flag.visible and sk_scorch.visible, "xiandao victor stands beside the fallen banner")
	rl.update(80.0, -62.0, far_pilgrim)
	rl.update(40.0, -62.0, far_pilgrim)
	check(rl.skirmish_state() == "clash" and rl.skirmish_outcome() == "fall", "undisturbed clash keeps its normal outcome")
	rl.update(58.0, -62.0, far_pilgrim)
	check(rl.skirmish_state() == "aftermath-fall" and sk_b.visible, "undisturbed clash leaves the fallen modao adept")
	get_root().remove_child(rl)
	rl.free()


func test_open_pocket() -> void:
	var grove: Vector3 = WorldData.fenghuang_grove_center()
	var z: float = grove.z
	var cx: float = WorldData.path_center_x(z)
	check_near(WorldData.corridor_limit(z, 1.0), 44.0, 0.001, "east side stays the normal corridor at the grove")
	check(WorldData.corridor_limit(z, -1.0) >= 60.0, "grove open pocket widens the west side")
	check_near(WorldData.corridor_limit(z + 200.0, -1.0), 44.0, 0.001, "pocket closes far from the grove")
	# Walk west from the corridor edge toward the grove; the sim must let the pilgrim reach it.
	var s := SimState.new("playing", 0, z)
	s.x = cx - 44.0
	s.y = WorldData.ground_height_at(s.x, s.z)
	var got_place := false
	var toast_title := ""
	for i in 200:
		var evs: Array = s.step({"left": true, "camera_yaw": 0.0}, 0.05)
		for ev in evs:
			if ev["type"] == "place" and ev["place_id"] == "wutong-grove":
				got_place = true
				if s.active_place_toast != null:
					toast_title = String(s.active_place_toast["title"])
	check(s.x < cx - 50.0, "pilgrim can walk off the corridor into the grove (offset %.1f)" % (s.x - cx))
	check(got_place, "reaching the grove fires the place discovery")
	check(s.visited_places.has("wutong-grove"), "grove is recorded as visited")
	check(toast_title == "Wutong Grove", "grove toast is shown when the grove is reached")
	for i in 200:
		s.step({"left": true, "camera_yaw": 0.0}, 0.05)
	check(s.x >= cx - 64.01, "grove pocket clamps at its outer edge (offset %.1f)" % (s.x - cx))


func test_warp_keeps_progress() -> void:
	var s := SimState.new("playing", 0, 500.0)
	s.discovered_relic_ids = ["mortal-hearth"]
	s.visited_places = ["wutong-grove"]
	s.max_qi = 120.0
	s.warp_to_place(265.0)
	var evs: Array = s.step({}, 0.05)
	var got_realm := false
	for ev in evs:
		if ev["type"] == "realm" and int(ev["realm_index"]) == 1:
			got_realm = true
	check(got_realm, "warping across a realm border fires the realm event")
	check(s.realm_index == 1, "warp updates the realm on the next step")
	check(s.discovered_relic_ids.has("mortal-hearth") and s.visited_places.has("wutong-grove"), "warp keeps relics and places")
	check_near(s.z, 265.0, 0.1, "warp moves the pilgrim to the target")
	check_near(s.qi, s.max_qi, 0.01, "warp keeps qi")


func test_dialogue() -> void:
	check(Dialogue.SPOTS.size() == 7, "seven dialogue figures are defined")
	var ids: Array = []
	var pads: Array = []
	for d in Dialogue.SPOTS:
		ids.append(d["id"])
		pads.append(d["pad"])
		check(String(d["name"]) != "" and String(d["chinese"]) != "" and String(d["role"]) != "", "dialogue %s has name, Chinese name and role" % d["id"])
		check((d["lines"] as Array).size() >= 3, "dialogue %s has at least three lines" % d["id"])
		for line in d["lines"]:
			check(String(line).length() > 20, "dialogue %s line is real text" % d["id"])
		check(Color(String(d["color"])).a > 0.9, "dialogue %s has an opaque colour" % d["id"])
	var pads_unique := true
	for i in pads.size():
		for j in range(i + 1, pads.size()):
			if pads[i] == pads[j]:
				pads_unique = false
	check(pads_unique, "dialogue figures stand at different places")
	check(not Dialogue.get_spot("shendao-preacher").is_empty() and Dialogue.get_spot("nobody").is_empty(), "dialogue lookup works")
	var rl := RealmLife.new()
	get_root().add_child(rl)
	rl.setup()
	var spots: Array = rl.dialogue_spots()
	check(spots.size() == 7, "seven dialogue spots placed in the world")
	var realms_seen: Array = []
	for sp in spots:
		var ri := WorldData.get_realm_index_at_z(float(sp["z"]))
		if not realms_seen.has(ri):
			realms_seen.append(ri)
		var near: Dictionary = rl.dialogue_spot_near(Vector3(float(sp["x"]) + 2.0, float(sp["y"]), float(sp["z"])), 4.8)
		check(not near.is_empty() and near["id"] == sp["id"], "dialogue spot %s is found when the pilgrim is close" % sp["id"])
		check(rl.dialogue_spot_near(Vector3(float(sp["x"]) + 20.0, float(sp["y"]), float(sp["z"])), 4.8).is_empty(), "dialogue spot %s is not found from afar" % sp["id"])
	check(realms_seen.size() == 5, "dialogue figures live in all five realms (%s)" % str(realms_seen))
	get_root().remove_child(rl)
	rl.free()


func test_persistence() -> void:
	var s := SimState.new("playing", 0, 500.0)
	s.discovered_relic_ids = ["relic-a", "relic-b"]
	s.visited_places = ["wutong-grove"]
	s.max_qi = 132.0
	s.qi = 88.0
	s.cultivation_stage_index = 4
	s.cultivation_stage_name = String(WorldData.CULTIVATION_STAGES[4]["name"])
	s.cultivation_chinese = String(WorldData.CULTIVATION_STAGES[4]["chinese"])
	s.scarf_segments = 11
	s.elapsed_seconds = 321.5
	var path := "user://soulstream_test_save.json"
	SaveGame.clear(path)
	check(not SaveGame.has_save(path), "no test save before writing")
	check(SaveGame.save_to(path, s), "save writes a file")
	check(SaveGame.has_save(path), "saved file exists")
	var data: Dictionary = SaveGame.load_from(path)
	check(not data.is_empty(), "save loads back")
	var r := SimState.from_save_dict(data, "playing")
	check(r.phase == "playing", "restored phase")
	check_near(r.z, s.z, 0.01, "restored z")
	check_near(r.x, s.x, 0.01, "restored x")
	check(r.discovered_relic_ids.size() == 2 and r.discovered_relic_ids.has("relic-b"), "restored relics")
	check(r.visited_places.has("wutong-grove"), "restored places")
	check_near(r.max_qi, 132.0, 0.01, "restored max qi")
	check_near(r.qi, 88.0, 0.01, "restored qi")
	check(r.cultivation_stage_index == 4 and r.cultivation_stage_name == s.cultivation_stage_name, "restored cultivation stage")
	check(r.scarf_segments == 11, "restored scarf length")
	check_near(r.elapsed_seconds, 321.5, 0.01, "restored elapsed time")
	var win := SimState.new("playing", 0, -836.0)
	win.ascended_divine = true
	var w2 := SimState.from_save_dict(win.to_save_dict(), "playing")
	check(w2.ascended_divine and w2.phase == "gameover", "ascended save restores to the end screen")
	# A continued run starts without stale toast overlays.
	s.active_relic_toast = {"title": "Old", "inscription": "Old", "timer": 3.0}
	s.active_place_toast = {"title": "Old", "inscription": "Old", "timer": 3.0}
	var clean := SimState.from_save_dict(s.to_save_dict(), "playing")
	check(clean.active_relic_toast == null and clean.active_place_toast == null and clean.active_realm_banner == null, "continue clears stale relic and place toasts")
	# Audio settings are saved alongside progress.
	check(SaveGame.save_to(path, s, {"music_gain": 6.0, "sfx_gain": -3.0, "muted": true}), "save writes audio settings")
	var with_settings: Dictionary = SaveGame.load_from(path)
	check_near(float(with_settings.get("music_gain", 0.0)), 6.0, 0.001, "saved music trim")
	check_near(float(with_settings.get("sfx_gain", 0.0)), -3.0, 0.001, "saved effects trim")
	check(bool(with_settings.get("muted", false)), "saved mute flag")
	check(SimState.from_save_dict(with_settings, "playing").discovered_relic_ids.size() == 2, "progress and settings share one save file")
	SaveGame.clear(path)
	check(not SaveGame.has_save(path), "test save removed")
	check(SaveGame.load_from(path).is_empty(), "missing save loads empty")


func test_audio() -> void:
	# Ambience beds: one per realm, loopable, distinct and audible.
	var first_by_realm: Array = []
	for i in 5:
		var amb: PackedFloat32Array = AudioSynth.ambience(i)
		check(amb.size() == int(AudioSynth.LOOP_SECONDS * AudioSynth.RATE), "ambience %d length" % i)
		var peak := 0.0
		var energy := 0.0
		for k in range(0, amb.size(), 7):
			peak = maxf(peak, absf(amb[k]))
			energy += amb[k] * amb[k]
		check(peak > 0.2 and peak <= 1.0, "ambience %d level (%.2f)" % [i, peak])
		check(energy > 0.5, "ambience %d not silent" % i)
		var seam := absf(amb[amb.size() - 1] - amb[0])
		check(seam < 0.3, "ambience %d loops without a click (%.3f)" % [i, seam])
		var distinct := true
		for prev in first_by_realm:
			if absf(float(prev) - amb[1000]) < 0.0002:
				distinct = false
		check(distinct, "ambience %d differs from earlier realms" % i)
		first_by_realm.append(amb[1000])
	# Music loops: one per realm, 6 s, loopable and distinct.
	var music_first: Array = []
	for i in 5:
		var mu: PackedFloat32Array = AudioSynth.music(i)
		check(mu.size() == int(AudioSynth.MUSIC_LOOP_SECONDS * AudioSynth.RATE), "music %d length" % i)
		var mpeak := 0.0
		var menergy := 0.0
		for k in range(0, mu.size(), 7):
			mpeak = maxf(mpeak, absf(mu[k]))
			menergy += mu[k] * mu[k]
		check(mpeak > 0.2 and mpeak <= 1.0, "music %d level (%.2f)" % [i, mpeak])
		check(menergy > 0.5, "music %d not silent" % i)
		var mseam := absf(mu[mu.size() - 1] - mu[0])
		check(mseam < 0.3, "music %d loops without a click (%.3f)" % [i, mseam])
		var mdistinct := true
		for prev in music_first:
			if absf(float(prev) - mu[2000]) < 0.0002:
				mdistinct = false
		check(mdistinct, "music %d differs from earlier realms" % i)
		music_first.append(mu[2000])
	# Wonder layer: 8 s looping chime pad.
	var wnd: PackedFloat32Array = AudioSynth.wonder()
	check(wnd.size() == int(AudioSynth.WONDER_LOOP_SECONDS * AudioSynth.RATE), "wonder layer length")
	var wpeak := 0.0
	var wenergy := 0.0
	for k in range(0, wnd.size(), 7):
		wpeak = maxf(wpeak, absf(wnd[k]))
		wenergy += wnd[k] * wnd[k]
	check(wpeak > 0.2 and wpeak <= 1.0, "wonder layer level (%.2f)" % wpeak)
	check(wenergy > 0.5, "wonder layer not silent")
	check(absf(wnd[wnd.size() - 1] - wnd[0]) < 0.3, "wonder layer loops without a click (%.3f)" % absf(wnd[wnd.size() - 1] - wnd[0]))
	# Event one-shots.
	check(AudioDirector.SFX_NAMES.size() == 16, "sixteen event sounds defined")
	for nm in AudioDirector.SFX_NAMES:
		var buf: PackedFloat32Array = AudioSynth.sfx(String(nm))
		var dur := float(buf.size()) / float(AudioSynth.RATE)
		check(dur > 0.08 and dur < 4.0, "sfx %s duration %.2f s" % [nm, dur])
		var pk := 0.0
		for k in range(0, buf.size(), 3):
			pk = maxf(pk, absf(buf[k]))
		check(pk > 0.15 and pk <= 1.0, "sfx %s level %.2f" % [nm, pk])
	# Stream wrapper: loops and one-shots.
	var wav_one: AudioStreamWAV = AudioSynth.stream(AudioSynth.sfx("relic"), false)
	check(wav_one.loop_mode == AudioStreamWAV.LOOP_DISABLED, "one-shot stream does not loop")
	check(wav_one.format == AudioStreamWAV.FORMAT_16_BITS and wav_one.mix_rate == AudioSynth.RATE, "stream is 16-bit mono at synth rate")
	var wav_loop: AudioStreamWAV = AudioSynth.stream(AudioSynth.ambience(0), true)
	check(wav_loop.loop_mode == AudioStreamWAV.LOOP_FORWARD, "ambience stream loops forward")
	check(wav_loop.loop_end == wav_loop.data.size() / 2, "loop covers the whole buffer")
	# Director: setup, mute toggle on the Master bus, blend update.
	AudioDirector.force_playback = true
	var ad := AudioDirector.new()
	get_root().add_child(ad)
	ad.setup()
	check(not ad.muted and not AudioServer.is_bus_mute(0), "audio starts unmuted")
	ad.set_muted(true)
	check(ad.muted and AudioServer.is_bus_mute(0), "mute toggles the Master bus")
	ad.play("relic")
	check(ad.debug()["muted"] == true, "muted state reported in debug")
	ad.set_muted(false)
	check(not ad.muted and not AudioServer.is_bus_mute(0), "unmute restores the Master bus")
	for i in 30:
		ad.update(0.05, WorldData.get_realm_blend_at_z(400.0), false, false)
	var dbg: Dictionary = ad.debug()
	check(dbg.has("ambient_realms") and dbg.has("muted") and dbg.has("master_muted"), "audio debug info present")
	check(dbg.has("music_realms") and dbg.has("music_gain") and dbg.has("sfx_gain"), "music and volume state reported in debug")
	ad.adjust_music(-6.0)
	ad.adjust_sfx(-3.0)
	check_near(ad.music_gain, -6.0, 0.001, "music volume trim")
	check_near(ad.sfx_gain, -3.0, 0.001, "effects volume trim")
	ad.set_music_gain(-12.0)
	ad.set_sfx_gain(-9.0)
	check_near(ad.music_gain, -12.0, 0.001, "music slider sets the trim")
	check_near(ad.sfx_gain, -9.0, 0.001, "effects slider sets the trim")
	# Positional one-shots and the wonder layer.
	ad.play_at("dragon_call", Vector3(3.0, 40.0, 100.0), 0.0)
	check(String(ad.debug().get("last_positional", "")) == "dragon_call", "positional one-shot plays at a world position")
	var pdbg: Array = ad.debug().get("positional", [])
	var pos_playing := false
	var pos_vol := -80.0
	for pe in pdbg:
		if bool(pe.get("playing", false)):
			pos_playing = true
			pos_vol = float(pe.get("volume_db", -80.0))
	check(pos_playing, "positional voice reports playing")
	check(pos_vol > -20.0, "positional voice is audible (%.1f dB)" % pos_vol)
	var pdbg2: Dictionary = ad.debug()
	check(String(pdbg2.get("last_positional", "")) == "dragon_call" and bool(pdbg2.get("last_positional_playing", false)), "positional call is recorded as playing at trigger")
	check(float(pdbg2.get("last_positional_db", -80.0)) > -20.0, "recorded positional volume is audible (%.1f dB)" % float(pdbg2.get("last_positional_db", -80.0)))
	check(int(pdbg2.get("positional_plays", 0)) == 1, "positional call counter increments")
	ad.trigger_wonder(2.0)
	for i in 30:
		ad.update(0.05, WorldData.get_realm_blend_at_z(400.0), false, false)
	var wdbg: Dictionary = ad.debug()
	check(float(wdbg.get("wonder_db", -80.0)) > -40.0, "wonder layer swells in after a discovery (%.1f dB)" % float(wdbg.get("wonder_db", -80.0)))
	check(float(wdbg.get("wonder_timer", 0.0)) > 0.0, "wonder layer timer is running")
	check(bool(wdbg.get("music_playing", false)), "realm music voice reports playing")
	var music_vols: Array = wdbg.get("music_volume_db", [])
	var max_music_vol := -80.0
	for mv in music_vols:
		max_music_vol = maxf(max_music_vol, float(mv))
	check(max_music_vol > -40.0, "realm music voice is audible (%.1f dB)" % max_music_vol)
	check(bool(wdbg.get("wonder_playing", false)), "wonder voice reports playing")
	check(float(wdbg.get("wonder_volume_db", -80.0)) > -40.0, "wonder voice is audible (%.1f dB)" % float(wdbg.get("wonder_volume_db", -80.0)))
	ad.shutdown()
	var sdbg: Dictionary = ad.debug()
	check(not bool(sdbg.get("wonder_playing", true)) and not bool(sdbg.get("music_playing", true)), "shutdown stops the wonder and music voices")
	check((sdbg.get("positional", []) as Array).is_empty(), "shutdown clears the positional voices")
	get_root().remove_child(ad)
	ad.free()


func test_dragon_body() -> void:
	var def: Dictionary = WorldData.get_sky_habitat("yunhe-long")
	var n: int = int(def["segments"])
	check(n == 46, "dragon body has 46 segments")
	var p_head: Vector3 = WorldData.long_body_point(def, 0.5, 0, 12.0)
	var p_next: Vector3 = WorldData.long_body_point(def, 0.5, 1, 12.0)
	var route: Vector3 = WorldData.long_route_point(def, 0.5)
	check(p_head.distance_to(route) < 2.0, "dragon head rides the route (%.2f m off)" % p_head.distance_to(route))
	check(p_head.distance_to(p_next) < float(def["segment_spacing"]) * 1.6 and p_head.distance_to(p_next) > 0.6, "dragon segments sit about one spacing apart (%.2f)" % p_head.distance_to(p_next))
	var p_mid_a: Vector3 = WorldData.long_body_point(def, 0.5, 22, 0.0)
	var p_mid_b: Vector3 = WorldData.long_body_point(def, 0.5, 22, 1.0)
	check(p_mid_a.distance_to(p_mid_b) > 1.0, "dragon body snakes over time at a fixed route point (%.2f m)" % p_mid_a.distance_to(p_mid_b))
	var p_head_b: Vector3 = WorldData.long_body_point(def, 0.5, 0, 1.0)
	check(p_head.distance_to(p_head_b) < 1.5, "dragon head stays steady while the body sways")
	var prev: Vector3 = WorldData.long_body_point(def, 0.5, 0, 12.0)
	var span := 0.0
	for i in range(1, n):
		var cur: Vector3 = WorldData.long_body_point(def, 0.5, i, 12.0)
		span += prev.distance_to(cur)
		prev = cur
	check(span > 55.0 and span < 110.0, "dragon body spans about 72 m along its serpentine path (%.1f m)" % span)
	var p_tail: Vector3 = WorldData.long_body_point(def, 0.5, n - 1, 12.0)
	check(p_tail.z > p_head.z, "dragon tail trails behind the head")
	# Built dragon: segments, fins, head and limbs, culled when far.
	var sky := SkyLife.new()
	get_root().add_child(sky)
	sky.setup()
	check(sky.dragon_body_mm != null and sky.dragon_body_mm.instance_count == n, "procedural dragon MultiMesh has one segment per body point")
	check(sky.dragon_head != null and sky.dragon_limbs.size() == 4, "dragon has a head and four clawed limbs")
	check(sky.fenghuang_nest != null, "fenghuang nest is built in the canopy")
	sky.update(33.0, 150.0, Vector3.ZERO)
	check(sky.dragon_holder.visible, "dragon visible mid-crossing")
	var head_w: Vector3 = WorldData.long_body_point(def, 0.5, 0, 33.0)
	check(sky.dragon_segment_position(0).distance_to(head_w) < 0.05, "dragon segment 0 follows the head route point")
	check(sky.dragon_segment_position(20).distance_to(head_w) > 12.0, "dragon body trails far behind its head")
	check(sky.dragon_head.position.distance_to(head_w) < 4.0, "dragon head mesh sits just ahead of the body")
	sky.update(100.0, 150.0, Vector3.ZERO)
	check(not sky.dragon_holder.visible, "dragon hidden between crossings")
	# Fenghuang nesting and preening phases.
	var fh: Dictionary = WorldData.get_sky_habitat("wutong-fenghuang")
	var flight_end: float = float(fh["perched_seconds"]) + float(fh["flight_seconds"])
	check(WorldData.fenghuang_phase_at(fh, flight_end + 2.0) == "nesting", "fenghuang nests just after landing")
	check(WorldData.fenghuang_phase_at(fh, 100.0) == "preening", "fenghuang preens before its next flight")
	check(WorldData.fenghuang_phase_at(fh, float(fh["perched_seconds"]) + 10.0) == "flying", "fenghuang phase is flying mid-loop")
	sky.update(flight_end + 3.0, 430.0, Vector3.ZERO)
	check(sky.fenghuang_state() == "nesting", "fenghuang settles into the nest")
	var nest_y: float = sky.fenghuang_body.position.y
	var nest_head: float = sky.fenghuang_head.rotation.x
	sky.update(100.0, 430.0, Vector3.ZERO)
	check(sky.fenghuang_state() == "preening", "fenghuang preens on the perch")
	check(sky.fenghuang_body.position.y > nest_y + 0.3, "nesting bird sits lower than a preening bird")
	check(nest_head > 0.4 and sky.fenghuang_head.rotation.x < 0.4, "nesting bird bows its head over the nest")
	check(sky.fenghuang_nest.visible, "nest stays visible in the grove")
	get_root().remove_child(sky)
	sky.free()


func test_pilgrim_feel() -> void:
	var pil := Pilgrim.new()
	get_root().add_child(pil)
	pil.setup()
	check(pil.body != null and pil.arm_l != null and pil.arm_r != null, "pilgrim has a body and two sleeved arms")
	check(pil.scarf_mi != null, "pilgrim keeps the luminous scarf")
	var cam := Vector3(0.0, 6.0, 560.0)
	# Walking: arms swing back and forth.
	var s := SimState.new("playing", 0, 545.0)
	var min_arm := 100.0
	var max_arm := -100.0
	for i in 60:
		s.step({"forward": true, "camera_yaw": 0.0}, 1.0 / 60.0)
		pil.update_pilgrim(s, 1.0 / 60.0, float(i) / 60.0, cam)
		var ax: float = pil.arm_l.rotation.x
		min_arm = minf(min_arm, ax)
		max_arm = maxf(max_arm, ax)
	check(max_arm - min_arm > 0.25, "arms swing while walking (range %.2f rad)" % (max_arm - min_arm))
	# Gliding: arms spread wide and sweep back.
	var s2 := SimState.new("playing", 0, 545.0)
	s2.step({"jump_pressed": true, "jump_held": true, "camera_yaw": 0.0}, 1.0 / 60.0)
	for i in 34:
		s2.step({"jump_held": true, "camera_yaw": 0.0}, 1.0 / 60.0)
	check(s2.gliding, "sim enters Qi Glide for the pose check")
	for i in 30:
		pil.update_pilgrim(s2, 0.05, 2.0 + float(i) * 0.05, cam)
	var gp: Dictionary = pil.pose()
	check(float(gp["spread"]) > 0.9, "arms spread wide in Qi Glide (%.2f)" % float(gp["spread"]))
	check(float(gp["arm_l_z"]) < -0.9 and float(gp["arm_r_z"]) > 0.9, "sleeves rise outward in Qi Glide")
	check(float(gp["arm_l_x"]) < -0.2, "arms sweep back in Qi Glide")
	# Jump then fall: landing squashes the body.
	var s3 := SimState.new("playing", 0, 545.0)
	s3.step({"jump_pressed": true, "jump_held": true, "camera_yaw": 0.0}, 1.0 / 60.0)
	pil.update_pilgrim(s3, 1.0 / 60.0, 3.0, cam)
	var landed_pose: Dictionary = {}
	for i in 240:
		var was_grounded: bool = s3.grounded
		s3.step({"jump_held": false, "camera_yaw": 0.0}, 1.0 / 60.0)
		pil.update_pilgrim(s3, 1.0 / 60.0, 3.0 + float(i) / 60.0, cam)
		if s3.grounded and not was_grounded:
			landed_pose = pil.pose()
			break
	check(not landed_pose.is_empty(), "pilgrim lands after the jump")
	if not landed_pose.is_empty():
		check(float(landed_pose["squash"]) > 0.1, "landing squashes the body (%.2f)" % float(landed_pose["squash"]))
		check(float(landed_pose["body_scale_y"]) < 0.98, "body compresses on landing (%.2f)" % float(landed_pose["body_scale_y"]))
	for i in 40:
		pil.update_pilgrim(s3, 0.05, 8.0, cam)
	check(float(pil.pose()["squash"]) < 0.02, "landing squash relaxes again")
	# Dash: arms sweep back and the pose lingers briefly after the dash ends.
	var s4 := SimState.new("playing", 0, 545.0)
	s4.step({"dash_pressed": true, "forward": true, "camera_yaw": 0.0}, 1.0 / 60.0)
	for i in 8:
		pil.update_pilgrim(s4, 0.05, 4.0 + float(i) * 0.05, cam)
	var dp: Dictionary = pil.pose()
	check(float(dp["arm_l_x"]) > 0.55, "arms sweep back in Wind Step (%.2f rad)" % float(dp["arm_l_x"]))
	check(float(dp["dash_pose"]) > 0.0, "dash pose recovery is active")
	# Paused frames (dt = 0) hold the current pose instead of relaxing it.
	var paused_pose: Dictionary = pil.pose()
	for i in 10:
		pil.update_pilgrim(s4, 0.0, 5.0, cam)
	check_near(float(pil.pose()["dash_pose"]), float(paused_pose["dash_pose"]), 0.001, "dash pose holds while paused")
	check_near(float(pil.pose()["arm_l_x"]), float(paused_pose["arm_l_x"]), 0.001, "arm sweep holds while paused")
	get_root().remove_child(pil)
	pil.free()


func test_new_places() -> void:
	check(WorldData.OPEN_POCKETS.size() == 4, "four open pockets defined")
	check(WorldData.PLACES.size() == 4, "four named places defined")
	check(not WorldData.get_place("wutong-grove").is_empty() and not WorldData.get_place("starfall-terrace").is_empty() and not WorldData.get_place("lantern-field").is_empty() and not WorldData.get_place("jade-mirror-garden").is_empty(), "places are looked up by id")
	var grove: Vector3 = WorldData.fenghuang_grove_center()
	var grove_place: Dictionary = WorldData.get_place("wutong-grove")
	check_near(float(grove_place["x"]), grove.x, 0.5, "grove place sits at the grove")
	check_near(float(grove_place["z"]), grove.z, 0.5, "grove place z")
	# Starfall Terrace: east pocket in Mortal Valley, flat floor.
	var st: Dictionary = WorldData.get_place("starfall-terrace")
	var stz: float = float(st["z"])
	check(stz > 280.0 and stz < 560.0, "starfall terrace lies in Mortal Valley")
	check(WorldData.corridor_limit(stz, 1.0) >= 70.0, "starfall terrace opens the east side")
	check_near(WorldData.corridor_limit(stz, -1.0), 44.0, 0.001, "west side stays the normal corridor at the terrace")
	var floor_a: float = WorldData.ground_height_at(float(st["x"]) - 8.0, stz - 6.0)
	var floor_b: float = WorldData.ground_height_at(float(st["x"]) + 8.0, stz + 6.0)
	var base: float = WorldData.base_elevation_at_z(stz)
	check(absf(floor_a - floor_b) < 2.5, "terrace floor is gentle across the ruin (%.2f m)" % absf(floor_a - floor_b))
	check(floor_a - base < 9.0, "terrace floor stays near road level (%.1f m up)" % (floor_a - base))
	# Lantern Field: west pocket in Xuan Abyss, bridged over the chasm.
	var lf: Dictionary = WorldData.get_place("lantern-field")
	var lfz: float = float(lf["z"])
	check(lfz < -4.0 and lfz > -276.0, "lantern field lies in Xuan Abyss")
	check(WorldData.corridor_limit(lfz, -1.0) >= 62.0, "lantern field opens the west side")
	check_near(WorldData.corridor_limit(lfz, 1.0), 44.0, 0.001, "east side stays the normal corridor at the field")
	var lf_ground: float = WorldData.ground_height_at(float(lf["x"]), lfz)
	var lf_base: float = WorldData.base_elevation_at_z(lfz)
	check(absf(lf_ground - lf_base) < 6.0, "lantern field floor bridges the chasm (%.1f m from road level)" % absf(lf_ground - lf_base))
	var chasm: float = WorldData.ground_height_at(WorldData.path_center_x(-120.0) - 40.0, -120.0)
	check(WorldData.base_elevation_at_z(-120.0) - chasm > 15.0, "Xuan chasm is still open away from the field")
	# Jade Mirror Garden: west pocket in Spiritual Mountain, level lotus court.
	var jg: Dictionary = WorldData.get_place("jade-mirror-garden")
	var gz: float = float(jg["z"])
	var gx: float = float(jg["x"])
	check(gz > 0.0 and gz < 280.0, "jade mirror garden lies in Spiritual Mountain")
	check(WorldData.corridor_limit(gz, -1.0) >= 70.0, "jade mirror garden opens the west side")
	check_near(WorldData.corridor_limit(gz, 1.0), 44.0, 0.001, "east side stays the normal corridor at the garden")
	check(WorldData.corridor_limit(430.0, -1.0) >= 60.0, "Wutong Grove pocket still opens the west side")
	var gy: float = float(WorldData.GARDEN["y"])
	var g_base: float = WorldData.base_elevation_at_z(gz)
	var garden_flat := true
	for off in [Vector2(0, 0), Vector2(10, 0), Vector2(-10, 0), Vector2(0, 10), Vector2(0, -10), Vector2(7, 7), Vector2(-7, -7)]:
		if absf(WorldData.ground_height_at(gx + off.x, gz + off.y) - gy) > 0.05:
			garden_flat = false
	check(garden_flat, "garden pad is level across the whole court")
	check(gy - g_base < 9.0 and gy - g_base > 0.0, "garden pad sits gently above the road (%.1f m)" % (gy - g_base))
	# Places are clear of the stage pads.
	for place in WorldData.PLACES:
		for pad in WorldData.STAGE_PADS:
			check(Vector2(float(place["x"]) - float(pad["x"]), float(place["z"]) - float(pad["z"])).length() > 25.0, "place %s clear of stage pad z=%.1f" % [place["id"], float(pad["z"])])
	# Walking into each new place fires its discovery and toast.
	var s := SimState.new("playing", 0, stz)
	s.x = float(st["x"]) - 6.0
	s.y = WorldData.ground_height_at(s.x, s.z)
	var evs: Array = s.step({}, 0.05)
	var got := false
	for ev in evs:
		if ev["type"] == "place" and ev["place_id"] == "starfall-terrace":
			got = true
	check(got, "reaching Starfall Terrace fires the place discovery")
	check(s.visited_places.has("starfall-terrace") and s.active_place_toast != null and String(s.active_place_toast["title"]) == "Starfall Terrace", "Starfall Terrace toast is shown")
	var s2 := SimState.new("playing", 2, lfz)
	s2.x = float(lf["x"]) + 4.0
	s2.y = WorldData.ground_height_at(s2.x, s2.z)
	var evs2: Array = s2.step({}, 0.05)
	var got2 := false
	for ev in evs2:
		if ev["type"] == "place" and ev["place_id"] == "lantern-field":
			got2 = true
	check(got2, "reaching Lantern Field fires the place discovery")
	check(s2.visited_places.has("lantern-field") and s2.active_place_toast != null and String(s2.active_place_toast["title"]) == "Lantern Field", "Lantern Field toast is shown")
	var s_g := SimState.new("playing", 1, gz)
	s_g.x = gx + 4.0
	s_g.z = gz
	s_g.y = WorldData.ground_height_at(s_g.x, s_g.z)
	var evs_g: Array = s_g.step({}, 0.05)
	var got_g := false
	for ev in evs_g:
		if ev["type"] == "place" and ev["place_id"] == "jade-mirror-garden":
			got_g = true
	check(got_g, "reaching Jade Mirror Garden fires the place discovery")
	check(s_g.visited_places.has("jade-mirror-garden") and s_g.active_place_toast != null and String(s_g.active_place_toast["title"]) == "Jade Mirror Garden", "Jade Mirror Garden toast is shown")
	var evs3: Array = s2.step({}, 0.05)
	var again := false
	for ev in evs3:
		if ev["type"] == "place":
			again = true
	check(not again, "a discovered place does not fire twice")
	# Pocket scenery is built into the world with animated lanterns.
	var wroot := Node3D.new()
	get_root().add_child(wroot)
	var wb := WorldBuild.build(wroot)
	check((wb.get("pocket_lanterns", []) as Array).size() >= 20, "lantern field builds drifting soul lanterns (%d)" % (wb.get("pocket_lanterns", []) as Array).size())
	check(wb.has("qilin_rest"), "Qilin's Rest stones are placed on the hillside")
	check(wroot.get_node_or_null("StarfallTerrace") != null and wroot.get_node_or_null("LanternField") != null, "both pocket destinations are built in the world")
	check(wroot.get_node_or_null("StarfallBridge") != null and wroot.get_node_or_null("StarfallBridge/StreamWater") != null, "Starfall stream bridge and water are built in the world")
	check(wroot.get_node_or_null("JadeMirrorGarden") != null and wroot.get_node_or_null("JadeMirrorGarden/LotusCourt") != null, "Jade Mirror Garden lotus court is built in the world")
	check(wroot.get_node_or_null("JadeMirrorGarden/PondWater") != null and wroot.get_node_or_null("JadeMirrorGarden/PondBed") != null, "garden pond water and bed are built")
	var glife: Array = wb.get("garden_life", [])
	var koi_n := 0
	var smoke_n := 0
	for gl in glife:
		if String(gl["kind"]) == "koi":
			koi_n += 1
		elif String(gl["kind"]) == "smoke":
			smoke_n += 1
	check(koi_n == 4, "four koi animate in the lotus pond (%d)" % koi_n)
	check(smoke_n == 7, "incense smoke puffs rise from the burner (%d)" % smoke_n)
	check((wb.get("colliders", []) as Array).size() > 185, "world build includes garden, bridge and boundary colliders (%d)" % (wb.get("colliders", []) as Array).size())


func test_interiors() -> void:
	check(WorldData.INTERIOR_SITES.size() == 3, "three covered interiors defined")
	var ids: Array = WorldData.interior_ids()
	check(ids.has("starfall-tower") and ids.has("lantern-shrine") and ids.has("wutong-grotto"), "interiors cover tower, shrine and grotto")
	for site in WorldData.INTERIOR_SITES:
		var sid: String = String(site["id"])
		var sx: float = float(site["x"])
		var sz: float = float(site["z"])
		var sy: float = float(site["y"])
		var cx: float = WorldData.path_center_x(sz)
		var side: float = -1.0 if sx < cx else 1.0
		check(absf(sx - cx) <= WorldData.corridor_limit(sz, side), "interior %s centre is reachable on foot" % sid)
		check(absf(WorldData.ground_height_at(sx, sz) - sy) < 0.01, "interior %s floor pad is level at its centre" % sid)
		for off in [Vector2(2.0, 0.0), Vector2(-2.0, 0.0), Vector2(0.0, 2.0), Vector2(0.0, -2.0)]:
			check(absf(WorldData.ground_height_at(sx + off.x, sz + off.y) - sy) < 0.05, "interior %s floor is flat 2 m out" % sid)
		var yaw: float = float(site["yaw"])
		var door := Vector2(sx + sin(yaw) * float(site["door_offset"]), sz + cos(yaw) * float(site["door_offset"]))
		var dside: float = -1.0 if door.x < WorldData.path_center_x(door.y) else 1.0
		check(absf(door.x - WorldData.path_center_x(door.y)) <= WorldData.corridor_limit(door.y, dside), "interior %s doorway is inside the corridor" % sid)
		# Walk in from outside the door: the sim ends up inside on the level floor.
		var realm_idx: int = WorldData.get_realm_index_at_z(door.y)
		var sim := SimState.new("playing", realm_idx, door.y)
		sim.x = door.x
		sim.z = door.y
		sim.y = WorldData.ground_height_at(sim.x, sim.z)
		for i in 16:
			sim.step({"forward": true, "camera_yaw": yaw}, 1.0 / 60.0)
		check(Vector2(sim.x - sx, sim.z - sz).length() < 2.2, "pilgrim walks through the %s door into the room" % sid)
		check(sim.grounded and absf(sim.y - sy) < 0.35, "pilgrim stands on the %s interior floor" % sid)
	# Built rooms: mesh, glow, interior light and a door offset from the centre.
	var wroot := Node3D.new()
	get_root().add_child(wroot)
	var wb := WorldBuild.build(wroot)
	var built: Array = wb.get("interiors", [])
	check(built.size() == 3, "world builds three interior rooms")
	for b in built:
		var node: Node3D = b["node"]
		var kind: String = String(b["kind"])
		var prefix: String = String({"tower": "Tower", "shrine": "Shrine", "grotto": "Grotto"}.get(kind, ""))
		var stone_mi: MeshInstance3D = node.get_node_or_null(prefix + "Stone") as MeshInstance3D
		var glow_mi: MeshInstance3D = node.get_node_or_null(prefix + "Glow") as MeshInstance3D
		check(stone_mi != null and stone_mi.mesh != null, "interior %s has a room mesh" % b["id"])
		check(glow_mi != null and glow_mi.mesh != null, "interior %s has interior glow" % b["id"])
		var lights := 0
		var lit := false
		for ch in node.get_children():
			if ch is OmniLight3D:
				lights += 1
				var l := ch as OmniLight3D
				if l.light_energy >= 1.0 and l.omni_range >= 6.0 and l.light_color != Color(0, 0, 0):
					lit = true
		check(lights >= 1, "interior %s has an interior light" % b["id"])
		check(lit, "interior %s light is bright enough to read inside" % b["id"])
		check(float(b["door"].distance_to(b["center"])) > 2.0, "interior %s has a door offset from its centre" % b["id"])
	get_root().remove_child(wroot)
	wroot.free()


func test_models() -> void:
	var required := ["ancient-chinese-house", "big-wild-goose-pagoda", "cherry-blossom-tree", "chinese-buddhist-temple",
		"chinese-dragon", "chinese-garden-pavilion", "chinese-pagoda", "chinese-paifang-archway", "chinese-palace-hall",
		"chinese-temple-pavilion", "forbidden-city-gate", "great-wall-section", "iron-lantern", "koi-fish", "peacock",
		"pine-tree", "red-crowned-crane", "temple-of-heaven", "terracotta-warrior-statue", "wish-sky-lantern",
		"bamboo-grove-cluster", "stone-lantern", "tea-house", "hanging-lantern-cluster", "bridge",
		"stone-pagoda-lantern", "chinese-courtyard-house", "lotus-pond-pavilion", "palace-wall-moon-gate",
		"palace-wall-straight", "standing-garden-lantern", "stone-incense-burner", "rockery-outcrop",
		"scholars-stone", "garden-stone-bench", "plum-tree-in-blossom", "bamboo-clump",
		"bonsai-tree-pot", "koi-fish-pond-small"]
	for name in required:
		var path := "res://assets/models/%s.glb" % name
		check(ResourceLoader.exists(path), "model exists: " + name)
		var scene: PackedScene = load(path)
		if scene != null:
			var inst: Node3D = scene.instantiate()
			var aabb := MeshLib.model_aabb(inst)
			check(aabb.size.x > 0.1 and aabb.size.y > 0.1 and aabb.size.z > 0.1, "model has geometry: " + name)
			inst.free()


func test_prop_sites() -> void:
	check(WorldData.PROP_SITES.size() >= 30, "new prop sites defined (%d)" % WorldData.PROP_SITES.size())
	var seen_id: Dictionary = {}
	var positions: Array = []
	for site in WorldData.PROP_SITES:
		var sid: String = String(site["id"])
		var model: String = String(site["model"])
		check(not seen_id.has(sid), "prop site id unique: " + sid)
		seen_id[sid] = true
		check(MeshLib.get_scene(model) != null, "prop %s model loads (%s)" % [sid, model])
		var pos: Vector3 = WorldData.prop_site_pos(site)
		positions.append({"id": sid, "pos": pos, "site": site})
		check(is_finite(pos.x) and is_finite(pos.y) and is_finite(pos.z), "prop %s position finite" % sid)
		check(absf(float(site["dx"])) >= 7.0 or site.has("y_off"), "prop %s is off the road lane" % sid)
		check(float(site["height"]) > 1.0 and float(site["height"]) < 12.0, "prop %s height sensible" % sid)
		var overhead: bool = site.has("y_off")
		if not overhead:
			check(Vector2(pos.x - WorldData.path_center_x(pos.z), pos.z - WorldData.path_center_x(pos.z)).length() >= 7.0, "prop %s clear of path centre" % sid)
			for relic in WorldData.RELIC_SECRETS:
				var rd := Vector2(pos.x - float(relic["x"]), pos.z - float(relic["z"])).length()
				if rd < 5.4:
					check(false, "prop %s does not smother relic %s (%.1f m)" % [sid, relic["id"], rd])
			for site2 in WorldData.INTERIOR_SITES:
				var idist := Vector2(pos.x - float(site2["x"]), pos.z - float(site2["z"])).length()
				if idist < 4.2:
					check(false, "prop %s does not block interior %s (%.1f m)" % [sid, site2["id"], idist])
		for pad in WorldData.STAGE_PADS:
			var pd := Vector2(pos.x - float(pad["x"]), pos.z - float(pad["z"])).length()
			if pd < 11.0:
				check(false, "prop %s stays off stage pad (%.1f m)" % [sid, pd])
		# Collision footprint.
		var specs: Array = WorldData.prop_colliders(model, float(site["height"]), pos, float(site.get("rot", 0.0)))
		if model == "hanging-lantern-cluster":
			check(specs.is_empty(), "hanging prop %s has no ground collider" % sid)
		else:
			check(not specs.is_empty(), "prop %s has a collider" % sid)
			for sp in specs:
				var cp: Vector3 = sp["pos"]
				check(is_finite(cp.x) and is_finite(cp.y) and is_finite(cp.z), "prop %s collider finite" % sid)
	# No two ground props sit on top of each other.
	for i in positions.size():
		var si: Dictionary = positions[i]["site"]
		if si.has("y_off"):
			continue
		for j in range(i + 1, positions.size()):
			var sj: Dictionary = positions[j]["site"]
			if sj.has("y_off"):
				continue
			var p1: Vector3 = positions[i]["pos"]
			var p2: Vector3 = positions[j]["pos"]
			var dd := Vector2(p1.x - p2.x, p1.z - p2.z).length()
			if dd < 2.5:
				check(false, "props %s and %s do not overlap (%.1f m)" % [positions[i]["id"], positions[j]["id"], dd])
	check(WorldData.interior_colliders().size() >= 40, "interior colliders cover walls and furniture (%d)" % WorldData.interior_colliders().size())
	check(WorldData.pocket_colliders().size() >= 8, "pocket colliders cover pool rim and standing stones")
	check(WorldData.garden_colliders().size() >= 25, "garden colliders cover court, walls and props (%d)" % WorldData.garden_colliders().size())


func test_collisions() -> void:
	check(_collision_world != null, "collision world exists")
	check(_collision_world.shape_count() >= 60, "collision world has static shapes (%d)" % _collision_world.shape_count())
	var tower: Dictionary = WorldData.get_interior("starfall-tower")
	var tx: float = float(tower["x"])
	var tz: float = float(tower["z"])
	var tyaw: float = float(tower["yaw"])
	# Walk in through the tower doorway (stops at the central pedestal).
	var s := SimState.new("playing", 0, tz)
	s.collider = _collision_world
	s.x = tx + sin(tyaw) * 6.0
	s.z = tz + cos(tyaw) * 6.0
	s.y = WorldData.ground_height_at(s.x, s.z)
	for i in 150:
		s.step({"forward": true, "camera_yaw": tyaw}, 1.0 / 60.0)
	var din := Vector2(s.x - tx, s.z - tz).length()
	check(din < 2.2 and din > 0.8, "pilgrim enters the tower door and is stopped by the pedestal (%.2f m)" % din)
	# Walk at the tower side wall (40 degrees off the doorway, on the flat terrace): blocked.
	var theta := 0.9
	var start_x := tx + sin(theta + tyaw) * 5.2
	var start_z := tz + cos(theta + tyaw) * 5.2
	var sw := SimState.new("playing", 0, tz)
	sw.collider = _collision_world
	sw.x = start_x
	sw.z = start_z
	sw.y = WorldData.ground_height_at(sw.x, sw.z)
	for i in 150:
		sw.step({"forward": true, "camera_yaw": theta + tyaw}, 1.0 / 60.0)
	var dwall := Vector2(sw.x - tx, sw.z - tz).length()
	check(dwall > 2.5 and dwall < 4.2, "tower wall stops the pilgrim (%.2f m from centre)" % dwall)
	# Control: without the collider the same walk goes through the wall.
	var snc := SimState.new("playing", 0, tz)
	snc.x = start_x
	snc.z = start_z
	snc.y = WorldData.ground_height_at(snc.x, snc.z)
	for i in 35:
		snc.step({"forward": true, "camera_yaw": theta + tyaw}, 1.0 / 60.0)
	check(Vector2(snc.x - tx, snc.z - tz).length() < 2.0, "without colliders the pilgrim passes the wall (control)")
	# Registry Shrine: open front is enterable, side wall blocks, wall slides.
	var shrine: Dictionary = WorldData.get_interior("lantern-shrine")
	var sx: float = float(shrine["x"])
	var sz: float = float(shrine["z"])
	var sr := SimState.new("playing", 2, sz)
	sr.collider = _collision_world
	sr.x = sx
	sr.z = sz + 6.5
	sr.y = WorldData.ground_height_at(sr.x, sr.z)
	for i in 110:
		sr.step({"forward": true, "camera_yaw": 0.0}, 1.0 / 60.0)
	var lz := sr.z - sz
	var lx := sr.x - sx
	check(lz < 1.9 and lz > 0.0, "pilgrim walks in through the open shrine front (local z %.2f)" % lz)
	for i in 100:
		sr.step({"forward": true, "camera_yaw": -PI * 0.5}, 1.0 / 60.0)
	lx = sr.x - sx
	check(lx > 2.0 and lx < 2.95, "shrine side wall stops the pilgrim (local x %.2f)" % lx)
	var z_before := sr.z
	for i in 60:
		sr.step({"forward": true, "camera_yaw": -PI * 0.25}, 1.0 / 60.0)
	check(sr.x - sx <= 2.95 and absf(sr.z - z_before) > 0.5, "pilgrim slides along the wall instead of sticking")
	# Grove Grotto: doorway enterable.
	var grotto: Dictionary = WorldData.get_interior("wutong-grotto")
	var sg := SimState.new("playing", 0, float(grotto["z"]))
	sg.collider = _collision_world
	sg.x = float(grotto["x"])
	sg.z = float(grotto["z"]) + 6.5
	sg.y = WorldData.ground_height_at(sg.x, sg.z)
	for i in 110:
		sg.step({"forward": true, "camera_yaw": 0.0}, 1.0 / 60.0)
	var g_in := float(grotto["z"]) - sg.z
	check(g_in > 1.0 and g_in < 4.0, "pilgrim walks into the grotto through its door (%.2f m inside)" % g_in)
	# New prop is solid (stone lantern on the mortal road).
	var lantern: Dictionary = {}
	for site in WorldData.PROP_SITES:
		if String(site["id"]) == "mortal-stone-1":
			lantern = site
	var lp: Vector3 = WorldData.prop_site_pos(lantern)
	var sl := SimState.new("playing", 0, lp.z + 4.0)
	sl.collider = _collision_world
	sl.x = lp.x
	sl.z = lp.z + 4.0
	sl.y = WorldData.ground_height_at(sl.x, sl.z)
	for i in 100:
		sl.step({"forward": true, "camera_yaw": 0.0}, 1.0 / 60.0)
	var ldist := Vector2(sl.x - lp.x, sl.z - lp.z).length()
	check(ldist > 0.6 and ldist < 1.9, "new stone lantern is solid (stopped %.2f m away)" % ldist)
	# Camera collision: a wall behind the pilgrim pulls the camera in.
	var target := Vector3(sx, float(shrine["y"]) + 1.7, sz)
	var desired := target + Vector3(9.0, 0.0, 0.0)
	var fixed: Vector3 = _collision_world.camera_fix(target, desired, 0.38)
	var fixed_dx := fixed.x - target.x
	check(fixed_dx > 1.5 and fixed_dx < 3.1, "camera pulls in front of the shrine wall (%.2f m)" % fixed_dx)
	var open_target := Vector3(WorldData.path_center_x(500.0), WorldData.ground_height_at(WorldData.path_center_x(500.0), 500.0) + 2.3, 500.0)
	var open_desired := open_target + Vector3(0.0, 3.0, 9.0)
	check(_collision_world.camera_fix(open_target, open_desired, 0.38).distance_to(open_desired) < 0.05, "camera stays free in the open")
	# ---- Real ground collision (terrain mesh + bridge deck) ----------------
	for gp in [[500.0, 0.0], [400.0, 18.0], [150.0, -12.0], [-120.0, 6.0], [-700.0, 0.0]]:
		var gz: float = float(gp[0])
		var gx: float = WorldData.path_center_x(gz) + float(gp[1])
		var hy: float = WorldData.ground_height_at(gx, gz)
		var py: float = _collision_world.ground_height(gx, gz, hy + 6.0)
		check(is_finite(py) and absf(py - hy) < 0.55, "terrain physics matches height field at z=%.0f dx=%.0f (%.2f vs %.2f)" % [gz, float(gp[1]), py, hy])
	var bridge: Dictionary = WorldData.BRIDGE
	var bx: float = float(bridge["x"])
	var bz: float = float(bridge["z"])
	var deck_y: float = float(bridge["deck_y"])
	var deck_ray: float = _collision_world.ground_height(bx, bz, deck_y + 2.0)
	check(is_finite(deck_ray) and absf(deck_ray - deck_y) < 0.12, "bridge deck is a real ground collider (%.2f vs %.2f)" % [deck_ray, deck_y])
	check(deck_y - WorldData.ground_height_at(bx, bz) > 2.5, "stream bed lies clearly below the bridge deck (%.2f m)" % (deck_y - WorldData.ground_height_at(bx, bz)))
	# Walking across the bridge from the west bank to the east bank.
	var sb := SimState.new("playing", 0, bz)
	sb.collider = _collision_world
	sb.z = bz
	sb.x = bx - 12.0
	sb.y = WorldData.ground_height_at(sb.x, sb.z)
	var mid_low := 99.0
	var mid_y := 0.0
	var saw_bridge := false
	for i in 200:
		sb.step({"forward": true, "camera_yaw": -PI * 0.5}, 1.0 / 60.0)
		if absf(sb.x - bx) < 1.5:
			saw_bridge = true
			mid_y = maxf(mid_y, sb.y)
		if sb.x > bx - 4.6 and sb.x < bx + 4.6:
			mid_low = minf(mid_low, sb.y)
	check(sb.x > bx + 10.5, "pilgrim crosses the bridge end to end (x %.1f from %.1f, bridge %.1f)" % [sb.x, bx - 12.0, bx])
	check(saw_bridge and absf(mid_y - deck_y) < 0.35, "pilgrim stands on the deck mid-bridge (y %.2f, deck %.2f)" % [mid_y, deck_y])
	check(mid_low > deck_y - 0.4, "pilgrim never falls through the deck (lowest y on span %.2f)" % mid_low)
	check(is_finite(sb.y) and absf(sb.z - bz) < 0.6 and sb.grounded, "pilgrim reaches firm ground on the east bank")
	var east_ground: float = WorldData.ground_height_at(sb.x, sb.z)
	check(absf(sb.y - east_ground) < 0.45, "east exit lands on terrain (y %.2f, ground %.2f)" % [sb.y, east_ground])
	# Railing stops a sideways walk off the deck.
	var sr2 := SimState.new("playing", 0, bz)
	sr2.collider = _collision_world
	sr2.x = bx
	sr2.z = bz
	sr2.y = deck_y
	for i in 90:
		sr2.step({"forward": true, "camera_yaw": PI}, 1.0 / 60.0)
	check(sr2.z - bz < 0.62 and absf(sr2.y - deck_y) < 0.3 and sr2.grounded, "bridge railing keeps the pilgrim on the deck (offset %.2f m)" % (sr2.z - bz))
	# World edge: the physics boundary stops the capsule even without the soft clamp.
	var edge_z := 500.0
	var edge_cx: float = WorldData.path_center_x(edge_z)
	var edge_y: float = WorldData.ground_height_at(edge_cx + 40.0, edge_z)
	var from_e := Vector3(edge_cx + 40.0, edge_y, edge_z)
	var to_e := Vector3(edge_cx + 50.0, edge_y, edge_z)
	var res_e: Vector3 = _collision_world.resolve_move(from_e, to_e, 0.42, 1.68)
	check(res_e.x < edge_cx + 44.1, "world-edge physics fence blocks leaving the corridor (x offset %.2f)" % (res_e.x - edge_cx))
	check(_collision_world.is_blocked(Vector3(edge_cx + 46.0, edge_y, edge_z), 0.42, 1.68), "beyond the corridor edge is solid in Godot")
	# Below-ground start is lifted back to the floor on the next step (no falling through).
	var su := SimState.new("playing", 0, 500.0)
	su.collider = _collision_world
	su.x = WorldData.path_center_x(500.0)
	su.z = 500.0
	var g500: float = WorldData.ground_height_at(su.x, su.z)
	su.y = g500 - 2.0
	su.step({}, 1.0 / 60.0)
	check(su.y >= g500 - 0.3 and su.y <= g500 + 0.4, "pilgrim below the surface is snapped back onto the terrain (y %.2f, ground %.2f)" % [su.y, g500])
	# ---- Jade Mirror Garden: ground, passable moon gate, wall and pond rim -------
	var gd: Dictionary = WorldData.GARDEN
	var ggx: float = float(gd["x"])
	var ggy: float = float(gd["y"])
	var ggz: float = float(gd["z"])
	var g_ray: float = _collision_world.ground_height(ggx + 3.5, ggz - 2.0, ggy + 5.0)
	check(is_finite(g_ray) and absf(g_ray - ggy) < 0.55, "garden ground ray matches the level pad (%.2f vs %.2f)" % [g_ray, ggy])
	var gate_x: float = float(gd["gate_x"])
	var gate_z: float = float(gd["gate_z"])
	# Walk in from the road side through the moon-gate opening.
	var sg2 := SimState.new("playing", 1, ggz)
	sg2.collider = _collision_world
	sg2.x = ggx + gate_x + 3.5
	sg2.z = ggz + gate_z
	sg2.y = WorldData.ground_height_at(sg2.x, sg2.z)
	for i in 120:
		sg2.step({"forward": true, "camera_yaw": PI * 0.5}, 1.0 / 60.0)
	var gate_dx: float = sg2.x - ggx - gate_x
	check(gate_dx < -1.2 and gate_dx > -6.0, "pilgrim walks through the open moon gate into the garden (gate local x %.2f)" % gate_dx)
	check(sg2.grounded and absf(sg2.y - ggy) < 0.4, "pilgrim stands on the garden pad past the gate (y %.2f)" % sg2.y)
	# The straight wall bay beside the gate stops the pilgrim.
	var sw2 := SimState.new("playing", 1, ggz)
	sw2.collider = _collision_world
	sw2.x = ggx + gate_x + 3.5
	sw2.z = ggz + gate_z + 4.1
	sw2.y = WorldData.ground_height_at(sw2.x, sw2.z)
	for i in 110:
		sw2.step({"forward": true, "camera_yaw": PI * 0.5}, 1.0 / 60.0)
	var wall_dx: float = sw2.x - ggx - gate_x
	check(wall_dx > 0.5, "garden wall bay stops the pilgrim (%.2f m outside the wall line)" % wall_dx)
	# Pond rim stops a walk north from the paving into the lotus water.
	var sp2 := SimState.new("playing", 1, ggz)
	sp2.collider = _collision_world
	sp2.x = ggx + 4.6
	sp2.z = ggz + 5.8
	sp2.y = WorldData.ground_height_at(sp2.x, sp2.z)
	for i in 90:
		sp2.step({"forward": true, "camera_yaw": 0.0}, 1.0 / 60.0)
	var pond_dz: float = sp2.z - ggz
	check(pond_dz > 2.15 and pond_dz < 3.3, "lotus pond rim stops the pilgrim at the water (local z %.2f)" % pond_dz)
	check(sp2.grounded and absf(sp2.y - ggy) < 0.35, "pilgrim stays on the level paving at the pond rim (y %.2f)" % sp2.y)
