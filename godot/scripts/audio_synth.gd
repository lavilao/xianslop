class_name AudioSynth
extends RefCounted
## Procedural audio: every sound in the game is synthesised here at startup as
## 16-bit mono PCM. No external audio assets are used, so there are no licences
## to track beyond the code itself.
##
## Loop ambience beds are 4.0 s long and made loop-continuous by wrapping the
## tail into the head. Event one-shots are short, deterministic (seeded) buffers.

const RATE := 16000
const LOOP_SECONDS := 4.0

const SFX_NAMES: Array = ["footstep", "jump", "land", "dash", "pulse", "relic", "breakthrough", "realm", "updraft", "victory", "glide", "fenghuang_call", "place", "event_start", "dragon_call", "qilin_chime"]
const MUSIC_LOOP_SECONDS := 10.0
const WONDER_LOOP_SECONDS := 8.0
# Pentatonic note banks per realm (Hz), from low and hollow to high and bright.
const MUSIC_SCALES: Array = [
	[293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25],
	[261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33],
	[220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25],
	[329.63, 392.0, 440.0, 493.88, 587.33, 659.25, 783.99],
	[261.63, 329.63, 392.0, 440.0, 523.25, 659.25, 783.99],
]


# ---------------------------------------------------------------------------
# Encoding
# ---------------------------------------------------------------------------

static func encode_pcm(samples: PackedFloat32Array) -> PackedByteArray:
	var bytes := PackedByteArray()
	bytes.resize(samples.size() * 2)
	for i in samples.size():
		var v: float = clampf(samples[i], -1.0, 1.0)
		var s := int(round(v * 32000.0))
		bytes.encode_s16(i * 2, s)
	return bytes


static func stream(samples: PackedFloat32Array, loop: bool) -> AudioStreamWAV:
	var wav := AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = RATE
	wav.stereo = false
	wav.data = encode_pcm(samples)
	if loop:
		wav.loop_mode = AudioStreamWAV.LOOP_FORWARD
		wav.loop_begin = 0
		wav.loop_end = samples.size()
	else:
		wav.loop_mode = AudioStreamWAV.LOOP_DISABLED
	return wav


static func _normalize(buf: PackedFloat32Array, peak: float) -> void:
	var mx := 0.0001
	for i in buf.size():
		mx = maxf(mx, absf(buf[i]))
	var g := peak / mx
	for i in buf.size():
		buf[i] *= g


# ---------------------------------------------------------------------------
# Ambience beds (one per realm)
# ---------------------------------------------------------------------------

## Per-realm recipe: wind cut-off, wind level, airy level, drone partials
## [frequency_hz (multiple of 0.25 so it loops over 4 s), level, lfo cycles].
const RECIPES: Array = [
	{"cut": 0.035, "wind": 0.55, "air": 0.12, "drone": [[110.0, 0.055, 1], [165.25, 0.035, 2], [220.5, 0.03, 1]]},
	{"cut": 0.06, "wind": 0.42, "air": 0.18, "drone": [[196.0, 0.045, 2], [293.75, 0.04, 1], [392.0, 0.03, 3], [587.25, 0.014, 2]]},
	{"cut": 0.012, "wind": 0.72, "air": 0.1, "drone": [[55.0, 0.12, 1], [82.5, 0.065, 2], [110.25, 0.03, 3]]},
	{"cut": 0.02, "wind": 0.2, "air": 0.2, "drone": [[261.75, 0.055, 1], [392.0, 0.04, 2], [523.5, 0.035, 3], [784.0, 0.018, 2], [1046.5, 0.01, 1]]},
	{"cut": 0.025, "wind": 0.28, "air": 0.15, "drone": [[130.75, 0.055, 1], [196.0, 0.05, 2], [293.75, 0.04, 1], [392.0, 0.035, 3], [587.5, 0.022, 2]]},
]


