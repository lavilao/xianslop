extends Node3D
## Soulstream: Five Realms — main orchestrator (Godot 4 rewrite).
## Builds the world, drives the simulation, camera, atmosphere and HUD.

var sim: SimState
var elapsed := 0.0
var env: Environment
var sky_mat: ShaderMaterial
var sun: DirectionalLight3D
var world: Dictionary = {}
var mist_mat: ShaderMaterial
var sky_life: SkyLife
var soul_stream: SoulStream
var pilgrim: Pilgrim
var camera: Camera3D
var hud: GameHud
var realm_life: RealmLife
var audio: AudioDirector
var collision: CollisionWorld
var _next_step_stride := 2.4
var _step_parity := 0

var cam_yaw := 0.0
var cam_pitch := 0.24
var cam_dist := 9.5
var _cam_pos := Vector3.ZERO
var _cam_ready := false
var _title_time := 0.0
var _journal_open := false
var _jump_queued := false
var _dash_queued := false
var _pulse_queued := false
var _params: Dictionary = {}
var _debug_poll := 0.0
var _spawn_snap_frames := 2
var _sun_dir := Vector3(-0.24, 0.2, -0.92).normalized()
var _free_cam := false
var _free_cam_pos := Vector3.ZERO
var _free_cam_target := Vector3.ZERO
var _saved: Dictionary = {}
var _nosave := false
var _prev_fh_phase := ""
var _prev_skirmish_phase := ""
var _prev_dragon_visible := false
var _prev_qilin := "calm"
var _dialogue_active := false
var _dialogue_spot_id := ""
var _dialogue_line := 0
var _dialogue_hold: Dictionary = {}
var _dialogue_seen: Array = []


func _ready() -> void:
	_params = _read_params()
	_setup_environment()

	var world_root := Node3D.new()
	world_root.name = "World"
	add_child(world_root)
	world = WorldBuild.build(world_root)
	mist_mat = world["mist_material"]

	collision = CollisionWorld.new()
	add_child(collision)
	collision.setup(world.get("colliders", []))

	sky_life = SkyLife.new()
	add_child(sky_life)
	sky_life.setup()

	soul_stream = SoulStream.new()
	add_child(soul_stream)
	soul_stream.setup()

	realm_life = RealmLife.new()
	add_child(realm_life)
	realm_life.setup()

	audio = AudioDirector.new()
	add_child(audio)
	audio.setup()

	pilgrim = Pilgrim.new()
	add_child(pilgrim)
	pilgrim.setup()

	camera = Camera3D.new()
	camera.name = "Camera"
	camera.fov = 58.0
	camera.near = 0.3
	camera.far = 2600.0
	add_child(camera)
	camera.current = true

	hud = GameHud.new()
	add_child(hud)
	hud.start_requested.connect(_start_game)
	hud.resume_requested.connect(_resume_game)
	hud.title_requested.connect(_return_to_title)
	hud.restart_requested.connect(_restart_game)
	hud.music_slider_changed.connect(_on_music_slider)
	hud.sfx_slider_changed.connect(_on_sfx_slider)
	if String(_params.get("mute", "0")) == "1":
		audio.set_muted(true)
		hud.set_muted(true)

	var autostart := String(_params.get("autostart", "0")) == "1"
	var realm_param := int(String(_params.get("realm", "0")))
	var z_param: Variant = null
	if _params.has("z"):
		z_param = float(String(_params.get("z")))
	sim = SimState.new("playing" if autostart else "title", clampi(realm_param, 0, 4), z_param)
	sim.collider = collision
	_nosave = String(_params.get("nosave", "0")) == "1" or autostart
	if not _nosave:
		_saved = SaveGame.load_from(SaveGame.DEFAULT_PATH)
		hud.set_has_save(not _saved.is_empty())
		_apply_saved_audio()
		if String(_params.get("mute", "0")) == "1":
			audio.set_muted(true)
			hud.set_muted(true)
	if _params.has("yaw"):
		cam_yaw = float(String(_params.get("yaw")))
	if _params.has("pitch"):
		cam_pitch = float(String(_params.get("pitch")))
	if _params.has("dist"):
		cam_dist = float(String(_params.get("dist")))
	if _params.has("t"):
		elapsed = float(String(_params.get("t")))
	if _params.has("x"):
		var px: float = float(String(_params.get("x")))
		var pcx: float = WorldData.path_center_x(sim.z)
		var plim: float = WorldData.corridor_limit(sim.z, -1.0 if px < pcx else 1.0)
		sim.x = clampf(px, pcx - plim, pcx + plim)
		sim.y = WorldData.ground_height_at(sim.x, sim.z)
	# The physics server registers the new shapes on its next step; _process snaps
	# the pilgrim onto the real ground (bridge deck included) two frames later.
	_spawn_snap_frames = 2
	if _params.has("camx") and _params.has("camy") and _params.has("camz") and _params.has("tx") and _params.has("ty") and _params.has("tz"):
		_free_cam = true
		_free_cam_pos = Vector3(float(String(_params["camx"])), float(String(_params["camy"])), float(String(_params["camz"])))
		_free_cam_target = Vector3(float(String(_params["tx"])), float(String(_params["ty"])), float(String(_params["tz"])))
	if autostart:
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED

	_apply_atmosphere(sim.z)
	_update_camera(0.016)
	print("SOULSTREAM_READY phase=%s realm=%d z=%.1f x=%.1f y=%.1f palace=(%.1f, %.1f, %.1f)" % [
		sim.phase, WorldData.get_realm_index_at_z(sim.z), sim.z, sim.x, sim.y,
		WorldData.CLOUD_PALACE["x"], WorldData.CLOUD_PALACE["summit_y"], WorldData.CLOUD_PALACE["z"]])


