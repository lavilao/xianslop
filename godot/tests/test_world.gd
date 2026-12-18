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
	test_open_pocket()
	test_warp_keeps_progress()
	test_dialogue()
	test_realm_life()
	test_audio()
	test_persistence()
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
	check(Dialogue.SPOTS.size() == 3, "three dialogue figures are defined")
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
	check(pads[0] != pads[1] and pads[1] != pads[2] and pads[0] != pads[2], "dialogue figures stand at different places")
	check(not Dialogue.get_spot("shendao-preacher").is_empty() and Dialogue.get_spot("nobody").is_empty(), "dialogue lookup works")
	var rl := RealmLife.new()
	get_root().add_child(rl)
	rl.setup()
	var spots: Array = rl.dialogue_spots()
	check(spots.size() == 3, "three dialogue spots placed in the world")
	var realms: Array = []
	for sp in spots:
		realms.append(WorldData.get_realm_index_at_z(float(sp["z"])))
		var near: Dictionary = rl.dialogue_spot_near(Vector3(float(sp["x"]) + 2.0, float(sp["y"]), float(sp["z"])), 4.8)
		check(not near.is_empty() and near["id"] == sp["id"], "dialogue spot %s is found when the pilgrim is close" % sp["id"])
		check(rl.dialogue_spot_near(Vector3(float(sp["x"]) + 20.0, float(sp["y"]), float(sp["z"])), 4.8).is_empty(), "dialogue spot %s is not found from afar" % sp["id"])
	check(realms[0] != realms[1] and realms[1] != realms[2], "dialogue figures live in different realms")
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
	# Event one-shots.
	check(AudioDirector.SFX_NAMES.size() == 14, "fourteen event sounds defined")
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
	get_root().remove_child(ad)
	ad.free()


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