static func ambience(realm_index: int) -> PackedFloat32Array:
	var r: Dictionary = RECIPES[clampi(realm_index, 0, RECIPES.size() - 1)]
	var n := int(LOOP_SECONDS * RATE)
	var fade := int(0.4 * RATE)
	var total := n + fade
	var raw := PackedFloat32Array()
	raw.resize(total)
	var rng := RandomNumberGenerator.new()
	rng.seed = 7919 + realm_index * 131
	var cut: float = r["cut"]
	var wind_lv: float = r["wind"]
	var air_lv: float = r["air"]
	var drone: Array = r["drone"]
	var lp := 0.0
	var lp2 := 0.0
	var air_lp := 0.0
	var inv_rate := 1.0 / float(RATE)
	var loop_len := LOOP_SECONDS
	for i in total:
		var t := float(i) * inv_rate
		var nz := rng.randf_range(-1.0, 1.0)
		lp += (nz - lp) * cut
		lp2 += (lp - lp2) * cut * 2.2
		air_lp += ((nz - lp) - air_lp) * 0.32
		var wind_mod := 0.55 + 0.3 * sin(TAU * t / loop_len * 1.0 + realm_index * 1.7) + 0.15 * sin(TAU * t / loop_len * 3.0 + 0.4)
		var v := lp2 * wind_lv * wind_mod
		v += air_lp * air_lv * (0.5 + 0.5 * sin(TAU * t / loop_len * 2.0 + 1.1 + realm_index * 0.6))
		for d in drone:
			var f: float = d[0]
			var a: float = d[1]
			var lfo := 0.55 + 0.45 * sin(TAU * t / loop_len * float(d[2]) + f * 0.013)
			v += sin(TAU * f * t) * a * lfo
		raw[i] = v
	var out := PackedFloat32Array()
	out.resize(n)
	for i in n:
		if i < fade:
			var w := float(i) / float(fade)
			out[i] = raw[i] * w + raw[n + i] * (1.0 - w)
		else:
			out[i] = raw[i]
	_normalize(out, 0.55)
	return out


# ---------------------------------------------------------------------------
# Music loops (one per realm, 6 s, loop-continuous)
# ---------------------------------------------------------------------------

## A sparse pentatonic bell melody over a soft drone, deterministic per realm.
## 10 s loop: the longer phrase lets notes ring out and adds a low answering
## bell every fifth step so the tune does not repeat in one breath.
static func music(realm_index: int) -> PackedFloat32Array:
	var scale: Array = MUSIC_SCALES[clampi(realm_index, 0, MUSIC_SCALES.size() - 1)]
	var n := int(MUSIC_LOOP_SECONDS * RATE)
	var fade := int(0.3 * RATE)
	var raw := PackedFloat32Array()
	raw.resize(n + fade)
	var rng := RandomNumberGenerator.new()
	rng.seed = 4241 + realm_index * 197
	var steps := 20
	var step_len := MUSIC_LOOP_SECONDS / float(steps)
	for s in steps:
		if s % 4 == 3 and rng.randf() < 0.5:
			continue
		var idx: int = rng.randi_range(0, scale.size() - 1)
		var f: float = float(scale[idx])
		var start: float = maxf(0.0, float(s) * step_len + rng.randf_range(-0.025, 0.025))
		var i0 := int(start * RATE)
		var dur := int(2.6 * RATE)
		var second: bool = s % 5 == 0
		var f_lo: float = float(scale[(idx + 2) % scale.size()]) * 0.5
		for j in dur:
			var k := i0 + j
			if k >= raw.size():
				break
			var tt := float(j) / float(RATE)
			var env: float = minf(1.0, tt * 90.0) * exp(-tt * 2.4)
			var v: float = (sin(TAU * f * tt) * 0.55 + sin(TAU * f * 2.0 * tt) * 0.16 + sin(TAU * f * 3.0 * tt) * 0.05) * env
			if second:
				v += (sin(TAU * f_lo * tt) * 0.34 + sin(TAU * f_lo * 2.0 * tt) * 0.1) * minf(1.0, tt * 60.0) * exp(-tt * 1.6)
			raw[k] += v
	var root: float = float(scale[0]) * 0.5
	for i in raw.size():
		var t := float(i) / float(RATE)
		var lfo := 0.6 + 0.4 * sin(TAU * t / MUSIC_LOOP_SECONDS * 5.0 + realm_index)
		raw[i] += (sin(TAU * root * t) * 0.6 + sin(TAU * root * 1.5 * t) * 0.35 + sin(TAU * root * 2.0 * t) * 0.2) * 0.12 * lfo
	var out := PackedFloat32Array()
	out.resize(n)
	for i in n:
		if i < fade:
			var w := float(i) / float(fade)
			out[i] = raw[i] * w + raw[n + i] * (1.0 - w)
		else:
			out[i] = raw[i]
	_normalize(out, 0.5)
	return out