func _notification(what: int) -> void:
	# Stop every voice while the scene is still whole, so no audio playback
	# outlives the tree when the game quits.
	if what == NOTIFICATION_WM_CLOSE_REQUEST or what == NOTIFICATION_PREDELETE:
		if audio != null and is_instance_valid(audio):
			audio.shutdown()


func _read_params() -> Dictionary:
	var params: Dictionary = {}
	if OS.has_feature("web"):
		var js: Variant = JavaScriptBridge.eval("window.location.search")
		if js is String and (js as String).begins_with("?"):
			for pair in (js as String).substr(1).split("&"):
				var kv := pair.split("=")
				if kv.size() == 2 and kv[0] != "":
					params[kv[0].uri_decode()] = kv[1].uri_decode()
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--"):
			var kv2 := arg.substr(2).split("=")
			params[kv2[0]] = kv2[1] if kv2.size() > 1 else "1"
	return params


func _setup_environment() -> void:
	env = Environment.new()
	env.background_mode = Environment.BG_SKY
	var sky := Sky.new()
	sky_mat = ShaderMaterial.new()
	sky_mat.shader = load("res://shaders/sky.gdshader")
	sky.sky_material = sky_mat
	sky.radiance_size = Sky.RADIANCE_SIZE_128
	sky.process_mode = Sky.PROCESS_MODE_INCREMENTAL
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.reflected_light_source = Environment.REFLECTION_SOURCE_DISABLED
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.tonemap_exposure = 1.25
	env.tonemap_white = 1.7
	env.fog_enabled = true
	env.fog_sky_affect = 0.05
	env.fog_sun_scatter = 0.22
	env.glow_enabled = true
	env.glow_intensity = 0.5
	env.glow_strength = 1.0
	env.glow_bloom = 0.1
	env.glow_hdr_threshold = 1.0
	env.glow_blend_mode = Environment.GLOW_BLEND_MODE_SCREEN
	env.adjustment_enabled = true
	env.adjustment_brightness = 1.0
	env.adjustment_contrast = 1.08
	env.adjustment_saturation = 1.16

	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)

	sun = DirectionalLight3D.new()
	sun.name = "Sun"
	sun.shadow_enabled = true
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
	sun.directional_shadow_max_distance = 130.0
	sun.directional_shadow_fade_start = 0.75
	sun.shadow_bias = 0.07
	sun.shadow_normal_bias = 1.4
	sun.light_angular_distance = 1.2
	sun.shadow_opacity = 0.8
	add_child(sun)


