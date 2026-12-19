class_name AudioDirector
extends Node
## Owns every sound in the game: one looping ambient bed per realm (cross-faded
## by the same realm blend that drives the atmosphere), the Qi Glide wind loop,
## and a small pool of one-shot players for pilgrim events.
## All streams are synthesised by AudioSynth; nothing is loaded from disk.

const SFX_NAMES: Array = AudioSynth.SFX_NAMES
const AMBIENCE_DB := -16.0
const MUSIC_DB := -21.0
const GLIDE_DB := -15.0
const WONDER_DB := -17.0
const POOL_SIZE := 10
const POSITIONAL_POOL := 4

## Tests force playback on so the Dummy driver really starts voices.
static var force_playback := false

var _allow_playback := true
var muted := false
var _amb: Array = []
var _amb_db: Array = []
var _music: Array = []
var _music_db: Array = []
var music_gain := 0.0
var sfx_gain := 0.0
var _pool: Array = []
var _pool_idx := 0
var _sfx: Dictionary = {}
var _glide: AudioStreamPlayer
var _glide_db := -80.0
var _wonder: AudioStreamPlayer
var _wonder_db := -80.0
var wonder_timer := 0.0
var _pos_pool: Array = []
var _pos_idx := 0
var _last_positional := ""
var _last_pos_playing := false
var _last_pos_db := -80.0
var _pos_plays := 0
var _built := false


func setup() -> void:
	if _built:
		return
	_built = true
	name = "Audio"
	# Headless runs have no audio device (Dummy driver); playing voices there is
	# silent and cannot be released cleanly when the engine quits in one step.
	_allow_playback = force_playback or DisplayServer.get_name() != "headless"
	for i in 5:
		var p := AudioStreamPlayer.new()
		p.name = "Ambience_%d" % i
		p.stream = AudioSynth.stream(AudioSynth.ambience(i), true)
		p.volume_db = -80.0
		add_child(p)
		_amb.append(p)
		_amb_db.append(-80.0)
	for j in 5:
		var mp := AudioStreamPlayer.new()
		mp.name = "Music_%d" % j
		mp.stream = AudioSynth.stream(AudioSynth.music(j), true)
		mp.volume_db = -80.0
		add_child(mp)
		_music.append(mp)
		_music_db.append(-80.0)
	for i in POOL_SIZE:
		var p2 := AudioStreamPlayer.new()
		p2.name = "OneShot_%d" % i
		add_child(p2)
		_pool.append(p2)
	for n in SFX_NAMES:
		_sfx[n] = AudioSynth.stream(AudioSynth.sfx(n), false)
	_glide = AudioStreamPlayer.new()
	_glide.name = "GlideWind"
	_glide.stream = AudioSynth.stream(AudioSynth.sfx("glide_loop"), true)
	_glide.volume_db = -80.0
	add_child(_glide)
	_wonder = AudioStreamPlayer.new()
	_wonder.name = "WonderLayer"
	_wonder.stream = AudioSynth.stream(AudioSynth.wonder(), true)
	_wonder.volume_db = -80.0
	add_child(_wonder)
	for i in POSITIONAL_POOL:
		var p3 := AudioStreamPlayer3D.new()
		p3.name = "Positional_%d" % i
		p3.unit_size = 14.0
		p3.max_distance = 190.0
		p3.attenuation_model = AudioStreamPlayer3D.ATTENUATION_INVERSE_DISTANCE
		p3.panning_strength = 0.8
		add_child(p3)
		_pos_pool.append(p3)
	# Release each voice while it is still inside the tree: when the game quits
	# straight into tree teardown, this keeps the playback from leaking.
	for v in _amb + _music + _pool + _pos_pool + [_glide, _wonder]:
		if v != null:
			(v as Node).tree_exiting.connect(_stop_voice.bind(v))


