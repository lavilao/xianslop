class_name AudioDirector
extends Node
## Owns every sound in the game: one looping ambient bed per realm (cross-faded
## by the same realm blend that drives the atmosphere), the Qi Glide wind loop,
## and a small pool of one-shot players for pilgrim events.
## All streams are synthesised by AudioSynth; nothing is loaded from disk.

const SFX_NAMES: Array = AudioSynth.SFX_NAMES
const AMBIENCE_DB := -16.0
const GLIDE_DB := -15.0
const POOL_SIZE := 10

var muted := false
var _amb: Array = []
var _amb_db: Array = []
var _pool: Array = []
var _pool_idx := 0
var _sfx: Dictionary = {}
var _glide: AudioStreamPlayer
var _glide_db := -80.0
var _built := false


func setup() -> void:
	if _built:
		return
	_built = true
	name = "Audio"
	for i in 5:
		var p := AudioStreamPlayer.new()
		p.name = "Ambience_%d" % i
		p.stream = AudioSynth.stream(AudioSynth.ambience(i), true)
		p.volume_db = -80.0
		add_child(p)
		_amb.append(p)
		_amb_db.append(-80.0)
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


## Play a synthesised one-shot. Skipped while muted so a muted game stays quiet.
func play(sfx_name: String, db := 0.0, pitch := 1.0) -> void:
	if not _built or muted or not is_inside_tree():
		return
	var stream: Variant = _sfx.get(sfx_name, null)
	if stream == null:
		return
	var p: AudioStreamPlayer = _pool[_pool_idx]
	_pool_idx = (_pool_idx + 1) % _pool.size()
	p.stream = stream
	p.volume_db = db
	p.pitch_scale = pitch
	p.play()


func set_muted(m: bool) -> void:
	muted = m
	AudioServer.set_bus_mute(0, m)


func is_muted() -> bool:
	return muted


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
			if not p.playing and p.is_inside_tree():
				p.play()
		elif p.playing:
			p.stop()
	var g_target := GLIDE_DB if glide_active else -80.0
	_glide_db = lerpf(_glide_db, g_target, clampf(dt * 6.0, 0.0, 1.0))
	if _glide_db > -60.0:
		_glide.volume_db = _glide_db
		if not _glide.playing and _glide.is_inside_tree():
			_glide.play()
	elif _glide.playing:
		_glide.stop()


func debug() -> Dictionary:
	var active: Array = []
	for i in _amb.size():
		if (_amb[i] as AudioStreamPlayer).playing and _amb_db[i] > -45.0:
			active.append(i)
	return {
		"muted": muted,
		"ambient_realms": active,
		"gliding": _glide.playing if _glide != null else false,
		"master_muted": AudioServer.is_bus_mute(0),
	}