func _apply_atmosphere(z: float) -> void:
	var blend: Dictionary = WorldData.get_realm_blend_at_z(z)
	var a: Dictionary = blend["a"]
	var b: Dictionary = blend["b"]
	var t: float = blend["t"]
	var top: Color = (a["sky_top"] as Color).lerp(b["sky_top"], t)
	var horizon: Color = (a["sky_horizon"] as Color).lerp(b["sky_horizon"], t)
	var fog: Color = (a["fog_color"] as Color).lerp(b["fog_color"], t)
	var fog_d: float = lerpf(float(a["fog_density"]), float(b["fog_density"]), t)
	var sun_col: Color = (a["sun_color"] as Color).lerp(b["sun_color"], t)
	var sun_int: float = lerpf(float(a["sun_intensity"]), float(b["sun_intensity"]), t)
	var hemi_sky: Color = (a["hemi_sky"] as Color).lerp(b["hemi_sky"], t)
	var hemi_int: float = lerpf(float(a["hemi_intensity"]), float(b["hemi_intensity"]), t)
	var stars: float = lerpf(float(a["star_visibility"]), float(b["star_visibility"]), t)
	var space_mix: float = lerpf(float(a["space_mix"]), float(b["space_mix"]), t)
	var sun_elev: float = lerpf(float(a["sun_elevation"]), float(b["sun_elevation"]), t)
	var mist_cfg: float = lerpf(float(a["mist_opacity"]), float(b["mist_opacity"]), t)
	_sun_dir = Vector3(-0.24, sun_elev, -0.92).normalized()

	sky_mat.set_shader_parameter("top_color", top)
	sky_mat.set_shader_parameter("horizon_color", horizon)
	sky_mat.set_shader_parameter("sun_color", sun_col)
	sky_mat.set_shader_parameter("sun_dir", _sun_dir)
	sky_mat.set_shader_parameter("star_visibility", stars)
	sky_mat.set_shader_parameter("space_mix", space_mix)
	# Slow ambient weather: cloud cover and light breathe over a few minutes so
	# the long walk never looks perfectly frozen.
	var drift: float = sin(elapsed * 0.045 + 0.7)
	var cloud_cover: float = 0.93 + 0.07 * sin(elapsed * 0.03 + 1.1)
	sky_mat.set_shader_parameter("cloud_time", elapsed)
	sky_mat.set_shader_parameter("cloud_cover", cloud_cover)

	env.fog_light_color = fog
	env.fog_density = fog_d * (1.0 + 0.06 * drift)
	env.ambient_light_color = hemi_sky
	env.ambient_light_energy = hemi_int * 0.42 * (1.0 + 0.04 * drift)

	sun.light_color = sun_col
	sun.light_energy = (sun_int * 0.5 + 0.28) * (1.0 + 0.05 * drift)
	sun.look_at_from_position(_sun_dir * 100.0, Vector3.ZERO, Vector3.UP)

	if mist_mat != null:
		var white := Color(1, 1, 1)
		var mist_lit: Color = horizon.lerp(sun_col, 0.55).lerp(white, 0.2)
		var mist_shadow: Color = top.lerp(fog, 0.55)
		var mist_opacity: float = mist_cfg * (1.0 - 0.15 * space_mix)
		mist_mat.set_shader_parameter("lit_color", mist_lit)
		mist_mat.set_shader_parameter("shadow_color", mist_shadow)
		mist_mat.set_shader_parameter("opacity", mist_opacity)
		mist_mat.set_shader_parameter("mist_time", elapsed)


func _snap_to_ground_physics() -> void:
	if collision == null or sim == null:
		return
	var gy: float = collision.ground_height(sim.x, sim.z, WorldData.ground_height_at(sim.x, sim.z) + 16.0)
	if is_finite(gy):
		sim.y = gy


func _process(delta: float) -> void:
	var dt: float = minf(delta, 0.08)
	elapsed += dt
	if _spawn_snap_frames > 0:
		_spawn_snap_frames -= 1
		if _spawn_snap_frames == 0:
			_snap_to_ground_physics()

	if sim.phase == "playing" and not _journal_open:
		_update_dialogue()
	if sim.phase == "playing" and not _journal_open and not _dialogue_active:
		var input := {
			"forward": Input.is_key_pressed(KEY_W) or Input.is_key_pressed(KEY_UP),
			"backward": Input.is_key_pressed(KEY_S) or Input.is_key_pressed(KEY_DOWN),
			"left": Input.is_key_pressed(KEY_A),
			"right": Input.is_key_pressed(KEY_D),
			"jump_held": Input.is_key_pressed(KEY_SPACE),
			"jump_pressed": _jump_queued,
			"dash_pressed": _dash_queued,
			"pulse_pressed": _pulse_queued,
			"camera_yaw": cam_yaw,
		}
		var events: Array = sim.step(input, dt)
		_handle_events(events)
		_track_footsteps()
	_jump_queued = false
	_dash_queued = false
	_pulse_queued = false

	_update_camera(dt)
	if _free_cam:
		camera.global_position = _free_cam_pos
		camera.look_at(_free_cam_target, Vector3.UP)
	_apply_atmosphere(sim.z)
	sky_life.update(elapsed, sim.z, Vector3(sim.x, sim.y, sim.z))
	soul_stream.update(dt, elapsed, Vector3(sim.x, sim.y, sim.z), _cam_pos, 0.85)
	# Pose freezes while paused (dt = 0) so the last stance stays on screen.
	pilgrim.update_pilgrim(sim, 0.0 if sim.phase == "paused" else dt, elapsed, _cam_pos)
	realm_life.update(elapsed, sim.z, Vector3(sim.x, sim.y, sim.z))
	audio.update(dt, WorldData.get_realm_blend_at_z(sim.z), sim.gliding and sim.phase == "playing" and not _journal_open, sim.phase == "title")
	_update_world_cues()
	_update_ambient(dt)
	hud.update_hud(sim, dt, sim.phase == "title", sim.phase == "paused", audio.music_gain, audio.sfx_gain)

	_debug_poll += dt
	if _debug_poll > 0.25:
		_debug_poll = 0.0
		_publish_debug()