## Play a synthesised one-shot. Skipped while muted so a muted game stays quiet.
func play(sfx_name: String, db := 0.0, pitch := 1.0) -> void:
	if not _built or muted or not _allow_playback or not is_inside_tree():
		return
	var stream: Variant = _sfx.get(sfx_name, null)
	if stream == null:
		return
	var p: AudioStreamPlayer = _pool[_pool_idx]
	_pool_idx = (_pool_idx + 1) % _pool.size()
	p.stream = stream
	p.volume_db = db + sfx_gain
	p.pitch_scale = pitch
	p.play()


## Play a one-shot in the world at `pos` so the camera hears where it comes from.
func play_at(sfx_name: String, pos: Vector3, db := 0.0, pitch := 1.0) -> void:
	if not _built or muted or _pos_pool.is_empty():
		return
	var stream: Variant = _sfx.get(sfx_name, null)
	if stream == null:
		return
	var p: AudioStreamPlayer3D = _pos_pool[_pos_idx]
	_pos_idx = (_pos_idx + 1) % _pos_pool.size()
	p.stream = stream
	p.position = pos
	p.volume_db = db + sfx_gain
	p.pitch_scale = pitch
	if _allow_playback and is_inside_tree() and p.is_inside_tree():
		p.play()
	# Capture the voice state at the moment of the call, so a slow frame rate
	# cannot hide that the 3D player really started with an audible volume.
	_last_pos_playing = p.playing
	_last_pos_db = p.volume_db
	_pos_plays += 1
	_last_positional = sfx_name


## Ask the wonder layer to swell in for `seconds` (discoveries, relics, crossings).
func trigger_wonder(seconds := 8.0) -> void:
	wonder_timer = maxf(wonder_timer, seconds)


func set_music_gain(v: float) -> void:
	music_gain = clampf(v, -36.0, 6.0)


func set_sfx_gain(v: float) -> void:
	sfx_gain = clampf(v, -36.0, 6.0)


func set_muted(m: bool) -> void:
	muted = m
	AudioServer.set_bus_mute(0, m)


func is_muted() -> bool:
	return muted


## Player volume trims in dB (music with [ and ], effects with - and =).
func adjust_music(delta_db: float) -> void:
	music_gain = clampf(music_gain + delta_db, -36.0, 6.0)


func adjust_sfx(delta_db: float) -> void:
	sfx_gain = clampf(sfx_gain + delta_db, -36.0, 6.0)


## Called every frame from main. `blend` is WorldData.get_realm_blend_at_z().
func update(dt: float, blend: Dictionary, glide_active: bool, title_active: bool) -> void:
	if not _built:
		return
	var a: int = int(blend["a"]["index"])
	var b: int = int(blend["b"]["index"])
	var t: float = float(blend["t"])
	var duck := -5.0 if title_active else 0.0
	for i in 5:
		var w := 0.0
		if i == a:
			w = 1.0 - t
		if i == b:
			w = maxf(w, t)
		var target := -80.0
		if w > 0.002:
			target = AMBIENCE_DB + linear_to_db(w) + duck
		_amb_db[i] = lerpf(_amb_db[i], target, clampf(dt * 1.8, 0.0, 1.0))
		var p: AudioStreamPlayer = _amb[i]
		if _amb_db[i] > -70.0:
			p.volume_db = _amb_db[i]
			if _allow_playback and not p.playing and p.is_inside_tree():
				p.play()
		elif p.playing:
			p.stop()
	for i in 5:
		var mw := 0.0
		if i == a:
			mw = 1.0 - t
		if i == b:
			mw = maxf(mw, t)
		var m_target := -80.0
		if mw > 0.002:
			m_target = MUSIC_DB + linear_to_db(mw) + duck + music_gain
		_music_db[i] = lerpf(_music_db[i], m_target, clampf(dt * 0.9, 0.0, 1.0))
		var mp: AudioStreamPlayer = _music[i]
		if _music_db[i] > -70.0:
			mp.volume_db = _music_db[i]
			if _allow_playback and not mp.playing and mp.is_inside_tree():
				mp.play()
		elif mp.playing:
			mp.stop()
	var g_target := GLIDE_DB if glide_active else -80.0
	_glide_db = lerpf(_glide_db, g_target, clampf(dt * 6.0, 0.0, 1.0))
	if _glide_db > -60.0:
		_glide.volume_db = _glide_db
		if _allow_playback and not _glide.playing and _glide.is_inside_tree():
			_glide.play()
	elif _glide.playing:
		_glide.stop()
	if wonder_timer > 0.0:
		wonder_timer = maxf(0.0, wonder_timer - dt)
	var w_target := (WONDER_DB + music_gain) if (wonder_timer > 0.0 and not title_active) else -80.0
	_wonder_db = lerpf(_wonder_db, w_target, clampf(dt * 1.4, 0.0, 1.0))
	if _wonder_db > -60.0:
		_wonder.volume_db = _wonder_db
		if _allow_playback and not _wonder.playing and _wonder.is_inside_tree():
			_wonder.play()
	elif _wonder.playing:
		_wonder.stop()