## Wonder layer: an 8 s loop of high, airy chimes and a soft fifth drone.
## It fades in for a few seconds after a discovery, a relic or a realm crossing.
static func wonder() -> PackedFloat32Array:
	var n := int(WONDER_LOOP_SECONDS * RATE)
	var buf := PackedFloat32Array()
	buf.resize(n)
	var notes := [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5]
	var starts := [0.1, 1.2, 2.3, 3.4, 4.5, 5.6, 6.7]
	for s in starts.size():
		var f: float = float(notes[s % notes.size()])
		var i0 := int(float(starts[s]) * RATE)
		var dur := int(2.8 * RATE)
		for j in dur:
			var tt := float(j) / float(RATE)
			var env: float = minf(1.0, tt * 120.0) * exp(-tt * 1.9)
			var v: float = (sin(TAU * f * tt) * 0.34 + sin(TAU * f * 2.0 * tt) * 0.1 + sin(TAU * f * 3.0 * tt) * 0.035) * env
			buf[(i0 + j) % n] += v
	# Soft sustained chord: every partial completes a whole number of cycles in 8 s.
	var partials := [[130.75, 0.1], [196.0, 0.08], [261.75, 0.06], [392.0, 0.05], [523.5, 0.03]]
	for i in n:
		var t := float(i) / float(RATE)
		var lfo: float = 0.65 + 0.35 * sin(TAU * t / WONDER_LOOP_SECONDS * 2.0 + 0.4)
		var chord := 0.0
		for p in partials:
			chord += sin(TAU * float(p[0]) * t) * float(p[1])
		buf[i] += chord * lfo
	_normalize(buf, 0.45)
	return buf


# ---------------------------------------------------------------------------
# Event one-shots
# ---------------------------------------------------------------------------

static func _dur(seconds: float) -> int:
	return int(seconds * RATE)