func _update_camera(dt: float) -> void:
	if sim.phase == "title":
		_title_time += dt
		var cz := 553.0
		var cx: float = WorldData.path_center_x(cz) + 5.6 + sin(_title_time * 0.07) * 2.6
		var cy: float = WorldData.ground_height_at(cx, cz) + 6.6 + sin(_title_time * 0.11) * 0.7
		var cpos := Vector3(cx, cy, cz)
		_cam_pos = _cam_pos.lerp(cpos, clampf(dt * 2.5, 0.0, 1.0)) if _cam_ready else cpos
		_cam_ready = true
		camera.global_position = _cam_pos
		var look := Vector3(
			WorldData.path_center_x(470.0) + 12.0,
			WorldData.base_elevation_at_z(470.0) + 13.5,
			470.0)
		camera.look_at(look, Vector3.UP)
		camera.fov = lerpf(camera.fov, 58.0, clampf(dt * 3.0, 0.0, 1.0))
		return

	var target := Vector3(sim.x, sim.y + 2.3, sim.z)
	var cp := cos(cam_pitch)
	var offset := Vector3(sin(cam_yaw) * cp, sin(cam_pitch), cos(cam_yaw) * cp) * cam_dist
	var desired := target + offset
	if not _cam_ready or _cam_pos.distance_to(desired) > 32.0:
		_cam_pos = desired
	else:
		_cam_pos = _cam_pos.lerp(desired, clampf(dt * 7.0, 0.0, 1.0))
	_cam_ready = true
	# Keep walls, pillars and entering interiors from clipping the camera. Do the
	# wall ray before the ground clamp: clamping the desired point to a hill
	# behind a building would lift the ray over the wall.
	var cam_actual := _cam_pos
	if collision != null:
		cam_actual = collision.camera_fix(target, _cam_pos, 0.38)
	var cgy: float = WorldData.ground_height_at(cam_actual.x, cam_actual.z) + 0.65
	if cam_actual.y < cgy:
		cam_actual.y = cgy
	camera.global_position = cam_actual
	camera.look_at(target, Vector3.UP)
	# Gentle field-of-view kick while gliding or dashing gives movement more speed.
	var target_fov := 58.0
	if sim.phase == "playing":
		if sim.gliding:
			target_fov = 64.0
		elif sim.dash_timer > 0.0:
			target_fov = 67.0
	camera.fov = lerpf(camera.fov, target_fov, clampf(dt * 4.0, 0.0, 1.0))