## Stop every voice and drop its stream so no playback outlives the scene tree
## (without this, quitting while sounds play leaks the WAV and its playback).
func shutdown() -> void:
	for p in _amb:
		_stop_voice(p)
	for p in _music:
		_stop_voice(p)
	for p in _pool:
		_stop_voice(p)
	for p in _pos_pool:
		_stop_voice(p)
	_stop_voice(_glide)
	_stop_voice(_wonder)
	_amb_db.fill(-80.0)
	_music_db.fill(-80.0)
	_glide_db = -80.0
	_wonder_db = -80.0
	wonder_timer = 0.0
	_built = false


func _stop_voice(p: Variant) -> void:
	if p == null:
		return
	var pl := p as Node
	if pl == null or not is_instance_valid(pl):
		return
	if pl is AudioStreamPlayer:
		(pl as AudioStreamPlayer).stop()
		(pl as AudioStreamPlayer).stream = null
	elif pl is AudioStreamPlayer3D:
		(pl as AudioStreamPlayer3D).stop()
		(pl as AudioStreamPlayer3D).stream = null


func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_CLOSE_REQUEST or what == NOTIFICATION_PREDELETE:
		shutdown()


func _exit_tree() -> void:
	shutdown()


func _voice_state(p: AudioStreamPlayer) -> Dictionary:
	return {"playing": p.playing, "volume_db": snappedf(p.volume_db, 0.1), "has_stream": p.stream != null}


func debug() -> Dictionary:
	var active: Array = []
	for i in _amb.size():
		if (_amb[i] as AudioStreamPlayer).playing and _amb_db[i] > -45.0:
			active.append(i)
	var music_active: Array = []
	var music_volumes: Array = []
	for i in _music.size():
		var mp: AudioStreamPlayer = _music[i]
		music_volumes.append(snappedf(mp.volume_db, 0.1))
		if mp.playing and _music_db[i] > -45.0:
			music_active.append(i)
	var positional: Array = []
	for p in _pos_pool:
		var p3: AudioStreamPlayer3D = p
		if p3.stream != null or p3.playing:
			positional.append({"playing": p3.playing, "volume_db": snappedf(p3.volume_db, 0.1), "has_stream": p3.stream != null})
	return {
		"muted": muted,
		"ambient_realms": active,
		"music_realms": music_active,
		"music_playing": music_active.size() > 0,
		"music_volume_db": music_volumes,
		"music_gain": music_gain, "sfx_gain": sfx_gain,
		"gliding": _glide.playing if _glide != null else false,
		"wonder": _wonder.playing if _wonder != null else false,
		"wonder_playing": _wonder.playing if _wonder != null else false,
		"wonder_volume_db": snappedf(_wonder.volume_db, 0.1) if _wonder != null else -80.0,
		"wonder_db": snappedf(_wonder_db, 0.1), "wonder_timer": snappedf(wonder_timer, 0.1),
		"positional": positional,
		"last_positional": _last_positional,
		"last_positional_playing": _last_pos_playing,
		"last_positional_db": snappedf(_last_pos_db, 0.1),
		"positional_plays": _pos_plays,
		"master_muted": AudioServer.is_bus_mute(0),
	}