static func sfx(kind: String) -> PackedFloat32Array:
	var buf := PackedFloat32Array()
	var rng := RandomNumberGenerator.new()
	rng.seed = hash(kind) & 0x7fffffff
	match kind:
		"footstep":
			buf.resize(_dur(0.11))
			var lp := 0.0
			for i in buf.size():
				var t := float(i) / float(RATE)
				lp += (rng.randf_range(-1.0, 1.0) - lp) * 0.09
				var env: float = exp(-t * 42.0) * minf(1.0, t * 220.0)
				buf[i] = (lp * 1.6 + sin(TAU * 68.0 * t) * 0.55) * env
			_normalize(buf, 0.5)
		"jump":
			buf.resize(_dur(0.28))
			var lp2 := 0.0
			var ph := 0.0
			for i in buf.size():
				var t := float(i) / float(RATE)
				var env: float = sin(minf(1.0, t / 0.28) * PI) * exp(-t * 3.0)
				var f := lerpf(170.0, 360.0, clampf(t / 0.2, 0.0, 1.0))
				ph += TAU * f / float(RATE)
				lp2 += (rng.randf_range(-1.0, 1.0) - lp2) * 0.22
				buf[i] = (sin(ph) * 0.4 + lp2 * 0.7) * env
			_normalize(buf, 0.45)
		"land":
			buf.resize(_dur(0.2))
			var lp3 := 0.0
			for i in buf.size():
				var t2 := float(i) / float(RATE)
				lp3 += (rng.randf_range(-1.0, 1.0) - lp3) * 0.07
				var env2: float = exp(-t2 * 24.0) * minf(1.0, t2 * 300.0)
				buf[i] = (lp3 * 1.7 + sin(TAU * 54.0 * t2) * 0.8) * env2
			_normalize(buf, 0.62)
		"dash":
			buf.resize(_dur(0.34))
			var lp4 := 0.0
			var bp := 0.0
			var ph2 := 0.0
			for i in buf.size():
				var t3 := float(i) / float(RATE)
				var u: float = clampf(t3 / 0.34, 0.0, 1.0)
				var env3: float = sin(u * PI) * (1.0 - u * 0.35)
				var f2 := lerpf(720.0, 190.0, u)
				ph2 += TAU * f2 / float(RATE)
				lp4 += (rng.randf_range(-1.0, 1.0) - lp4) * 0.3
				bp += (lp4 - bp) * 0.25
				buf[i] = (bp * 1.3 + sin(ph2) * 0.22) * env3
			_normalize(buf, 0.55)
		"pulse":
			buf.resize(_dur(0.95))
			for i in buf.size():
				var t4 := float(i) / float(RATE)
				var strike: float = minf(1.0, t4 * 160.0)
				var env4: float = exp(-t4 * 4.2) * strike
				buf[i] = (sin(TAU * 659.25 * t4) * 0.5 + sin(TAU * 988.9 * t4) * 0.22
					+ sin(TAU * 220.0 * t4) * exp(-t4 * 1.8) * 0.35 + sin(TAU * 1318.5 * t4) * 0.12 * exp(-t4 * 7.0)) * env4
			_normalize(buf, 0.6)
		"relic":
			buf.resize(_dur(1.8))
			var notes := [523.25, 659.25, 783.99, 1046.5]
			for i in buf.size():
				var t5 := float(i) / float(RATE)
				var v := 0.0
				for k in notes.size():
					var nt: float = t5 - float(k) * 0.115
					if nt <= 0.0:
						continue
					var atk: float = minf(1.0, nt * 170.0)
					var e: float = exp(-nt * 3.1) * atk
					var f3: float = notes[k]
					v += (sin(TAU * f3 * nt) * 0.5 + sin(TAU * f3 * 2.0 * nt) * 0.17 + sin(TAU * f3 * 3.01 * nt) * 0.06) * e
				buf[i] = v
			_normalize(buf, 0.62)
		"breakthrough":
			buf.resize(_dur(3.0))
			var chord := [130.81, 196.0, 261.63, 329.63, 392.0]
			for i in buf.size():
				var t6 := float(i) / float(RATE)
				var swell: float = clampf(t6 / 1.35, 0.0, 1.0)
				var release: float = clampf((3.0 - t6) / 1.3, 0.0, 1.0)
				var v2 := 0.0
				for k2 in chord.size():
					var f4: float = chord[k2]
					var det := 1.0 + 0.0025 * float(k2)
					v2 += (sin(TAU * f4 * t6) + sin(TAU * f4 * det * t6) * 0.6) * 0.16 * swell * swell
				var bell: float = t6 - 1.15
				if bell > 0.0:
					var eb: float = exp(-bell * 1.9) * minf(1.0, bell * 200.0)
					v2 += (sin(TAU * 523.25 * bell) * 0.42 + sin(TAU * 784.0 * bell) * 0.24 + sin(TAU * 1568.0 * bell) * 0.1) * eb
				buf[i] = v2 * release
			_normalize(buf, 0.68)
		"realm":
			buf.resize(_dur(1.8))
			var lp5 := 0.0
			for i in buf.size():
				var t7 := float(i) / float(RATE)
				var atk2: float = minf(1.0, t7 * 140.0)
				var env5: float = exp(-t7 * 1.9) * atk2
				lp5 += (rng.randf_range(-1.0, 1.0) - lp5) * 0.05
				var beat: float = 0.75 + 0.25 * sin(TAU * 1.4 * t7)
				buf[i] = (sin(TAU * 98.0 * t7) * 0.5 + sin(TAU * 147.2 * t7) * 0.26 + sin(TAU * 293.7 * t7) * 0.1 * beat + lp5 * 0.6) * env5
			_normalize(buf, 0.6)
		"updraft":
			buf.resize(_dur(0.95))
			var lp6 := 0.0
			var bp2 := 0.0
			for i in buf.size():
				var t8 := float(i) / float(RATE)
				var u2: float = clampf(t8 / 0.95, 0.0, 1.0)
				var env6: float = sin(u2 * PI)
				lp6 += (rng.randf_range(-1.0, 1.0) - lp6) * lerpf(0.05, 0.35, u2)
				bp2 += (lp6 - bp2) * 0.2
				buf[i] = (bp2 * 1.5 + sin(TAU * lerpf(180.0, 520.0, u2) * t8) * 0.12) * env6
			_normalize(buf, 0.5)
		"victory":
			buf.resize(_dur(3.6))
			var hymn := [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5]
			for i in buf.size():
				var t9 := float(i) / float(RATE)
				var v3 := 0.0
				for k3 in hymn.size():
					var nt2: float = t9 - float(k3) * 0.19
					if nt2 <= 0.0:
						continue
					var e2: float = exp(-nt2 * 1.35) * minf(1.0, nt2 * 150.0)
					var f5: float = hymn[k3]
					v3 += (sin(TAU * f5 * nt2) * 0.42 + sin(TAU * f5 * 2.0 * nt2) * 0.12) * e2
				var rel: float = clampf((3.6 - t9) / 0.9, 0.0, 1.0)
				buf[i] = v3 * rel
			_normalize(buf, 0.68)
		"glide":
			buf.resize(_dur(0.42))
			var lp7 := 0.0
			for i in buf.size():
				var t10 := float(i) / float(RATE)
				var u3: float = clampf(t10 / 0.42, 0.0, 1.0)
				lp7 += (rng.randf_range(-1.0, 1.0) - lp7) * 0.28
				buf[i] = lp7 * sin(u3 * PI) * (1.0 - u3 * 0.4)
			_normalize(buf, 0.38)
		"glide_loop":
			# 2.0 s seamless airy loop.
			var n2 := _dur(2.0)
			var f2n := _dur(0.25)
			var raw2 := PackedFloat32Array()
			raw2.resize(n2 + f2n)
			var lp8 := 0.0
			var bp3 := 0.0
			for i in raw2.size():
				lp8 += (rng.randf_range(-1.0, 1.0) - lp8) * 0.22
				bp3 += (lp8 - bp3) * 0.18
				raw2[i] = bp3
			buf.resize(n2)
			for i in n2:
				if i < f2n:
					var w2 := float(i) / float(f2n)
					buf[i] = raw2[i] * w2 + raw2[n2 + i] * (1.0 - w2)
				else:
					buf[i] = raw2[i]
			_normalize(buf, 0.5)
		"fenghuang_call":
			# A rising, falling firebird cry with a bright vibrato.
			buf.resize(_dur(1.5))
			var ph3 := 0.0
			for i in buf.size():
				var tc := float(i) / float(RATE)
				var u4: float = clampf(tc / 1.5, 0.0, 1.0)
				var env7: float = sin(u4 * PI) * (0.6 + 0.4 * sin(u4 * PI * 3.0))
				var f6: float = 740.0 + 520.0 * sin(u4 * PI) + 40.0 * sin(TAU * 7.0 * tc)
				ph3 += TAU * f6 / float(RATE)
				buf[i] = (sin(ph3) * 0.6 + sin(ph3 * 2.0) * 0.2 + sin(ph3 * 3.0) * 0.08) * env7
			_normalize(buf, 0.58)
		"place":
			buf.resize(_dur(1.6))
			for i in buf.size():
				var tp := float(i) / float(RATE)
				var vp := 0.0
				for kp in 2:
					var ntp: float = tp - float(kp) * 0.22
					if ntp <= 0.0:
						continue
					var fq: float = 659.25 if kp == 0 else 987.77
					vp += (sin(TAU * fq * ntp) * 0.5 + sin(TAU * fq * 2.0 * ntp) * 0.14) * minf(1.0, ntp * 60.0) * exp(-ntp * 2.4)
				buf[i] = vp
			_normalize(buf, 0.55)
		"event_start":
			# A low bronze gong that calls the skirmish to begin.
			buf.resize(_dur(1.8))
			var lp9 := 0.0
			for i in buf.size():
				var tg := float(i) / float(RATE)
				var eg: float = minf(1.0, tg * 120.0) * exp(-tg * 1.9)
				lp9 += (rng.randf_range(-1.0, 1.0) - lp9) * 0.08
				buf[i] = (sin(TAU * 82.0 * tg) * 0.5 + sin(TAU * 123.5 * tg) * 0.28 + sin(TAU * 166.0 * tg) * 0.16 + sin(TAU * 248.0 * tg) * 0.08 * exp(-tg * 4.0) + lp9 * 0.5) * eg
			_normalize(buf, 0.6)
		"dragon_call":
			# A deep horn-like call that rises out of the cloud sea.
			buf.resize(_dur(2.8))
			var ph4 := 0.0
			var lp10 := 0.0
			for i in buf.size():
				var td := float(i) / float(RATE)
				var ud: float = clampf(td / 2.8, 0.0, 1.0)
				var envd: float = sin(ud * PI) * (0.55 + 0.45 * sin(ud * PI * 0.5))
				var fd: float = 98.0 + 46.0 * sin(ud * PI) + 2.5 * sin(TAU * 4.5 * td)
				ph4 += TAU * fd / float(RATE)
				lp10 += (rng.randf_range(-1.0, 1.0) - lp10) * 0.05
				buf[i] = (sin(ph4) * 0.5 + sin(ph4 * 2.0) * 0.22 + sin(ph4 * 3.0) * 0.1 + sin(ph4 * 4.01) * 0.05 + lp10 * 0.35) * envd
			_normalize(buf, 0.62)
		"qilin_chime":
			# Three quick jade notes when the Qilin lifts its head.
			buf.resize(_dur(1.3))
			var qnotes := [880.0, 1174.66, 1568.0]
			for i in buf.size():
				var tq := float(i) / float(RATE)
				var vq := 0.0
				for kq in qnotes.size():
					var nq: float = tq - float(kq) * 0.13
					if nq <= 0.0:
						continue
					var fq2: float = qnotes[kq]
					vq += (sin(TAU * fq2 * nq) * 0.5 + sin(TAU * fq2 * 2.0 * nq) * 0.12) * minf(1.0, nq * 140.0) * exp(-nq * 3.2)
				buf[i] = vq
			_normalize(buf, 0.55)
		_:
			buf.resize(_dur(0.1))
			buf.fill(0.0)
	return buf