func _update_ambient(dt: float) -> void:
	# Shrine orbs bob; remembered shrines dim their light.
	var shrines: Array = world.get("shrines", [])
	for s in shrines:
		var orb: MeshInstance3D = s["orb"]
		var discovered: bool = sim.discovered_relic_ids.has(s["id"])
		orb.position.y = float(s["base_y"]) + sin(elapsed * 1.6 + float(s["phase"])) * 0.28
		orb.visible = not discovered
	# Cloud palace floating islands drift.
	var cp: Dictionary = world.get("cloud_palace", {})
	for isl in cp.get("islands", []):
		var node: Node3D = isl["node"]
		var base: Vector3 = isl["base"]
		node.position = base + Vector3(0, sin(elapsed * float(isl["speed"]) + float(isl["phase"])) * 2.4, 0)
		node.rotation.y = elapsed * 0.03 + float(isl["phase"])
	# Astrolabe rings at the Apex.
	var lm: Dictionary = world.get("landmarks", {})
	for r in lm.get("astrolabe", []):
		var ring: MeshInstance3D = r["node"]
		var tilt: Vector3 = r["tilt"]
		ring.rotation = Vector3(deg_to_rad(tilt.x), deg_to_rad(tilt.y + elapsed * float(r["speed"])), deg_to_rad(tilt.z))
	# Updraft columns turn slowly.
	for u in world.get("updrafts", []):
		var un: MeshInstance3D = u["node"]
		un.rotation.y = elapsed * 0.6
	# Lantern Field: lanterns bob and drift around their pole or over the pool.
	for l in world.get("pocket_lanterns", []):
		var ln: Node3D = l["node"]
		var lb: Vector3 = l["base"]
		var ph: float = float(l["phase"])
		var sp: float = float(l["speed"])
		ln.position = lb + Vector3(sin(elapsed * sp + ph) * float(l["drift"]), sin(elapsed * sp * 1.7 + ph) * float(l["bob"]), cos(elapsed * sp * 0.8 + ph) * float(l["drift"]))
		ln.rotation.y = elapsed * 0.3 + ph
	# Jade Mirror Garden: koi circle the lotus pond and incense puffs rise.
	for gl in world.get("garden_life", []):
		var kind: String = String(gl["kind"])
		if kind == "koi":
			var kt: float = elapsed * float(gl["speed"]) + float(gl["phase"])
			var koi: Node3D = gl["node"]
			var vx: float = -sin(kt) * float(gl["rx"])
			var vz: float = cos(kt) * float(gl["rz"])
			koi.position = Vector3(
				float(gl["cx"]) + cos(kt) * float(gl["rx"]),
				float(gl["y"]) + sin(kt * 2.3) * 0.015,
				float(gl["cz"]) + sin(kt) * float(gl["rz"])
			)
			koi.rotation.y = atan2(vx, vz)
		elif kind == "smoke":
			var puff: Node3D = gl["node"]
			var pbase: Vector3 = gl["base"]
			var pph: float = float(gl["phase"])
			var plife: float = fposmod(elapsed * float(gl["speed"]) + pph, 1.0)
			puff.position = pbase + Vector3(
				sin(elapsed * 0.9 + pph * TAU) * 0.14 * plife,
				plife * 2.1,
				cos(elapsed * 0.7 + pph * TAU) * 0.12 * plife
			)
			puff.scale = Vector3.ONE * lerpf(0.45, 1.45, plife)
	# Realm-tinted updraft + shrine accent stays static; no per-frame allocation.


func _handle_events(events: Array) -> void:
	for ev in events:
		var type: String = ev["type"]
		var realm_cfg: Dictionary = WorldData.REALMS[sim.realm_index]
		var stream_col: Color = realm_cfg["stream_color_a"]
		var accent: Color = realm_cfg["accent"]
		var feet := Vector3(sim.x, sim.y, sim.z)
		match type:
			"jump":
				audio.play("jump", -9.0, 0.96)
				soul_stream.spawn_burst(feet, stream_col, 8)
			"land":
				audio.play("land", -6.0)
				soul_stream.spawn_burst(feet, accent, 10)
			"dash":
				audio.play("dash", -3.0)
				soul_stream.spawn_burst(feet + Vector3(0, 0.4, 0), accent, 12)
			"pulse":
				audio.play("pulse", -4.0)
				soul_stream.trigger_pulse(feet, accent)
				hud.refresh_journal(sim)
			"relic":
				audio.play("relic", -1.5)
				audio.trigger_wonder(8.0)
				soul_stream.spawn_burst(Vector3(sim.x, sim.y + 1.5, sim.z), accent, 28)
				hud.refresh_journal(sim)
				_autosave()
			"place":
				audio.play("place", -2.5)
				audio.trigger_wonder(8.0)
				soul_stream.spawn_burst(feet + Vector3(0, 1.6, 0), Color("#ffd27a"), 24)
				hud.refresh_journal(sim)
				_autosave()
			"breakthrough":
				var stage: Dictionary = WorldData.CULTIVATION_STAGES[int(ev["cultivation_stage_index"])]
				hud.show_breakthrough(stage)
				soul_stream.spawn_burst(feet + Vector3(0, 1.2, 0), Color("#ffe9ae"), 30)
				audio.play("breakthrough", 0.0)
				audio.trigger_wonder(10.0)
				_autosave()
			"realm":
				audio.play("realm", -5.0)
				audio.trigger_wonder(8.0)
				_autosave()
			"updraft":
				audio.play("updraft", -7.0)
				soul_stream.spawn_burst(feet, stream_col, 14)
			"victory":
				audio.play("victory", 0.0)
				Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
				_autosave()


func _autosave() -> void:
	if _nosave or sim.phase == "title":
		return
	var settings := {"music_gain": audio.music_gain, "sfx_gain": audio.sfx_gain, "muted": audio.muted}
	if SaveGame.save_to(SaveGame.DEFAULT_PATH, sim, settings):
		_saved = SaveGame.load_from(SaveGame.DEFAULT_PATH)
		hud.set_has_save(true)


func _on_music_slider(value: float) -> void:
	audio.set_music_gain(value)
	_autosave()


func _on_sfx_slider(value: float) -> void:
	audio.set_sfx_gain(value)
	_autosave()


func _apply_saved_audio() -> void:
	if _saved.is_empty():
		return
	if _saved.has("music_gain"):
		audio.music_gain = clampf(float(_saved["music_gain"]), -36.0, 6.0)
	if _saved.has("sfx_gain"):
		audio.sfx_gain = clampf(float(_saved["sfx_gain"]), -36.0, 6.0)
	if _saved.has("muted"):
		var m: bool = bool(_saved["muted"])
		audio.set_muted(m)
		hud.set_muted(m)


# ---------------------------------------------------------------------------
# Roadside dialogue moments
# ---------------------------------------------------------------------------

func _update_dialogue() -> void:
	for s in realm_life.dialogue_spots():
		var id: String = String(s["id"])
		var d: float = Vector2(sim.x - float(s["x"]), sim.z - float(s["z"])).length()
		if d > 7.5 and _dialogue_hold.has(id):
			_dialogue_hold.erase(id)
		if not _dialogue_active and d <= 4.8 and not _dialogue_hold.has(id):
			_open_dialogue(s)
			return


func _open_dialogue(spot: Dictionary) -> void:
	_dialogue_active = true
	_dialogue_spot_id = String(spot["id"])
	_dialogue_line = 0
	_dialogue_hold[_dialogue_spot_id] = true
	if not _dialogue_seen.has(_dialogue_spot_id):
		_dialogue_seen.append(_dialogue_spot_id)
	audio.play("place", -9.0)
	hud.show_dialogue(spot, 0)
	_jump_queued = false
	_dash_queued = false
	_pulse_queued = false


func _advance_dialogue() -> void:
	if not _dialogue_active:
		return
	var spot: Dictionary = Dialogue.get_spot(_dialogue_spot_id)
	if spot.is_empty():
		_close_dialogue()
		return
	_dialogue_line += 1
	if _dialogue_line >= (spot["lines"] as Array).size():
		_close_dialogue()
	else:
		hud.show_dialogue(spot, _dialogue_line)
		audio.play("place", -12.0, 1.15)


func _close_dialogue() -> void:
	if not _dialogue_active:
		return
	_dialogue_active = false
	_dialogue_spot_id = ""
	_dialogue_line = 0
	hud.hide_dialogue()


func _update_world_cues() -> void:
	# Yunhe Long: a deep call from the sky when the dragon enters its crossing.
	var dg_def: Dictionary = WorldData.get_sky_habitat("yunhe-long")
	var dg_vis := false
	if WorldData.sky_habitat_in_view(dg_def, sim.z):
		var dg_sight: Dictionary = WorldData.long_sighting_at(dg_def, elapsed)
		dg_vis = bool(dg_sight["visible"]) and float(dg_sight["fade"]) > 0.25
		if dg_vis and not _prev_dragon_visible and sim.phase == "playing":
			audio.play_at("dragon_call", WorldData.long_body_point(dg_def, float(dg_sight["u"]), 0, elapsed), 1.0, 0.92)
	_prev_dragon_visible = dg_vis
	# Qilin: a small jade chime from the hillside when it lifts its head to watch.
	var qs: String = sky_life.qilin_state()
	if qs != _prev_qilin:
		if qs == "notice" and sim.phase == "playing":
			audio.play_at("qilin_chime", sky_life.qilin_holder.global_position + Vector3(0, 2.6, 0), 0.0, 1.0)
		_prev_qilin = qs
	# Fenghuang call when the firebird leaves its perch within earshot.
	var fh_def: Dictionary = WorldData.get_sky_habitat("wutong-fenghuang")
	var fh_phase := "perched"
	if WorldData.sky_habitat_in_view(fh_def, sim.z):
		fh_phase = String(WorldData.fenghuang_state_at(fh_def, elapsed)["phase"])
	if fh_phase != _prev_fh_phase:
		if _prev_fh_phase == "perched" and fh_phase == "flying" and sim.phase == "playing":
			audio.play("fenghuang_call", -4.0)
		_prev_fh_phase = fh_phase
	# A bronze gong when the Xuan roadside skirmish comes to blows nearby.
	if absf(sim.z - RealmLife.SKIRMISH_Z) < 150.0:
		var sk: String = realm_life.skirmish_state()
		if sk != _prev_skirmish_phase and sk == "clash" and sim.phase == "playing":
			audio.play("event_start", -5.0)
		_prev_skirmish_phase = sk


func _track_footsteps() -> void:
	if sim.stride_distance < _next_step_stride - 2.4:
		_next_step_stride = 2.4
	if sim.grounded and sim.stride_distance >= _next_step_stride:
		_next_step_stride += 2.4
		_step_parity = 1 - _step_parity
		audio.play("footstep", -11.0, 0.92 if _step_parity == 0 else 1.08)


func _handle_key(keycode: int) -> void:
	if _dialogue_active:
		match keycode:
			KEY_E, KEY_F, KEY_ENTER, KEY_KP_ENTER, KEY_SPACE:
				_advance_dialogue()
			KEY_ESCAPE, KEY_J:
				_close_dialogue()
		return
	match keycode:
		KEY_ENTER, KEY_KP_ENTER:
			if sim.phase == "title":
				_start_game()
			elif sim.phase == "gameover":
				_restart_game()
		KEY_ESCAPE:
			if _journal_open:
				_set_journal(false)
			elif sim.phase == "playing":
				_pause_game()
			elif sim.phase == "paused":
				_resume_game()
		KEY_J:
			if sim.phase == "playing":
				_set_journal(not _journal_open)
		KEY_R:
			if sim.phase == "gameover":
				_restart_game()
		KEY_M:
			audio.set_muted(not audio.muted)
			hud.set_muted(audio.muted)
			_autosave()
		KEY_BRACKETLEFT:
			audio.adjust_music(-3.0)
			_autosave()
		KEY_BRACKETRIGHT:
			audio.adjust_music(3.0)
			_autosave()
		KEY_MINUS:
			audio.adjust_sfx(-3.0)
			_autosave()
		KEY_EQUAL:
			audio.adjust_sfx(3.0)
			_autosave()
		KEY_SPACE:
			if sim.phase == "playing":
				_jump_queued = true
		KEY_SHIFT, KEY_Q:
			if sim.phase == "playing":
				_dash_queued = true
		KEY_E, KEY_F:
			if sim.phase == "playing" and not _journal_open:
				_pulse_queued = true
		KEY_1, KEY_2, KEY_3, KEY_4, KEY_5:
			if sim.phase == "playing":
				_teleport_to_realm(keycode - KEY_1)


func _teleport_to_realm(realm_index: int) -> void:
	# Move along the route without losing relics, places or stage; the next step
	# fires the realm event and autosaves, like walking across the border.
	var spawn_zs := [545.0, 265.0, -15.0, -295.0, -575.0]
	_close_dialogue()
	_dialogue_hold.clear()
	sim.warp_to_place(float(spawn_zs[clampi(realm_index, 0, 4)]))
	# Run one step so the realm crossing fires its banner and autosave right away
	# (a dialogue at the arrival point would otherwise hold the next step).
	_handle_events(sim.step({}, 0.05))
	_cam_ready = false
	_next_step_stride = 2.4
	hud._hint_timer = 0.0


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey:
		var ke := event as InputEventKey
		if ke.pressed and not ke.echo:
			_handle_key(ke.keycode)
	elif event is InputEventMouseMotion:
		if Input.mouse_mode == Input.MOUSE_MODE_CAPTURED and sim.phase == "playing" and not _journal_open:
			var mm := event as InputEventMouseMotion
			cam_yaw -= mm.relative.x * 0.0022
			cam_pitch = clampf(cam_pitch + mm.relative.y * 0.0018, -0.12, 1.15)
	elif event is InputEventMouseButton:
		var mb := event as InputEventMouseButton
		if mb.pressed and mb.button_index == MOUSE_BUTTON_LEFT:
			if _dialogue_active:
				_advance_dialogue()
			elif sim.phase == "title":
				_start_game()
			elif sim.phase == "playing" and not _journal_open and Input.mouse_mode != Input.MOUSE_MODE_CAPTURED:
				Input.mouse_mode = Input.MOUSE_MODE_CAPTURED


func _start_game() -> void:
	if sim.phase != "title":
		return
	if not _saved.is_empty():
		# Continue the saved pilgrimage, restoring audio trims and mute state.
		sim = SimState.from_save_dict(_saved, "playing")
		sim.collider = collision
		_snap_to_ground_physics()
		_prev_fh_phase = ""
		_prev_skirmish_phase = ""
		_dialogue_hold.clear()
		_apply_saved_audio()
		sim.phase = "gameover" if sim.ascended_divine else "playing"
	else:
		sim.phase = "playing"
	_title_time = 0.0
	_cam_ready = false
	hud._hint_timer = 0.0
	_prev_dragon_visible = false
	_prev_qilin = "calm"
	if sim.phase == "playing":
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	else:
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE


func _pause_game() -> void:
	if sim.phase != "playing":
		return
	_close_dialogue()
	_autosave()
	sim.phase = "paused"
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE


func _resume_game() -> void:
	if sim.phase != "paused":
		return
	sim.phase = "playing"
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED


func _return_to_title() -> void:
	if sim.phase == "playing" or sim.phase == "paused":
		_autosave()
	_close_dialogue()
	_dialogue_hold.clear()
	_journal_open = false
	hud.set_journal_open(false)
	sim = SimState.new("title", 0, null)
	sim.collider = collision
	_title_time = 0.0
	_cam_ready = false
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE


func _restart_game() -> void:
	_close_dialogue()
	_dialogue_hold.clear()
	_journal_open = false
	hud.set_journal_open(false)
	if not _nosave:
		SaveGame.clear()
		_saved = {}
		hud.set_has_save(false)
	_prev_fh_phase = ""
	_prev_skirmish_phase = ""
	_prev_dragon_visible = false
	_prev_qilin = "calm"
	sim = SimState.new("playing", 0, null)
	sim.collider = collision
	cam_yaw = 0.0
	cam_pitch = 0.24
	cam_dist = 9.5
	_cam_ready = false
	_next_step_stride = 2.4
	hud._hint_timer = 0.0
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED


func _set_journal(open: bool) -> void:
	_journal_open = open
	hud.set_journal_open(open)
	if open:
		hud.refresh_journal(sim)
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	else:
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED


func _publish_debug() -> void:
	var info := {
		"ready": true, "phase": sim.phase, "realm": WorldData.get_realm_index_at_z(sim.z),
		"z": snappedf(sim.z, 0.1), "x": snappedf(sim.x, 0.1), "y": snappedf(sim.y, 0.1),
		"stage": sim.cultivation_stage_name, "relics": sim.discovered_relic_ids.size(),
		"qi": snappedf(sim.qi, 0.1), "elapsed": snappedf(elapsed, 0.1),
		"journal": _journal_open, "paused": sim.phase == "paused",
		"muted": audio.muted, "audio": audio.debug(), "realm_life": realm_life.debug(sim.z),
		"places": sim.visited_places.duplicate(), "save": (not _nosave) and SaveGame.has_save(),
		"skirmish": realm_life.skirmish_phase(elapsed),
		"skirmish_state": realm_life.skirmish_state(), "skirmish_outcome": realm_life.skirmish_outcome(),
		"qilin": sky_life.qilin_state(),
		"fenghuang": sky_life.fenghuang_state(),
		"dragon_segments": sky_life.dragon_body_mm.instance_count if sky_life.dragon_body_mm != null else 0,
		"places_known": WorldData.PLACES.size(), "pockets": WorldData.OPEN_POCKETS.size(),
		"gliding": sim.gliding, "grounded": sim.grounded, "dash_timer": snappedf(sim.dash_timer, 0.01),
		"vy": snappedf(sim.vy, 0.01), "fov": snappedf(camera.fov, 0.1),
		"pose": {"spread": snappedf(float(pilgrim.pose()["spread"]), 0.01), "squash": snappedf(float(pilgrim.pose()["squash"]), 0.01), "stretch": snappedf(float(pilgrim.pose()["stretch"]), 0.01), "lean": snappedf(float(pilgrim.pose()["lean"]), 0.01), "arm_l_x": snappedf(float(pilgrim.pose()["arm_l_x"]), 0.01), "arm_l_z": snappedf(float(pilgrim.pose()["arm_l_z"]), 0.01), "arm_r_z": snappedf(float(pilgrim.pose()["arm_r_z"]), 0.01), "body_scale_y": snappedf(float(pilgrim.pose()["body_scale_y"]), 0.01)},
		"interiors": WorldData.interior_ids(),
		"colliders": collision.shape_count() if collision != null else 0,
		"bridge": {"x": snappedf(float(WorldData.BRIDGE["x"]), 0.1), "z": snappedf(float(WorldData.BRIDGE["z"]), 0.1), "deck_y": snappedf(float(WorldData.BRIDGE["deck_y"]), 0.01)},
		"camera_distance": snappedf(camera.global_position.distance_to(Vector3(sim.x, sim.y + 2.3, sim.z)), 0.1),
		"camera_pos": {"x": snappedf(camera.global_position.x, 0.1), "y": snappedf(camera.global_position.y, 0.1), "z": snappedf(camera.global_position.z, 0.1)},
		"dialogue": {"open": _dialogue_active, "spot": _dialogue_spot_id, "line": _dialogue_line, "seen": _dialogue_seen.duplicate()},
	}
	if OS.has_feature("web"):
		JavaScriptBridge.eval("window.__soulstream = %s;" % JSON.stringify(info))
