class_name WorldData
extends RefCounted
## Deterministic world model for Soulstream: Five Realms.
## Ported from the original src/game/worldData.ts + skyLifeData.ts so the
## Godot game keeps the same geography, lore seeds and coordinates.

const WORLD_Z_MAX := 560.0
const WORLD_Z_MIN := -860.0
const APEX_ALTAR_Z := -840.0
const APEX_ALTAR_X := 0.0
const APEX_ALTAR_RADIUS := 8.5
const CAMERA_DIST := 9.5

const CLOUD_PALACE_Z := 40.0
const CLOUD_PALACE_OFFSET := 55.0
const CLOUD_PALACE_PEAK_HEIGHT := 48.0

const CULTIVATION_STAGES: Array = [
	{"index": 0, "name": "Qi Gathering", "chinese": "炼气期", "speed_bonus": 0.0, "qi_bonus": 0.0,
		"description": "Drawing first breaths of spiritual qi along the mortal road"},
	{"index": 1, "name": "Foundation Establishment", "chinese": "筑基期", "speed_bonus": 0.9, "qi_bonus": 20.0,
		"description": "Anchoring a jade dao foundation amidst mountain sect mists"},
	{"index": 2, "name": "Golden Core", "chinese": "金丹期", "speed_bonus": 1.8, "qi_bonus": 45.0,
		"description": "Condensing an unbreakable golden elixir above the Xuan Abyss"},
	{"index": 3, "name": "Nascent Soul", "chinese": "元婴期", "speed_bonus": 2.7, "qi_bonus": 75.0,
		"description": "Shedding mortal gravity to walk among shattered stars and dead gods"},
	{"index": 4, "name": "Soul Formation", "chinese": "化神期", "speed_bonus": 3.5, "qi_bonus": 110.0,
		"description": "Resonating with shattered heavenly laws across the cosmic void"},
	{"index": 5, "name": "Dao Integration", "chinese": "合道期", "speed_bonus": 4.2, "qi_bonus": 150.0,
		"description": "Merging breath and spirit with the eternal Soulstream"},
	{"index": 6, "name": "Almighty Sovereign", "chinese": "神庭至尊", "speed_bonus": 4.8, "qi_bonus": 200.0,
		"description": "Crowned atop the Divine Apex above heavens, abyss, and cosmos"},
]

const REALMS: Array = [
	{
		"id": "mortal", "index": 0, "name": "Mortal Valley", "chinese_title": "凡尘落村",
		"cultivation_rank": "Qi Gathering · 炼气期", "z_start": 560.0, "z_end": 280.0,
		"sky_top": Color("#1c3f78"), "sky_horizon": Color("#ffbe6a"),
		"fog_color": Color("#f0b27c"), "fog_density": 0.0011,
		"sun_color": Color("#ffd7a4"), "sun_intensity": 2.55,
		"hemi_sky": Color("#9fb9dd"), "hemi_ground": Color("#7a5b3c"), "hemi_intensity": 0.95,
		"stream_color_a": Color("#7ef9e0"), "stream_color_b": Color("#f7d87c"),
		"accent": Color("#e8b86d"), "star_visibility": 0.0, "space_mix": 0.0, "sun_elevation": 0.2,
		"subtitle": "Mortals toil beneath Shendaoist shrines at dusk",
		"ground_a": Color("#5a4630"), "ground_b": Color("#b08a58"), "rock_color": Color("#6d5a44"),
		"mist_opacity": 1.0,
	},
	{
		"id": "spiritual", "index": 1, "name": "Spiritual Mountain", "chinese_title": "灵山宗门",
		"cultivation_rank": "Foundation Establishment · 筑基期", "z_start": 280.0, "z_end": 0.0,
		"sky_top": Color("#1e5c80"), "sky_horizon": Color("#f7d6a2"),
		"fog_color": Color("#93c2ae"), "fog_density": 0.0013,
		"sun_color": Color("#fff0d4"), "sun_intensity": 2.25,
		"hemi_sky": Color("#a6ddcb"), "hemi_ground": Color("#3b5747"), "hemi_intensity": 0.92,
		"stream_color_a": Color("#5cffc8"), "stream_color_b": Color("#74d7ff"),
		"accent": Color("#5eead4"), "star_visibility": 0.0, "space_mix": 0.0, "sun_elevation": 0.3,
		"subtitle": "Jade sects drill disciples while Yao prowlers clash at the ridge",
		"ground_a": Color("#2a4038"), "ground_b": Color("#6b8163"), "rock_color": Color("#3a5448"),
		"mist_opacity": 1.0,
	},
	{
		"id": "xuan", "index": 2, "name": "Xuan Abyss & Underworld", "chinese_title": "玄渊黄泉",
		"cultivation_rank": "Golden Core · 金丹期", "z_start": 0.0, "z_end": -280.0,
		"sky_top": Color("#07091c"), "sky_horizon": Color("#4b3f78"),
		"fog_color": Color("#1b1c38"), "fog_density": 0.0024,
		"sun_color": Color("#b9c6ff"), "sun_intensity": 2.0,
		"hemi_sky": Color("#7f86d8"), "hemi_ground": Color("#2e1226"), "hemi_intensity": 0.8,
		"stream_color_a": Color("#7b9cff"), "stream_color_b": Color("#e08cff"),
		"accent": Color("#818cf8"), "star_visibility": 0.68, "space_mix": 0.25, "sun_elevation": 0.16,
		"subtitle": "Xiandao and Modao duel above Yellow Springs and the Abyssal Rift",
		"ground_a": Color("#221d3a"), "ground_b": Color("#473c68"), "rock_color": Color("#2c2648"),
		"mist_opacity": 0.55,
	},
	{
		"id": "immortal", "index": 3, "name": "Shattered Immortal Cosmos", "chinese_title": "太虚残仙",
		"cultivation_rank": "Nascent Soul · 元婴期", "z_start": -280.0, "z_end": -560.0,
		"sky_top": Color("#01020a"), "sky_horizon": Color("#0c1730"),
		"fog_color": Color("#03040b"), "fog_density": 0.00035,
		"sun_color": Color("#cfdcff"), "sun_intensity": 1.2,
		"hemi_sky": Color("#8ea8ff"), "hemi_ground": Color("#3a2650"), "hemi_intensity": 0.62,
		"stream_color_a": Color("#ffe58f"), "stream_color_b": Color("#7af7ff"),
		"accent": Color("#fbbf24"), "star_visibility": 1.0, "space_mix": 1.0, "sun_elevation": 0.42,
		"subtitle": "Ruined palaces adrift in outer space amidst slain Demon Gods",
		"ground_a": Color("#2a2548"), "ground_b": Color("#5a4f86"), "rock_color": Color("#3a3560"),
		"mist_opacity": 0.0,
	},
	{
		"id": "divine", "index": 4, "name": "Divine Apex", "chinese_title": "九霄神庭",
		"cultivation_rank": "Dao Integration · 合道期", "z_start": -560.0, "z_end": -860.0,
		"sky_top": Color("#0b0824"), "sky_horizon": Color("#f6d29c"),
		"fog_color": Color("#6f5f8a"), "fog_density": 0.0012,
		"sun_color": Color("#fff7de"), "sun_intensity": 2.35,
		"hemi_sky": Color("#e8d4ff"), "hemi_ground": Color("#5d4a68"), "hemi_intensity": 0.8,
		"stream_color_a": Color("#fff3b0"), "stream_color_b": Color("#d8a6ff"),
		"accent": Color("#fde68a"), "star_visibility": 0.96, "space_mix": 0.78, "sun_elevation": 0.56,
		"subtitle": "Heavenly colonnade crowning the cosmos, abyss, and mortal dust",
		"ground_a": Color("#4a3c5e"), "ground_b": Color("#b39a86"), "rock_color": Color("#5a4a6a"),
		"mist_opacity": 0.8,
	},
]

const SPUR_TRAILS: Array = [
	{"z": 470.0, "side": -1.0, "length": 26.0, "seed": 0.7},
	{"z": 396.0, "side": 1.0, "length": 30.0, "seed": 1.9},
	{"z": 236.0, "side": -1.0, "length": 24.0, "seed": 3.1},
	{"z": 128.0, "side": 1.0, "length": 30.0, "seed": 4.3},
	{"z": -62.0, "side": 1.0, "length": 26.0, "seed": 5.6},
	{"z": -198.0, "side": -1.0, "length": 28.0, "seed": 6.9},
	{"z": -360.0, "side": 1.0, "length": 24.0, "seed": 8.2},
	{"z": -650.0, "side": -1.0, "length": 26.0, "seed": 9.4},
	{"z": -742.0, "side": 1.0, "length": 24.0, "seed": 10.8},
]

const VIGNETTE_ANCHOR_Z := {
	"mortal": 520.0, "spirit": 272.0, "xuan": -124.0, "immortal": -300.0, "divine": -652.0,
}

const STAGE_PLAN: Array = [
	["mortal-bell-ruin", 8.0], ["mortal-fields", 26.0], ["mortal-sermon", 38.0],
	["spirit-gate-ruin", 8.0], ["spirit-drill", 26.0], ["spirit-yao", 38.0],
	["xuan-gate-ruin", 38.0], ["xuan-standoff", 8.0], ["xuan-ferry", 26.0],
	["immortal-gate-ruin", 8.0], ["immortal-kneel", 26.0], ["immortal-scholar", 38.0],
	["divine-throne-ruin", 8.0], ["divine-sermon", 26.0], ["divine-procession", 38.0],
]

const SKY_HABITATS: Array = [
	{
		"kind": "long", "id": "yunhe-long", "name": "Yunhe Long", "chinese": "云河蛟龙",
		"realm_index": 1, "z_start": 248.0, "z_end": 42.0, "cycle_seconds": 150.0,
		"crossing_seconds": 66.0, "clearance_low": 12.0, "clearance_high": 20.0,
		"sway": 16.0, "segments": 46, "segment_spacing": 1.55, "body_radius": 2.05,
	},
	{
		"kind": "fenghuang", "id": "wutong-fenghuang", "name": "Wutong Fenghuang", "chinese": "梧桐凤凰",
		"realm_index": 0, "grove_z": 430.0, "grove_side": -1.0, "grove_offset": 55.0,
		"perch_height": 10.0, "cycle_seconds": 104.0, "perched_seconds": 30.0,
		"flight_seconds": 48.0, "soar_reach": 40.0, "soar_height": 15.0,
	},
	{
		"kind": "qilin", "id": "qingyan-qilin", "name": "Qingyan Qilin", "chinese": "青岩麒麟",
		"realm_index": 1, "z": 152.0, "side": 1.0, "offset": 34.0, "range_z": 20.0,
		"cycle_seconds": 96.0, "graze_seconds": 40.0,
	},
]

const FENGHUANG_TERRAIN_CLEARANCE := 7.0
const FENGHUANG_NESTING_SECONDS := 12.0

## Finer Fenghuang activity while perched: it settles on the nest just after
## landing, then preens before taking off again.
static func fenghuang_phase_at(def: Dictionary, elapsed: float) -> String:
	var st: Dictionary = fenghuang_state_at(def, elapsed)
	if st["phase"] == "flying":
		return "flying"
	var cycle: float = float(def["cycle_seconds"])
	var ct := fposmod(elapsed, cycle)
	var flight_end: float = float(def["perched_seconds"]) + float(def["flight_seconds"])
	var since_land: float
	if ct < float(def["perched_seconds"]):
		since_land = (cycle - flight_end) + ct
	else:
		since_land = ct - flight_end
	if since_land < FENGHUANG_NESTING_SECONDS:
		return "nesting"
	return "preening"

# Open pockets: places where the pilgrim may leave the 44 m corridor on one side.
# "flat" pockets blend the hillside (or the Xuan chasm) to a gentle floor inside
# the pocket, so a destination can stand there; "floor" is its lateral offset.
const OPEN_POCKETS: Array = [
	{"id": "wutong-grove", "z": 430.0, "side": -1.0, "half_width": 64.0, "z_half": 24.0, "flat": false, "floor": 55.0},
	{"id": "starfall-terrace", "z": 360.0, "side": 1.0, "half_width": 84.0, "z_half": 24.0, "flat": true, "floor": 56.0},
	{"id": "lantern-field", "z": -208.0, "side": -1.0, "half_width": 72.0, "z_half": 22.0, "flat": true, "floor": 46.0},
	{"id": "jade-mirror-garden", "z": 200.0, "side": -1.0, "half_width": 74.0, "z_half": 18.0, "flat": true, "floor": 56.0},
]
const GROVE_DISCOVERY_RADIUS := 13.0
const PLACE_DISCOVERY_RADIUS := 14.0
const GARDEN_PAD_RADIUS := 17.0
const GARDEN_PAD_REACH := 26.0
const GARDEN_GATE_X := 13.0
const GARDEN_GATE_Z := -1.5

const SKY_ISLANDS: Array = [
	{"ox": -37.0, "oy": 34.0, "oz": 32.0, "scale": 1.2, "speed": 0.22, "phase": 0.4},
	{"ox": 42.0, "oy": 48.0, "oz": 8.0, "scale": 0.95, "speed": 0.17, "phase": 2.1},
	{"ox": 14.0, "oy": 60.0, "oz": -18.0, "scale": 0.72, "speed": 0.2, "phase": 4.3},
]

static var VIGNETTE_SPOTS: Array = _build_vignette_spots()
static var STAGE_PADS: Array = _build_stage_pads()
static var RELIC_SECRETS: Array = _build_relics()
static var SPIRIT_UPDRAFTS: Array = _build_updrafts()
## Jade Mirror Garden: a level lotus court west of the Spiritual road (Z 200).
## Declared before CLOUD_PALACE because ground_height_at reads GARDEN.
static var GARDEN: Dictionary = _build_garden_site()
static var CLOUD_PALACE: Dictionary = _build_cloud_palace()
static var PLACES: Array = _build_places()
## Covered spaces the pilgrim can walk into (leaning tower, registry shrine,
## grove grotto). Each site flattens its own floor pad so the inside is level.
static var INTERIOR_SITES: Array = _build_interior_sites()

## Starfall stream & bridge. A rill cut north-south across the lost observatory
## approach (east Mortal pocket, local x -28, world z 360). The stone bridge
## carries the avenue east-west; the stream bed is 3.3 m below the bank.
const BRIDGE_LENGTH := 10.79
const BRIDGE_WIDTH := 3.30
const BRIDGE_HEIGHT := 3.2
const BRIDGE_DECK_MODEL_Y := 2.19
const STREAM_DEPTH := 3.3
const STREAM_FLAT := 1.8
const STREAM_EDGE := 5.3
const STREAM_Z_REACH := 26.0
const STREAM_Z_TAPER := 18.0
const BRIDGE_WING_LEN := 2.8
static var BRIDGE: Dictionary = _build_bridge()


static func open_pocket(id: String) -> Dictionary:
	for p in OPEN_POCKETS:
		if p["id"] == id:
			return p
	return {}


static func pocket_center(id: String) -> Vector3:
	var p: Dictionary = open_pocket(id)
	if p.is_empty():
		return Vector3.ZERO
	var pz: float = float(p["z"])
	var px: float = path_center_x(pz) + float(p["side"]) * float(p.get("floor", float(p["half_width"]) * 0.86))
	return Vector3(px, ground_height_at(px, pz), pz)


static func _build_garden_site() -> Dictionary:
	var gz: float = 200.0
	var gx: float = path_center_x(gz) - 56.0
	return {
		"x": gx, "z": gz, "y": _ground_height_raw(gx, gz),
		"pad_radius": GARDEN_PAD_RADIUS, "pad_reach": GARDEN_PAD_REACH,
		"gate_x": GARDEN_GATE_X, "gate_z": GARDEN_GATE_Z,
	}


static func garden_local(lx: float, ly: float, lz: float) -> Vector3:
	return Vector3(float(GARDEN["x"]) + lx, float(GARDEN["y"]) + ly, float(GARDEN["z"]) + lz)


static func _build_places() -> Array:
	var out: Array = []
	var grove: Vector3 = pocket_center("wutong-grove")
	out.append({
		"id": "wutong-grove", "title": "Wutong Grove", "chinese": "梧桐林",
		"inscription": "The old grove the valley folk leave uncut. The firebird roosts here, and no axe has touched these trees in living memory.",
		"x": grove.x, "z": grove.z, "radius": GROVE_DISCOVERY_RADIUS,
	})
	var terrace: Vector3 = pocket_center("starfall-terrace")
	out.append({
		"id": "starfall-terrace", "title": "Starfall Terrace", "chinese": "坠星台",
		"inscription": "Seven stones ring a bronze gnomon older than any sect. The faces of the guardians were chiselled away, and the sealed door was built to open only from within.",
		"x": terrace.x, "z": terrace.z, "radius": PLACE_DISCOVERY_RADIUS,
	})
	var field: Vector3 = pocket_center("lantern-field")
	out.append({
		"id": "lantern-field", "title": "Lantern Field", "chinese": "灯原",
		"inscription": "Soul lanterns drift above a still pool that mirrors no sky. The ferrymen say each flame keeps one name from sinking into the Yellow Springs.",
		"x": field.x, "z": field.z, "radius": PLACE_DISCOVERY_RADIUS,
	})
	out.append({
		"id": "jade-mirror-garden", "title": "Jade Mirror Garden", "chinese": "玉镜园",
		"inscription": "A sect garden kept for quiet hours. Lotus fills the still pond, a guqin waits under the water pavilion, and disciples say the pool was dug where the Yunhe Long can see its own reflection cross the valley.",
		"x": float(GARDEN["x"]), "z": float(GARDEN["z"]), "radius": 15.0,
	})
	return out


static func get_place(id: String) -> Dictionary:
	for p in PLACES:
		if p["id"] == id:
			return p
	return {}


## X of the Starfall rill centreline at world z (gentle S-curve along Z).
static func stream_center_x(z: float) -> float:
	return path_center_x(360.0) + 56.0 - 28.0 + sin((z - 360.0) * 0.11) * 1.3


## Depth of the stream cut below the pocket floor at (x, z); 0 on the banks.
static func stream_depth_at(x: float, z: float) -> float:
	var dz: float = absf(z - 360.0)
	if dz >= STREAM_Z_REACH:
		return 0.0
	var taper: float = 1.0 - _smooth01((dz - STREAM_Z_TAPER) / (STREAM_Z_REACH - STREAM_Z_TAPER))
	var ds: float = absf(x - stream_center_x(z))
	if ds >= STREAM_EDGE:
		return 0.0
	var t: float = clampf((STREAM_EDGE - ds) / (STREAM_EDGE - STREAM_FLAT), 0.0, 1.0)
	return STREAM_DEPTH * _smooth01(t) * taper


static func _build_bridge() -> Dictionary:
	var bx: float = path_center_x(360.0) + 56.0 - 28.0
	var bz: float = 360.0
	var half: float = BRIDGE_LENGTH * 0.5
	var wy: float = ground_height_at(bx - half, bz)
	var ey: float = ground_height_at(bx + half, bz)
	var deck_y: float = (wy + ey) * 0.5 + 0.05
	var tilt: float = atan2(ey - wy, BRIDGE_LENGTH)
	return {
		"x": bx, "z": bz, "west_y": wy, "east_y": ey,
		"deck_y": deck_y, "tilt": tilt, "yaw": 0.0,
		"base_y": deck_y - BRIDGE_DECK_MODEL_Y,
		"length": BRIDGE_LENGTH, "width": BRIDGE_WIDTH, "height": BRIDGE_HEIGHT,
	}


## Covered interiors: positions are derived from the pocket centres and the
## raw terrain (before floor pads), so the pad sits flush with the ground.
static func _build_interior_sites() -> Array:
	var out: Array = []
	# Leaning tower at Starfall Terrace: east Mortal pocket (floor 56), local (21.5, -9.0).
	var st_pcx: float = path_center_x(360.0) + 56.0
	var tx: float = st_pcx + 21.5
	var tz: float = 360.0 - 9.0
	var ty: float = _ground_height_raw(tx, tz)
	var tyaw: float = atan2(st_pcx - tx, 360.0 - tz)
	out.append({
		"id": "starfall-tower", "title": "The Leaning Tower", "chinese": "斜星塔", "kind": "tower",
		"x": tx, "z": tz, "y": ty, "yaw": tyaw, "door_offset": 2.95,
		"floor_radius": 3.2, "reach": 6.2,
		"note": "A hollow ground room under the leaning observatory shaft, entered from the terrace side.",
	})
	# Registry shrine at Lantern Field: west Xuan pocket (floor 46), local (9.0, -17.0).
	var lf_pcx: float = path_center_x(-208.0) - 46.0
	var sx: float = lf_pcx + 9.0
	var sz: float = -208.0 - 17.0
	out.append({
		"id": "lantern-shrine", "title": "Registry Shrine", "chinese": "灯籍祠", "kind": "shrine",
		"x": sx, "z": sz, "y": _ground_height_raw(sx, sz), "yaw": 0.0, "door_offset": 2.7,
		"floor_radius": 6.4, "reach": 9.2,
		"note": "A roofed wayside hall beside the soul-lantern pool, open at the front.",
	})
	# Grove grotto at Wutong Grove: west Mortal pocket (floor 55), local (-4.0, -11.0).
	var wg_pcx: float = path_center_x(430.0) - 55.0
	var gx: float = wg_pcx - 4.0
	var gz: float = 430.0 - 11.0
	out.append({
		"id": "wutong-grotto", "title": "Grove Grotto", "chinese": "梧桐洞", "kind": "grotto",
		"x": gx, "z": gz, "y": _ground_height_raw(gx, gz), "yaw": 0.0, "door_offset": 3.3,
		"floor_radius": 5.4, "reach": 8.2,
		"note": "A rock-hewn cave chamber at the back of the wutong grove.",
	})
	return out


static func get_interior(id: String) -> Dictionary:
	for s in INTERIOR_SITES:
		if s["id"] == id:
			return s
	return {}


static func interior_ids() -> Array:
	var out: Array = []
	for s in INTERIOR_SITES:
		out.append(String(s["id"]))
	return out

## Extra solid scenery that is built procedurally in WorldBuild (not through _prop).
## Positions are offsets from the pocket centre at build time.
const PROP_SITES: Array = [
	# Mortal Valley: a courtyard compound and tea house on the east bank, stone
	# lanterns along the village road, and lantern clusters under the paifang.
	{"id": "mortal-courtyard", "model": "chinese-courtyard-house", "z": 480.0, "dx": 27.5, "height": 6.8, "rot": -90.0, "shadow": true},
	{"id": "mortal-teahouse", "model": "tea-house", "z": 462.0, "dx": 18.5, "height": 6.2, "rot": -90.0, "shadow": true},
	{"id": "mortal-lantern-gate", "model": "hanging-lantern-cluster", "z": 526.0, "dx": 0.0, "height": 2.4, "rot": 0.0, "y_off": 6.2},
	{"id": "mortal-lantern-tea", "model": "hanging-lantern-cluster", "z": 462.0, "dx": 11.4, "height": 2.1, "rot": 40.0, "y_off": 4.1},
	{"id": "mortal-stone-1", "model": "stone-lantern", "z": 538.0, "dx": 8.8, "height": 2.4, "rot": 20.0, "light": true},
	{"id": "mortal-stone-2", "model": "stone-lantern", "z": 498.0, "dx": -8.8, "height": 2.4, "rot": -15.0, "light": true},
	{"id": "mortal-stone-3", "model": "stone-lantern", "z": 470.0, "dx": 8.8, "height": 2.4, "rot": 30.0},
	{"id": "mortal-stone-4", "model": "stone-lantern", "z": 446.0, "dx": -8.8, "height": 2.4, "rot": 10.0, "light": true},
	{"id": "mortal-stone-5", "model": "stone-lantern", "z": 412.0, "dx": 8.8, "height": 2.4, "rot": -25.0},
	# Stone pagoda lanterns guarding the Starfall approach avenue.
	{"id": "mortal-starfall-lantern-a", "model": "stone-pagoda-lantern", "z": 357.8, "dx": 15.5, "height": 3.0, "rot": 12.0, "light": true},
	{"id": "mortal-starfall-lantern-b", "model": "stone-pagoda-lantern", "z": 362.2, "dx": 15.5, "height": 3.0, "rot": -18.0, "light": true},
	# Spiritual Mountain: bamboo stands on both flanks of the sect road, stone
	# lanterns by the Jade Sect halls, a lantern cluster at the wayside pavilion.
	{"id": "spirit-bamboo-1", "model": "bamboo-grove-cluster", "z": 250.0, "dx": -15.0, "height": 8.4, "rot": 10.0},
	{"id": "spirit-bamboo-2", "model": "bamboo-grove-cluster", "z": 224.0, "dx": -16.5, "height": 9.2, "rot": 70.0},
	{"id": "spirit-bamboo-3", "model": "bamboo-grove-cluster", "z": 196.0, "dx": 15.0, "height": 8.0, "rot": 140.0},
	{"id": "spirit-bamboo-4", "model": "bamboo-grove-cluster", "z": 170.0, "dx": -17.0, "height": 9.0, "rot": 200.0},
	{"id": "spirit-bamboo-5", "model": "bamboo-grove-cluster", "z": 118.0, "dx": 16.5, "height": 8.6, "rot": 260.0},
	{"id": "spirit-bamboo-6", "model": "bamboo-grove-cluster", "z": 88.0, "dx": -15.5, "height": 8.2, "rot": 310.0},
	{"id": "spirit-bamboo-7", "model": "bamboo-grove-cluster", "z": 46.0, "dx": 16.0, "height": 8.8, "rot": 40.0},
	{"id": "spirit-bamboo-8", "model": "bamboo-grove-cluster", "z": 18.0, "dx": -15.0, "height": 8.0, "rot": 95.0},
	{"id": "spirit-stone-1", "model": "stone-pagoda-lantern", "z": 163.0, "dx": -14.5, "height": 3.1, "rot": 25.0, "light": true},
	{"id": "spirit-stone-2", "model": "stone-pagoda-lantern", "z": 89.0, "dx": 18.0, "height": 3.1, "rot": -20.0, "light": true},
	{"id": "spirit-stone-3", "model": "stone-pagoda-lantern", "z": 32.0, "dx": -15.5, "height": 3.1, "rot": 15.0},
	{"id": "spirit-lantern-pavilion", "model": "hanging-lantern-cluster", "z": 236.0, "dx": 19.0, "height": 2.0, "rot": 0.0, "y_off": 3.7},
	# Xuan Abyss: pagoda lanterns flank the causeway to the Lantern Field, and a
	# lantern cluster hangs before the Registry Shrine.
	{"id": "xuan-stone-1", "model": "stone-pagoda-lantern", "z": -204.8, "dx": -26.0, "height": 3.2, "rot": 10.0, "light": true},
	{"id": "xuan-stone-2", "model": "stone-pagoda-lantern", "z": -211.2, "dx": -26.0, "height": 3.2, "rot": -30.0, "light": true},
	{"id": "xuan-shrine-lantern", "model": "hanging-lantern-cluster", "z": -222.8, "dx": -37.0, "height": 1.8, "rot": 0.0, "y_off": 1.8},
	# Divine Apex: pagoda lanterns line the processional way and lantern clusters
	# hang above the gate passage.
	{"id": "divine-stone-1", "model": "stone-pagoda-lantern", "z": -615.0, "dx": 10.5, "height": 3.4, "rot": 12.0, "light": true},
	{"id": "divine-stone-2", "model": "stone-pagoda-lantern", "z": -615.0, "dx": -10.5, "height": 3.4, "rot": -12.0, "light": true},
	{"id": "divine-stone-3", "model": "stone-pagoda-lantern", "z": -585.0, "dx": 10.5, "height": 3.4, "rot": 20.0},
	{"id": "divine-stone-4", "model": "stone-pagoda-lantern", "z": -585.0, "dx": -10.5, "height": 3.4, "rot": -20.0},
	{"id": "divine-gate-lantern-a", "model": "hanging-lantern-cluster", "z": -634.0, "dx": 3.8, "height": 2.6, "rot": 0.0, "y_off": 9.5},
	{"id": "divine-gate-lantern-b", "model": "hanging-lantern-cluster", "z": -634.0, "dx": -3.8, "height": 2.6, "rot": 20.0, "y_off": 9.5},
]

static func prop_site_pos(site: Dictionary) -> Vector3:
	var z: float = float(site["z"])
	var x: float = path_center_x(z) + float(site["dx"])
	var y: float = ground_height_at(x, z) + float(site.get("y_off", 0.0))
	return Vector3(x, y, z)

## Radius kept clear of scatter trees and spires around a new prop site.
static func prop_site_clearance(site: Dictionary) -> float:
	var model := String(site["model"])
	if model.contains("house") or model.contains("tea-house"):
		return 11.0
	if model == "bamboo-grove-cluster":
		return 4.5
	return 3.0

## Solid shapes for a placed prop, in world space. Gateways and open pavilions
## get separate posts so the pilgrim can walk through / under them.
static func prop_colliders(model: String, height: float, pos: Vector3, rot_deg: float, opts: Dictionary = {}) -> Array:
	var out: Array = []
	if bool(opts.get("no_collider", false)):
		return out
	var yaw := deg_to_rad(rot_deg)
	var basis := Basis(Vector3.UP, yaw)
	match model:
		"hanging-lantern-cluster", "wish-sky-lantern", "peacock", "koi-fish", "red-crowned-crane", "chinese-dragon":
			return out
		"chinese-paifang-archway":
			var w := height * 1.38
			var post_w := w * 0.14
			for sx in [-1.0, 1.0]:
				out.append({"shape": "box", "pos": pos + basis * Vector3(sx * (w * 0.2 + post_w * 0.5), height * 0.3, 0.0), "size": Vector3(post_w, height * 0.62, height * 0.16), "yaw": yaw})
			return out
		"forbidden-city-gate":
			var w2 := height * 2.17
			for sx in [-1.0, 1.0]:
				out.append({"shape": "box", "pos": pos + basis * Vector3(sx * w2 * 0.24, height * 0.32, 0.0), "size": Vector3(w2 * 0.28, height * 0.64, height * 0.95), "yaw": yaw})
			return out
		"chinese-garden-pavilion":
			var w3 := height * 1.04
			var d3 := height * 0.94
			for sx in [-1.0, 1.0]:
				for sz in [-1.0, 1.0]:
					out.append({"shape": "cyl", "pos": pos + basis * Vector3(sx * w3 * 0.3, height * 0.3, sz * d3 * 0.3), "radius": height * 0.045, "height": height * 0.6})
			return out
		"cherry-blossom-tree", "pine-tree":
			out.append({"shape": "cyl", "pos": pos + Vector3(0, height * 0.24, 0), "radius": height * 0.055, "height": height * 0.48})
			return out
		"iron-lantern":
			out.append({"shape": "cyl", "pos": pos + Vector3(0, height * 0.23, 0), "radius": height * 0.13, "height": height * 0.46})
			return out
		"stone-lantern":
			out.append({"shape": "cyl", "pos": pos + Vector3(0, height * 0.3, 0), "radius": height * 0.22, "height": height * 0.6})
			return out
		"stone-pagoda-lantern":
			out.append({"shape": "cyl", "pos": pos + Vector3(0, height * 0.33, 0), "radius": height * 0.25, "height": height * 0.66})
			return out
		"bamboo-grove-cluster":
			out.append({"shape": "cyl", "pos": pos + Vector3(0, height * 0.3, 0), "radius": height * 0.17, "height": height * 0.6})
			return out
		"terracotta-warrior-statue":
			out.append({"shape": "cyl", "pos": pos + Vector3(0, height * 0.42, 0), "radius": height * 0.17, "height": height * 0.84})
			return out
		"chinese-pagoda":
			out.append({"shape": "cyl", "pos": pos + Vector3(0, height * 0.35, 0), "radius": height * 0.17, "height": height * 0.7})
			return out
		"big-wild-goose-pagoda":
			out.append({"shape": "cyl", "pos": pos + Vector3(0, height * 0.36, 0), "radius": height * 0.27, "height": height * 0.72})
			return out
		"temple-of-heaven":
			out.append({"shape": "cyl", "pos": pos + Vector3(0, height * 0.37, 0), "radius": height * 0.44, "height": height * 0.74})
			return out
		"chinese-courtyard-house":
			out.append({"shape": "box", "pos": pos + Vector3(0, height * 0.379, 0), "size": Vector3(height * 2.22, height * 0.758, height * 2.22), "yaw": yaw})
			return out
		"tea-house":
			out.append({"shape": "box", "pos": pos + Vector3(0, height * 0.36, 0), "size": Vector3(height * 1.28, height * 0.72, height * 1.52), "yaw": yaw})
			return out
		"ancient-chinese-house":
			out.append({"shape": "box", "pos": pos + Vector3(0, height * 0.36, 0), "size": Vector3(height * 1.12, height * 0.72, height * 0.85), "yaw": yaw})
			return out
		"chinese-temple-pavilion":
			out.append({"shape": "box", "pos": pos + Vector3(0, height * 0.36, 0), "size": Vector3(height * 0.8, height * 0.72, height * 0.66), "yaw": yaw})
			return out
		"chinese-buddhist-temple":
			out.append({"shape": "box", "pos": pos + Vector3(0, height * 0.36, 0), "size": Vector3(height * 0.9, height * 0.72, height * 0.65), "yaw": yaw})
			return out
		"chinese-palace-hall":
			out.append({"shape": "box", "pos": pos + Vector3(0, height * 0.37, 0), "size": Vector3(height * 1.22, height * 0.74, height * 1.25), "yaw": yaw})
			return out
		"great-wall-section":
			out.append({"shape": "box", "pos": pos + Vector3(0, height * 0.36, 0), "size": Vector3(height * 0.85, height * 0.72, height * 0.85), "yaw": yaw})
			return out
		"bridge":
			out.append({"shape": "box", "pos": pos + Vector3(0, height * 0.2, 0), "size": Vector3(height * 2.8, height * 0.4, height * 0.85), "yaw": yaw})
			return out
	out.append({"shape": "cyl", "pos": pos + Vector3(0, height * 0.3, 0), "radius": height * 0.16, "height": height * 0.6})
	return out

static func _site_point(site: Dictionary, lx: float, ly: float, lz: float) -> Vector3:
	var yaw: float = float(site.get("yaw", 0.0))
	return Vector3(float(site["x"]), float(site["y"]), float(site["z"])) + Basis(Vector3.UP, yaw) * Vector3(lx, ly, lz)

## Solid walls and furniture of the three covered interiors, matching the
## geometry built in WorldBuild._interiors. Doorways stay open.
static func interior_colliders() -> Array:
	var out: Array = []
	for site in INTERIOR_SITES:
		var yaw: float = float(site.get("yaw", 0.0))
		var sy: float = float(site["y"])
		match String(site["kind"]):
			"tower":
				var n := 22
				var r := 2.78
				for k in n:
					if k == 0 or k == 1 or k == n - 1:
						continue
					var a: float = TAU * float(k) / float(n)
					var c := Vector3(float(site["x"]), sy + 2.9, float(site["z"])) + Basis(Vector3.UP, yaw) * Vector3(sin(a) * r, 0.0, cos(a) * r)
					out.append({"shape": "box", "pos": c, "size": Vector3(0.94, 5.8, 0.72), "yaw": yaw + a})
				for sx in [-1.0, 1.0]:
					var jc := Vector3(float(site["x"]), sy + 1.6, float(site["z"])) + Basis(Vector3.UP, yaw) * Vector3(sx * 1.32, 0.0, 2.82)
					out.append({"shape": "box", "pos": jc, "size": Vector3(0.55, 3.2, 0.95), "yaw": yaw})
				# Lintel above the doorway: jumping at the door does not pass through it.
				var lintel := Vector3(float(site["x"]), sy + 4.3, float(site["z"])) + Basis(Vector3.UP, yaw) * Vector3(0.0, 0.0, 2.82)
				out.append({"shape": "box", "pos": lintel, "size": Vector3(3.6, 1.2, 1.05), "yaw": yaw})
				var ped := _site_point(site, 0.0, 0.48, -0.25)
				ped.y = sy + 0.48
				out.append({"shape": "cyl", "pos": ped, "radius": 0.9, "height": 0.96})
				# Spiral stair blocks the lower wall band.
				for i in 9:
					var a3: float = deg_to_rad(108.0 + float(i) * 13.5)
					var st := _site_point(site, sin(a3) * 1.92, 0.13 + 0.26 * float(i), cos(a3) * 1.92)
					st.y = sy + 0.13 + 0.26 * float(i)
					out.append({"shape": "box", "pos": st, "size": Vector3(0.85, 0.26, 1.04), "yaw": yaw + a3})
			"shrine":
				out.append({"shape": "box", "pos": _site_point(site, 0.0, 1.75, -2.86), "size": Vector3(6.9, 3.4, 0.36), "yaw": yaw})
				for sx in [-1.0, 1.0]:
					out.append({"shape": "box", "pos": _site_point(site, sx * 3.17, 1.75, -0.06), "size": Vector3(0.36, 3.4, 5.7), "yaw": yaw})
					for sz in [-1.0, 1.0]:
						out.append({"shape": "cyl", "pos": _site_point(site, sx * 3.0, 1.8, -2.3 if sz < 0.0 else 2.3), "radius": 0.3, "height": 3.2})
				out.append({"shape": "box", "pos": _site_point(site, 0.0, 0.48, -2.0), "size": Vector3(3.3, 0.86, 0.95), "yaw": yaw})
				out.append({"shape": "box", "pos": _site_point(site, 0.0, 1.8, -2.05), "size": Vector3(1.05, 1.75, 0.28), "yaw": yaw})
				out.append({"shape": "box", "pos": _site_point(site, 0.0, 0.32, -1.25), "size": Vector3(1.5, 0.55, 0.65), "yaw": yaw})
				out.append({"shape": "cyl", "pos": _site_point(site, 0.0, 0.3, 0.45), "radius": 0.3, "height": 0.6})
				out.append({"shape": "cyl", "pos": _site_point(site, 0.0, 0.14, -0.75), "radius": 0.55, "height": 0.22})
			"grotto":
				out.append({"shape": "box", "pos": _site_point(site, 0.0, 1.8, -3.65), "size": Vector3(6.0, 3.6, 0.7), "yaw": yaw})
				for sx in [-1.0, 1.0]:
					out.append({"shape": "box", "pos": _site_point(site, sx * 2.95, 1.8, -0.4), "size": Vector3(0.7, 3.6, 6.8), "yaw": yaw})
					out.append({"shape": "box", "pos": _site_point(site, sx * 2.05, 1.8, 2.55), "size": Vector3(1.9, 3.6, 0.7), "yaw": yaw})
					out.append({"shape": "box", "pos": _site_point(site, sx * 1.65, 1.45, 3.05), "size": Vector3(0.8, 2.9, 0.9), "yaw": yaw})
				out.append({"shape": "box", "pos": _site_point(site, 0.0, 0.42, -2.75), "size": Vector3(1.7, 0.72, 0.95), "yaw": yaw})
	return out

## Physics shapes for the Starfall stream bridge: the deck is a ground-layer
## box (so the ground ray stands the pilgrim on it), the railings and the four
## approach wing walls are wall-layer boxes. Doorway gaps at both ends stay open.
static func bridge_colliders() -> Array:
	var out: Array = []
	var b: Dictionary = BRIDGE
	var bx: float = float(b["x"])
	var bz: float = float(b["z"])
	var dy: float = float(b["deck_y"])
	var tilt: float = float(b["tilt"])
	var euler := Vector3(0.0, 0.0, tilt)
	var basis := Basis.from_euler(euler)
	# Deck: 11.2 m long so it overlaps both banks, 1.9 m wide, top at deck level.
	out.append({"shape": "box", "pos": Vector3(bx, dy - 0.25, bz), "size": Vector3(11.2, 0.5, 1.9), "yaw": 0.0, "euler": euler, "layer": 2})
	# Side railings: keep the pilgrim in the lane and off the stream.
	for s in [-1.0, 1.0]:
		var wp: Vector3 = Vector3(bx, dy, bz) + basis * Vector3(0.0, 0.6, s * 1.09)
		out.append({"shape": "box", "pos": wp, "size": Vector3(11.2, 1.2, 0.22), "yaw": 0.0, "euler": euler, "layer": 1})
	# Approach wing walls on both banks: funnel the avenue onto the deck.
	for sx in [-1.0, 1.0]:
		for sz in [-1.0, 1.0]:
			var end_y: float = dy + sx * 5.4 * tan(tilt)
			var wx: float = bx + sx * (5.35 + BRIDGE_WING_LEN * 0.5)
			var wz: float = bz + sz * 1.17
			out.append({"shape": "box", "pos": Vector3(wx, end_y + 0.4, wz), "size": Vector3(BRIDGE_WING_LEN + 0.3, 1.0, 0.36), "yaw": 0.0, "euler": euler, "layer": 1})
	return out


## Invisible physics fence along the walkable corridor and the world ends.
## The soft clamp in SimState stays as a fallback, but even without it the
## pilgrim capsule cannot leave the map edge or step into the void.
static func boundary_colliders() -> Array:
	var out: Array = []
	var z: float = WORLD_Z_MAX - 2.0
	while z > WORLD_Z_MIN + 4.0:
		var z0: float = z
		var z1: float = maxf(WORLD_Z_MIN + 4.0, z - 8.0)
		var zm: float = (z0 + z1) * 0.5
		for side in [-1.0, 1.0]:
			# Follow the edge curve: the inner face runs through both edge points,
			# and the 36 m thick mass extends outward from there.
			var x0: float = path_center_x(z0) + side * (corridor_limit(z0, side) + 0.05)
			var x1: float = path_center_x(z1) + side * (corridor_limit(z1, side) + 0.05)
			var yaw: float = atan2(x1 - x0, z1 - z0)
			var mid := Vector3((x0 + x1) * 0.5, base_elevation_at_z(zm) - 5.0, zm)
			var outward: Vector3 = -side * Basis(Vector3.UP, yaw).x
			out.append({"shape": "box", "pos": mid + outward * 18.0, "size": Vector3(36.0, 90.0, 10.0), "yaw": yaw})
		z -= 8.0
	# z end walls: solid outward masses behind both ends of the road.
	out.append({"shape": "box", "pos": Vector3(path_center_x(WORLD_Z_MAX), base_elevation_at_z(WORLD_Z_MAX) - 5.0, WORLD_Z_MAX + 8.05), "size": Vector3(360.0, 120.0, 20.0), "yaw": 0.0})
	out.append({"shape": "box", "pos": Vector3(path_center_x(WORLD_Z_MIN), base_elevation_at_z(WORLD_Z_MIN) - 5.0, WORLD_Z_MIN - 6.05), "size": Vector3(360.0, 120.0, 20.0), "yaw": 0.0})
	return out


## Solid pool rim at Lantern Field and standing stones at Starfall Terrace.
static func pocket_colliders() -> Array:
	var out: Array = []
	var lf: Vector3 = pocket_center("lantern-field")
	out.append({"shape": "cyl", "pos": lf + Vector3(0, 0.35, 0), "radius": 12.9, "height": 0.6})
	var st: Vector3 = pocket_center("starfall-terrace")
	for k in 7:
		var ang: float = float(k) / 7.0 * TAU + 0.25
		var px: float = cos(ang) * 15.5
		var pz: float = sin(ang) * 15.5
		if k == 2:
			out.append({"shape": "box", "pos": st + Vector3(px * 0.9, 0.55, pz * 0.9), "size": Vector3(2.2, 1.3, 7.6), "yaw": -ang + 0.6})
		else:
			var hh: float = 4.6 + float((k * 5) % 4) * 0.55
			out.append({"shape": "box", "pos": st + Vector3(px, hh * 0.5, pz), "size": Vector3(2.6, hh, 1.5), "yaw": -ang + PI * 0.5})
	return out


## Solid garden structures: lotus pond rim, pavilion and bridge footprints,
## garden walls with a passable moon gate, trees, stones, lanterns, benches and
## the incense burner. Local coordinates share the WorldBuild._build_garden
## garden root (world X east toward the road, +Z south).
static func garden_colliders() -> Array:
	var out: Array = []
	# Lotus pond: one low box rim keeps the pilgrim on the paving.
	out.append({"shape": "box", "pos": garden_local(3.5, 0.42, -2.0), "size": Vector3(8.15, 0.84, 8.15), "yaw": 0.0})
	# Water pavilion deck and arched bridge are scenery: solid footprints.
	out.append({"shape": "box", "pos": garden_local(2.0, 0.9, -1.0), "size": Vector3(5.6, 1.8, 5.6), "yaw": 0.0})
	out.append({"shape": "box", "pos": garden_local(6.5, 0.9, -2.0), "size": Vector3(2.8, 1.8, 8.4), "yaw": 0.0})
	# Pieces inside the lotus-pond-pavilion scene.
	out.append({"shape": "cyl", "pos": garden_local(1.5, 1.15, -7.5), "radius": 1.35, "height": 2.2})
	out.append({"shape": "cyl", "pos": garden_local(-3.5, 1.6, -8.0), "radius": 0.75, "height": 3.0})
	out.append({"shape": "cyl", "pos": garden_local(3.5, 1.1, 4.5), "radius": 0.28, "height": 2.2})
	out.append({"shape": "box", "pos": garden_local(-0.5, 0.3, 4.8), "size": Vector3(0.62, 0.6, 1.86), "yaw": 0.0})
	out.append({"shape": "cyl", "pos": garden_local(-4.5, 1.3, 5.0), "radius": 0.32, "height": 2.6})
	# Garden wall along the road side (east, local x = 13): moon gate bay flanked
	# by one straight wall bay each side. The circular opening stays clear.
	var gx: float = float(GARDEN["gate_x"])
	var gz: float = float(GARDEN["gate_z"])
	out.append({"shape": "box", "pos": garden_local(gx, 1.8, gz - 1.625), "size": Vector3(0.66, 3.6, 0.85), "yaw": 0.0})
	out.append({"shape": "box", "pos": garden_local(gx, 1.8, gz + 1.625), "size": Vector3(0.66, 3.6, 0.85), "yaw": 0.0})
	out.append({"shape": "box", "pos": garden_local(gx, 1.4, gz - 4.1), "size": Vector3(0.66, 2.8, 4.1), "yaw": 0.0})
	out.append({"shape": "box", "pos": garden_local(gx, 1.4, gz + 4.1), "size": Vector3(0.66, 2.8, 4.1), "yaw": 0.0})
	# Extra garden props placed in WorldBuild._build_garden.
	# Standing garden lanterns (gate and court corners).
	for lp in [[14.5, -4.4], [14.5, 1.4], [-9.2, -5.6], [4.6, 8.2]]:
		out.append({"shape": "cyl", "pos": garden_local(float(lp[0]), 1.25, float(lp[1])), "radius": 0.3, "height": 2.4})
	# Plum trees, bamboo clumps, scholar stones and a second rockery.
	for tp in [[-11.0, -5.0], [3.5, 10.6]]:
		out.append({"shape": "cyl", "pos": garden_local(float(tp[0]), 1.3, float(tp[1])), "radius": 0.35, "height": 2.6})
	for bp in [[-10.6, -8.6], [11.0, 8.4]]:
		out.append({"shape": "cyl", "pos": garden_local(float(bp[0]), 1.6, float(bp[1])), "radius": 0.72, "height": 3.0})
	for sp in [[-7.4, 8.4], [9.6, 6.4]]:
		out.append({"shape": "cyl", "pos": garden_local(float(sp[0]), 0.95, float(sp[1])), "radius": 0.55, "height": 1.9})
	out.append({"shape": "cyl", "pos": garden_local(10.3, 1.2, 7.2), "radius": 1.25, "height": 2.2})
	out.append({"shape": "box", "pos": garden_local(0.8, 0.3, 9.0), "size": Vector3(1.86, 0.6, 0.62), "yaw": 0.0})
	# Incense burner, bonsai pots and the small koi basin.
	out.append({"shape": "cyl", "pos": garden_local(7.2, 0.55, 6.4), "radius": 0.5, "height": 1.05})
	for bp2 in [[-7.0, 6.6], [8.3, 8.4]]:
		out.append({"shape": "cyl", "pos": garden_local(float(bp2[0]), 0.35, float(bp2[1])), "radius": 0.34, "height": 0.7})
	out.append({"shape": "cyl", "pos": garden_local(10.9, 0.3, 3.6), "radius": 0.9, "height": 0.55})
	return out

# ---------------------------------------------------------------------------
# Construction helpers
# ---------------------------------------------------------------------------

static func _build_vignette_spots() -> Array:
	var out: Array = []
	for entry in STAGE_PLAN:
		var id: String = entry[0]
		var prefix := id.split("-")[0]
		var anchor_z: float = VIGNETTE_ANCHOR_Z.get(prefix, 0.0)
		var angle := deg_to_rad(float(entry[1]))
		out.append({
			"id": id, "z": anchor_z + CAMERA_DIST - 22.0, "side": 1.0,
			"offset": absf(tan(angle) * 22.0), "radius": 40.0,
		})
	return out

static func vignette_anchor_x(spot_id: String, fallback_z: float) -> float:
	var prefix := spot_id.split("-")[0]
	var anchor_z: float = VIGNETTE_ANCHOR_Z.get(prefix, fallback_z)
	return path_center_x(anchor_z)

static func _build_stage_pads() -> Array:
	var out: Array = []
	for s in VIGNETTE_SPOTS:
		var prefix: String = String(s["id"]).split("-")[0]
		var anchor_z: float = VIGNETTE_ANCHOR_Z.get(prefix, s["z"])
		out.append({
			"x": vignette_anchor_x(s["id"], s["z"]) + float(s["side"]) * float(s["offset"]),
			"z": s["z"],
			"y": base_elevation_at_z(anchor_z) + 0.05,
		})
	return out

static func _build_relics() -> Array:
	return [
		{"id": "mortal-hearth", "realm_index": 0, "title": "Shendao Incense Altar",
			"inscription": "Villagers tend the harvest lanterns and bow to the Shendaoist herald, trading mortal grain for a spark of peaceful longevity.",
			"x": path_center_x(524.0) - 9.5, "z": 524.0},
		{"id": "mortal-spear", "realm_index": 0, "title": "Broken Plough & Spear",
			"inscription": "When spiritual qi first surged through this valley, iron ploughs rusted beside ancient spears—reminding farmers of an older war.",
			"x": path_center_x(420.0) + 10.5, "z": 420.0},
		{"id": "mortal-stele", "realm_index": 0, "title": "Shendaoist Wayfarer Stele",
			"inscription": "To step from Qi Gathering to Foundation Establishment, shed earthly haste; every lantern above marks a sect elder who walked before.",
			"x": path_center_x(322.0) - 8.5, "z": 322.0},
		{"id": "spiritual-slip", "realm_index": 1, "title": "Outer Gate Sword Manual",
			"inscription": "Three thousand Jade Sect disciples drill in unison beneath the bamboo canopy, honing sword-qi before the mountain beasts descend.",
			"x": path_center_x(236.0) + 10.0, "z": 236.0},
		{"id": "spiritual-array", "realm_index": 1, "title": "Yao-Bane Boundary Array",
			"inscription": "Ancient Yao spirit-beasts surge from the untamed peaks; sect cultivators hold the jade formations day and night to guard the pass.",
			"x": path_center_x(142.0) - 11.2, "z": 142.0},
		{"id": "spiritual-spring", "realm_index": 1, "title": "Nine-Turn Core Basin",
			"inscription": "Pure mountain qi condenses here to temper the Golden Core, before the road plunges toward the Xuan Abyss.",
			"x": path_center_x(48.0) + 9.5, "z": 48.0},
		{"id": "xuan-hilt", "realm_index": 2, "title": "Sword-Tomb of the Two Paths",
			"inscription": "For ten millennia Xiandaoists and Modaoists bled across these obsidian ridges; their fallen banners still crackle with rival qi.",
			"x": path_center_x(-46.0) - 10.5, "z": -46.0},
		{"id": "xuan-tome", "realm_index": 2, "title": "Ledger of the Yellow Springs",
			"inscription": "Peer past the eastern cliff: the River of Yellow Springs winds beneath Naihe Bridge, ferrying unquiet souls across the Underworld.",
			"x": path_center_x(-140.0) + 11.0, "z": -140.0},
		{"id": "xuan-dial", "realm_index": 2, "title": "Seal of the Abyssal Maw",
			"inscription": "Below the western chasm yawns the Demon Abyss—cracked open when a fallen star pierced the world and shattered the sky ladder.",
			"x": path_center_x(-236.0) - 9.5, "z": -236.0},
		{"id": "immortal-sandal", "realm_index": 3, "title": "Record of the Shattered Heavens",
			"inscription": "The Immortal Realm was never a gentle cloudscape—it was a continent of jade palaces torn apart in outer space during the Godfall War.",
			"x": path_center_x(-332.0) + 10.5, "z": -332.0},
		{"id": "immortal-bell", "realm_index": 3, "title": "Eulogy of the Nine Sovereigns",
			"inscription": "When Outer Demon Gods breached the astral dome, Nine Immortal Emperors shattered their own Nascent Souls to sever the titan corpses in void.",
			"x": path_center_x(-424.0) - 10.8, "z": -424.0},
		{"id": "immortal-lotus", "realm_index": 3, "title": "Spear-Bone of the Void Demon",
			"inscription": "Look into the starfield: those drifting titan skulls and severed obsidian ribs still leak cold abyssal fire into the broken palaces.",
			"x": path_center_x(-514.0) + 10.0, "z": -514.0},
		{"id": "divine-crown", "realm_index": 4, "title": "Crown of the First Sovereign",
			"inscription": "Above Mortal Dust, Spirit Sects, Underworld Springs, and Astral Ruins stands the Divine Court—waiting for one who comprehends all five.",
			"x": path_center_x(-628.0) - 10.5, "z": -628.0},
		{"id": "divine-chart", "realm_index": 4, "title": "Astrolabe of the Three Realms",
			"inscription": "Heaven, Abyss, and Yellow Springs turn upon one wheel; neither Xian nor Mo alone could mend the sky without balance.",
			"x": path_center_x(-720.0) + 10.5, "z": -720.0},
		{"id": "divine-heart", "realm_index": 4, "title": "Heart of the Eternal Soulstream",
			"inscription": "From Qi Gathering to Dao Integration, every soul that walked this pilgrimage became a star guiding those still climbing below.",
			"x": path_center_x(-805.0), "z": -805.0},
	]

static func _build_updrafts() -> Array:
	return [
		{"id": "upd-1", "realm_index": 1, "x": path_center_x(215.0), "z": 215.0, "radius": 5.0, "height": 18.0, "lift_accel": 24.0},
		{"id": "upd-2", "realm_index": 1, "x": path_center_x(122.0) + 1.0, "z": 122.0, "radius": 5.2, "height": 19.0, "lift_accel": 25.0},
		{"id": "upd-3", "realm_index": 1, "x": path_center_x(28.0) - 1.0, "z": 28.0, "radius": 5.5, "height": 20.0, "lift_accel": 26.0},
		{"id": "upd-4", "realm_index": 2, "x": path_center_x(-78.0) + 1.2, "z": -78.0, "radius": 5.5, "height": 22.0, "lift_accel": 27.0},
		{"id": "upd-5", "realm_index": 2, "x": path_center_x(-175.0) - 1.0, "z": -175.0, "radius": 5.5, "height": 22.0, "lift_accel": 27.0},
		{"id": "upd-6", "realm_index": 2, "x": path_center_x(-268.0), "z": -268.0, "radius": 6.0, "height": 24.0, "lift_accel": 28.0},
		{"id": "upd-7", "realm_index": 3, "x": path_center_x(-322.0), "z": -322.0, "radius": 6.0, "height": 24.0, "lift_accel": 28.0},
		{"id": "upd-8", "realm_index": 3, "x": path_center_x(-392.0) + 1.0, "z": -392.0, "radius": 6.0, "height": 25.0, "lift_accel": 29.0},
		{"id": "upd-9", "realm_index": 3, "x": path_center_x(-468.0) - 1.0, "z": -468.0, "radius": 6.0, "height": 25.0, "lift_accel": 29.0},
		{"id": "upd-10", "realm_index": 3, "x": path_center_x(-548.0), "z": -548.0, "radius": 6.5, "height": 26.0, "lift_accel": 30.0},
		{"id": "upd-11", "realm_index": 4, "x": path_center_x(-660.0), "z": -660.0, "radius": 6.5, "height": 26.0, "lift_accel": 30.0},
		{"id": "upd-12", "realm_index": 4, "x": path_center_x(-760.0), "z": -760.0, "radius": 6.5, "height": 26.0, "lift_accel": 30.0},
	]

static func _build_cloud_palace() -> Dictionary:
	var px := path_center_x(CLOUD_PALACE_Z) + CLOUD_PALACE_OFFSET
	var ground := ground_height_at(px, CLOUD_PALACE_Z)
	return {
		"x": px, "z": CLOUD_PALACE_Z, "ground_y": ground,
		"peak_height": CLOUD_PALACE_PEAK_HEIGHT, "summit_y": ground + CLOUD_PALACE_PEAK_HEIGHT,
		"offset_from_path": CLOUD_PALACE_OFFSET,
	}

# ---------------------------------------------------------------------------
# Path, elevation, terrain
# ---------------------------------------------------------------------------

static func path_center_x(z: float) -> float:
	if z >= 518.0:
		var t: float = clampf((560.0 - z) / 42.0, 0.0, 1.0)
		return sin(t * PI * 0.5) * 1.4
	if z <= -792.0:
		var t2: float = clampf((z + 860.0) / 68.0, 0.0, 1.0)
		return sin(t2 * PI * 0.5) * 1.2 * t2
	var wave1 := sin(z * 0.0105 + 0.6) * 31.0
	var wave2 := cos(z * 0.0242 - 1.1) * 13.0
	var wave3 := sin(z * 0.052 + 2.2) * 4.5
	var end_fade_top: float = clampf((526.0 - z) / 36.0, 0.0, 1.0)
	var end_fade_bot: float = clampf((z + 802.0) / 40.0, 0.0, 1.0)
	return (wave1 + wave2 + wave3) * end_fade_top * end_fade_bot

static func base_elevation_at_z(z: float) -> float:
	var u: float = clampf((WORLD_Z_MAX - z) / (WORLD_Z_MAX - WORLD_Z_MIN), 0.0, 1.0)
	var linear := u * 164.0
	var terrace_ripple := sin(u * PI * 10.0) * 1.6 - cos(u * PI * 5.0) * 1.9
	var spawn_flat: float = clampf((534.0 - z) / 44.0, 0.0, 1.0)
	var apex_flat: float = clampf((z + 822.0) / 38.0, 0.0, 1.0)
	var h := (linear + terrace_ripple) * spawn_flat
	if z <= -824.0:
		h = 165.0
	elif apex_flat < 1.0:
		h = h * apex_flat + 165.0 * (1.0 - apex_flat)
	return maxf(0.0, h)

static func _apply_stage_pad(x: float, z: float, h: float) -> float:
	var best_y := 0.0
	var best_t := 0.0
	for pad in STAGE_PADS:
		var dx: float = x - float(pad["x"])
		var dz: float = z - float(pad["z"])
		var d := sqrt(dx * dx + dz * dz)
		if d > 15.0:
			continue
		var t: float = 1.0 if d <= 11.0 else 1.0 - (d - 11.0) / 4.0
		if t > best_t:
			best_t = t
			best_y = pad["y"]
	if best_t <= 0.0:
		return h
	var eased := best_t * best_t * (3.0 - 2.0 * best_t)
	return h * (1.0 - eased) + best_y * eased

## 0..1 blend into the gentle floor of a flat open pocket (Starfall Terrace, Lantern Field).
static func pocket_weight(x: float, z: float) -> float:
	var cx := path_center_x(z)
	var dx := absf(x - cx)
	if dx <= 8.4:
		return 0.0
	var side := -1.0 if x < cx else 1.0
	var w := 0.0
	for p in OPEN_POCKETS:
		if not bool(p.get("flat", false)) or side != float(p["side"]):
			continue
		var dz: float = absf(z - float(p["z"]))
		if dz > float(p["z_half"]) + 12.0:
			continue
		var wz: float = 1.0 - _smooth01((dz - float(p["z_half"])) / 12.0)
		var half: float = float(p["half_width"])
		var wx: float = 1.0 - _smooth01((dx - (half - 14.0)) / 14.0)
		w = maxf(w, wz * wx * _smooth01((dx - 8.4) / 8.0))
	return w


static func _pocket_floor_at(x: float, z: float, base_y: float, dx: float) -> float:
	return base_y + (dx - 10.0) * 0.045 + sin(x * 0.12 + z * 0.07) * 0.35


static func ground_height_at(x: float, z: float) -> float:
	var h: float = _ground_height_raw(x, z)
	# Stream cut across the Starfall approach; the bridge deck spans it.
	h -= stream_depth_at(x, z)
	# Level floor pads for the covered interiors (tower, shrine, grotto).
	var best_t := 0.0
	var pad_y := h
	for site in INTERIOR_SITES:
		var sdx: float = x - float(site["x"])
		var sdz: float = z - float(site["z"])
		var sd := sqrt(sdx * sdx + sdz * sdz)
		var reach: float = float(site["reach"])
		if sd >= reach:
			continue
		var inner: float = float(site["floor_radius"])
		var t: float = 1.0 if sd <= inner else 1.0 - (sd - inner) / maxf(0.01, reach - inner)
		t = _smooth01(t)
		if t > best_t:
			best_t = t
			pad_y = float(site["y"])
	if best_t > 0.0:
		h = lerpf(h, pad_y, best_t)
	# Level lotus-court pad of the Jade Mirror Garden (Spiritual Mountain).
	var gdx: float = x - float(GARDEN["x"])
	var gdz: float = z - float(GARDEN["z"])
	var gd: float = sqrt(gdx * gdx + gdz * gdz)
	var gr: float = float(GARDEN["pad_reach"])
	if gd < gr:
		var gi: float = float(GARDEN["pad_radius"])
		var gt: float = 1.0 if gd <= gi else 1.0 - (gd - gi) / maxf(0.01, gr - gi)
		h = lerpf(h, float(GARDEN["y"]), _smooth01(gt))
	return h


static func _ground_height_raw(x: float, z: float) -> float:
	var cx := path_center_x(z)
	var dx := absf(x - cx)
	var base_y := base_elevation_at_z(z)
	var pocket_w: float = pocket_weight(x, z)

	# Immortal realm: floating island shelf, abyss outside it.
	if z < -286.0 and z > -556.0:
		var island_width := 15.8 + sin(z * 0.085) * 3.5
		if dx <= island_width:
			var edge_drop := maxf(0.0, dx - 9.2) * 0.12
			var micro := sin(x * 0.22) * cos(z * 0.22) * 0.28 * clampf((dx - 4.0) / 6.0, 0.0, 1.0)
			return _apply_stage_pad(x, z, base_y - edge_drop + micro)
		return _apply_stage_pad(x, z, base_y - 16.0 - (dx - island_width) * 0.85)

	# Xuan Abyss: flanking chasms below the road shelf (a flat pocket bridges one side).
	if z < -4.0 and z > -276.0 and dx > 14.5:
		var abyss_drop := minf(28.0, (dx - 14.5) * 1.55)
		var jag := sin(x * 0.24 + z * 0.14) * 1.6
		var abyss_h := base_y - abyss_drop + jag
		if pocket_w > 0.001:
			abyss_h = lerpf(abyss_h, _pocket_floor_at(x, z, base_y, dx), pocket_w)
		return _apply_stage_pad(x, z, abyss_h)

	var off_path: float = maxf(0.0, dx - 8.4)
	var ridge_blend := minf(1.0, off_path / 20.0)
	var ridge_height := (
		sin(x * 0.07 + z * 0.028) * 5.2
		+ cos(x * 0.13 - z * 0.05) * 3.1
		+ pow(off_path * 0.14, 1.35) * 1.45
	) * ridge_blend
	var gentle_pocket: float = clampf((dx - 16.0) / 22.0, 0.0, 1.0)
	var soft_side: float = (
		sin(x * 0.16 + z * 0.09) * 0.75 + off_path * 0.08
	) * minf(1.0, off_path / 5.0) * (1.0 - gentle_pocket)
	var h := base_y + soft_side + ridge_height * gentle_pocket

	# Carve side trails into the hillside so each detour is walkable.
	for spur in SPUR_TRAILS:
		var sz: float = spur["z"]
		if absf(z - sz) > 9.0:
			continue
		if dx < 7.4:
			continue
		if signf(x - cx) != float(spur["side"]):
			continue
		var u: float = minf(1.0, (dx - 8.4) / float(spur["length"]))
		var centre_z: float = sz + sin(u * 2.6 + float(spur["seed"])) * 3.0
		var w: float = 1.0 - _smooth01((absf(z - centre_z) - 3.2) / 4.6)
		if w <= 0.01:
			continue
		var target := base_elevation_at_z(sz) + u * u * 1.2
		h = h * (1.0 - w) + target * w

	# Flat open pockets: a gentle floor for a destination off the road.
	if pocket_w > 0.001:
		h = lerpf(h, _pocket_floor_at(x, z, base_y, dx), pocket_w)

	return _apply_stage_pad(x, z, h)

static func _smooth01(v: float) -> float:
	var t: float = clampf(v, 0.0, 1.0)
	return t * t * (3.0 - 2.0 * t)

static func is_vignette_clear(x: float, z: float) -> bool:
	for spot in VIGNETTE_SPOTS:
		var sz: float = spot["z"]
		if absf(z - sz) > float(spot["radius"]) + 2.0:
			continue
		var cx := vignette_anchor_x(spot["id"], sz) + float(spot["side"]) * float(spot["offset"])
		var dx := x - cx
		var dz := z - sz
		if dx * dx + dz * dz < float(spot["radius"]) * float(spot["radius"]):
			return true
	return false

static func is_on_spur(x: float, z: float, margin := 4.2) -> bool:
	for spur in SPUR_TRAILS:
		var sz: float = spur["z"]
		if absf(z - sz) > 10.0:
			continue
		var cx := path_center_x(sz)
		if signf(x - cx) != float(spur["side"]):
			continue
		var dx := absf(x - cx)
		if dx < 7.5 or dx > 8.4 + float(spur["length"]) + 6.0:
			continue
		var u: float = minf(1.0, (dx - 8.4) / float(spur["length"]))
		var centre_z: float = sz + sin(u * 2.6 + float(spur["seed"])) * 3.0
		if absf(z - centre_z) < margin:
			return true
	return false

static func spur_point_at(spur: Dictionary, u: float) -> Vector3:
	var t: float = clampf(u, 0.0, 1.0)
	var z: float = float(spur["z"]) + sin(t * 2.6 + float(spur["seed"])) * 3.0
	var x: float = path_center_x(spur["z"]) + float(spur["side"]) * (8.4 + t * float(spur["length"]))
	var y: float = base_elevation_at_z(spur["z"]) + t * t * 1.2
	return Vector3(x, y, z)

static func build_soul_stream_waypoints() -> Array:
	var pts: Array = []
	var z := 552.0
	while z >= -844.0:
		var cx := path_center_x(z)
		var side_drift := 4.1 + sin(z * 0.045 + 0.6) * 1.7
		var sx := cx + side_drift
		var ground_y := ground_height_at(sx, z)
		var arch := 1.35 + sin(z * 0.05) * 0.38
		pts.append(Vector3(sx, ground_y + arch, z))
		z -= 12.0
	var apex_y := ground_height_at(APEX_ALTAR_X, APEX_ALTAR_Z)
	pts.append(Vector3(APEX_ALTAR_X, apex_y + 7.5, APEX_ALTAR_Z))
	pts.append(Vector3(APEX_ALTAR_X, apex_y + 22.0, APEX_ALTAR_Z - 3.0))
	return pts

static func get_realm_index_at_z(z: float) -> int:
	for i in REALMS.size():
		if z >= float(REALMS[i]["z_end"]):
			return i
	return REALMS.size() - 1

static func get_realm_blend_at_z(z: float) -> Dictionary:
	var idx := get_realm_index_at_z(z)
	var current: Dictionary = REALMS[idx]
	if idx == REALMS.size() - 1:
		return {"a": current, "b": current, "t": 0.0}
	var next: Dictionary = REALMS[idx + 1]
	var transition_band := 38.0
	var dist_to_end := z - float(current["z_end"])
	if dist_to_end < transition_band:
		var raw_t: float = clampf(1.0 - dist_to_end / transition_band, 0.0, 1.0)
		return {"a": current, "b": next, "t": raw_t * raw_t * (3.0 - 2.0 * raw_t)}
	return {"a": current, "b": current, "t": 0.0}

static func distance_to_soul_stream_path(x: float, z: float) -> float:
	var clamped_z := clampf(z, WORLD_Z_MIN, WORLD_Z_MAX)
	return absf(x - path_center_x(clamped_z))

static func resolve_cultivation_stage(highest_realm: int, discovered_count: int, current_z: float, ascended: bool) -> Dictionary:
	if ascended:
		return CULTIVATION_STAGES[6]
	if highest_realm >= 4:
		return CULTIVATION_STAGES[5]
	if highest_realm >= 3 and (current_z <= -420.0 or discovered_count >= 11):
		return CULTIVATION_STAGES[4]
	if highest_realm >= 3 or discovered_count >= 9:
		return CULTIVATION_STAGES[3]
	if highest_realm >= 2 or discovered_count >= 6:
		return CULTIVATION_STAGES[2]
	if highest_realm >= 1 or discovered_count >= 3:
		return CULTIVATION_STAGES[1]
	return CULTIVATION_STAGES[0]

# ---------------------------------------------------------------------------
# Sky life math (ported from skyLifeData.ts)
# ---------------------------------------------------------------------------

static func get_sky_habitat(id: String) -> Dictionary:
	for h in SKY_HABITATS:
		if h["id"] == id:
			return h
	return {}

static func wrapf_period(value: float, period: float) -> float:
	return fposmod(value, period)

static func long_route_point(def: Dictionary, u: float) -> Vector3:
	var t: float = clampf(u, 0.0, 1.0)
	var z: float = lerpf(float(def["z_start"]), float(def["z_end"]), t)
	var cx := path_center_x(z)
	var sway: float = def["sway"]
	var x: float = cx + sway * sin(t * PI * 1.6 + 0.7) + sway * 0.35 * sin(t * PI * 3.1 + 2.1)
	var clearance: float = lerpf(float(def["clearance_low"]), float(def["clearance_high"]), sin(PI * t))
	var terrain: float = maxf(base_elevation_at_z(z), ground_height_at(x, z))
	return Vector3(x, terrain + clearance, z)

static func long_sighting_at(def: Dictionary, elapsed: float) -> Dictionary:
	var t := fposmod(elapsed, float(def["cycle_seconds"]))
	if t >= float(def["crossing_seconds"]):
		return {"visible": false, "u": 0.0, "fade": 0.0, "crossing_time": 0.0}
	var u: float = t / float(def["crossing_seconds"])
	var fade := _smooth01(u / 0.1) * _smooth01((1.0 - u) / 0.1)
	return {"visible": true, "u": u, "fade": fade, "crossing_time": t}

## One point on the dragon's body: index 0 is the head at route progress
## head_u, later indices trail behind along the route. The body snakes with a
## travelling wave that grows from head to tail (serpentine, not a rigid mesh).
static func long_body_u_step(def: Dictionary) -> float:
	var samples := 24
	var acc := 0.0
	for i in samples:
		var a: Vector3 = long_route_point(def, float(i) / float(samples))
		var b: Vector3 = long_route_point(def, float(i + 1) / float(samples))
		acc += a.distance_to(b)
	return 1.0 / maxf(acc, 1.0) * float(def["segment_spacing"])


static func long_body_point(def: Dictionary, head_u: float, index: int, elapsed: float) -> Vector3:
	var step: float = long_body_u_step(def)
	var u: float = head_u - float(index) * step
	var uc: float = clampf(u, 0.0, 1.0)
	var p: Vector3 = long_route_point(def, uc)
	if u < 0.0:
		var p0: Vector3 = long_route_point(def, 0.0)
		var p1: Vector3 = long_route_point(def, 0.03)
		var seg: Vector3 = p1 - p0
		p = p0 + seg * (u / 0.03)
	elif u > 1.0:
		var q0: Vector3 = long_route_point(def, 1.0)
		var q1: Vector3 = long_route_point(def, 0.97)
		var seg2: Vector3 = q1 - q0
		p = q0 + seg2 * ((u - 1.0) / 0.03)
	var tangent: Vector3 = long_route_point(def, minf(1.0, uc + 0.01)) - long_route_point(def, maxf(0.0, uc - 0.01))
	tangent.y = 0.0
	if tangent.length() < 0.001:
		tangent = Vector3(0, 0, -1)
	tangent = tangent.normalized()
	var side := Vector3(tangent.z, 0.0, -tangent.x)
	var count: int = int(def["segments"])
	var frac: float = clampf(float(index) / float(maxi(1, count - 1)), 0.0, 1.0)
	var amp: float = 0.35 + 4.4 * pow(sin(PI * pow(frac, 0.85)), 0.9)
	var phase: float = elapsed * 2.1 + float(index) * 0.46
	var sway: float = sin(phase) * amp
	var heave: float = sin(phase * 0.8 + 1.3) * (0.35 + 1.1 * frac)
	return p + side * sway + Vector3(0.0, heave, 0.0)


static func fenghuang_grove(def: Dictionary) -> Vector3:
	var x: float = path_center_x(float(def["grove_z"])) + float(def["grove_side"]) * float(def["grove_offset"])
	return Vector3(x, ground_height_at(x, float(def["grove_z"])), float(def["grove_z"]))

static func fenghuang_state_at(def: Dictionary, elapsed: float) -> Dictionary:
	var grove := fenghuang_grove(def)
	var cycle_time := fposmod(elapsed, float(def["cycle_seconds"]))
	var flight_start: float = def["perched_seconds"]
	var flight_end: float = flight_start + float(def["flight_seconds"])
	var perched_y := grove.y + float(def["perch_height"])
	if cycle_time < flight_start or cycle_time >= flight_end:
		return {
			"phase": "perched",
			"x": grove.x + sin(elapsed * 0.9) * 0.08,
			"y": perched_y + sin(elapsed * 0.23) * 0.03,
			"z": grove.z + cos(elapsed * 0.7) * 0.06,
			"heading_x": float(def["grove_side"]), "heading_z": 0.05,
			"wing_open": 0.0, "flight_progress": 0.0, "lift": 0.0,
		}
	var s: float = (cycle_time - flight_start) / float(def["flight_seconds"])
	var theta := s * TAU
	var ul: float = def["grove_side"]
	var uz := 0.16
	var ul_len := sqrt(ul * ul + uz * uz)
	var ux := ul / ul_len
	var uz_n := uz / ul_len
	var vx := -uz_n
	var vz := ux
	var reach: float = def["soar_reach"]
	var toward := reach * (1.0 - cos(theta)) * 0.5
	var along := reach * sin(theta) * 1.15
	var lift_profile := sin(PI * s)
	var lift := float(def["soar_height"]) * pow(maxf(0.0, lift_profile), 0.9) + sin(theta * 3.0) * 1.2 * lift_profile
	var px := grove.x + ux * toward + vx * along
	var pz := grove.z + uz_n * toward + vz * along
	var terrain := ground_height_at(px, pz)
	var py := maxf(perched_y + lift, terrain + FENGHUANG_TERRAIN_CLEARANCE)
	var d_toward := reach * 0.5 * sin(theta)
	var d_along := reach * 1.15 * cos(theta)
	var hx := ux * d_toward + vx * d_along
	var hz := uz_n * d_toward + vz * d_along
	var h_len := sqrt(hx * hx + hz * hz)
	if h_len < 0.2:
		hx = ul
		hz = 0.1
		var fallback := sqrt(hx * hx + hz * hz)
		hx /= fallback
		hz /= fallback
	else:
		hx /= h_len
		hz /= h_len
	return {
		"phase": "flying", "x": px, "y": py, "z": pz,
		"heading_x": hx, "heading_z": hz,
		"wing_open": minf(_smooth01(s / 0.1), _smooth01((1.0 - s) / 0.1)),
		"flight_progress": s, "lift": py - perched_y,
	}

static func sky_habitat_in_view(def: Dictionary, viewer_z: float) -> bool:
	if def["kind"] == "long":
		return viewer_z > float(def["z_end"]) - 170.0 and viewer_z < float(def["z_start"]) + 150.0
	if def["kind"] == "qilin":
		return absf(viewer_z - float(def["z"])) < 170.0
	return absf(viewer_z - float(def["grove_z"])) < 230.0

## Allowed lateral offset from the path centreline on one side (sign of x - cx).
## The base corridor is 44 m; open pockets (the Wutong Grove) widen it smoothly.
static func corridor_limit(z: float, side: float) -> float:
	var limit := 44.0
	for p in OPEN_POCKETS:
		if side != float(p["side"]):
			continue
		var dz: float = absf(z - float(p["z"]))
		if dz > float(p["z_half"]) + 12.0:
			continue
		var w: float = 1.0 - _smooth01((dz - float(p["z_half"])) / 12.0)
		limit = maxf(limit, lerpf(44.0, float(p["half_width"]), w))
	return limit

static func fenghuang_grove_center() -> Vector3:
	var def: Dictionary = get_sky_habitat("wutong-fenghuang")
	return fenghuang_grove(def)

## Qingyan Qilin: an elusive terrestrial auspicious beast that wanders the
## Spiritual Mountain hillside, grazes, then prances a longer loop with leaps.
static func qilin_state_at(def: Dictionary, elapsed: float) -> Dictionary:
	var cycle: float = float(def["cycle_seconds"])
	var t := fposmod(elapsed, cycle)
	var graze: bool = t < float(def["graze_seconds"])
	var z0: float = float(def["z"])
	var cx: float = path_center_x(z0)
	var side: float = float(def["side"])
	var base_x: float = cx + side * float(def["offset"])
	var px: float
	var pz: float
	var leap := 0.0
	var heading_x := 0.0
	var heading_z := -1.0
	if graze:
		px = base_x + sin(elapsed * 0.35) * 2.2
		pz = z0 + sin(elapsed * 0.22) * 3.0
		heading_x = cos(elapsed * 0.35) * 0.35
		heading_z = cos(elapsed * 0.22) * 0.22
	else:
		var s: float = (t - float(def["graze_seconds"])) / maxf(0.01, cycle - float(def["graze_seconds"]))
		var theta: float = s * TAU
		px = base_x + side * 3.0 * (1.0 - cos(theta)) + 2.0
		pz = z0 + float(def["range_z"]) * sin(theta)
		leap = absf(sin(theta * 3.0)) * 1.1 * (0.4 + 0.6 * absf(cos(theta)))
		var dx_dt: float = side * 3.0 * sin(theta)
		var dz_dt: float = cos(theta) * float(def["range_z"])
		var hl: float = sqrt(dx_dt * dx_dt + dz_dt * dz_dt)
		if hl > 0.01:
			heading_x = dx_dt / hl
			heading_z = dz_dt / hl
	return {
		"phase": "graze" if graze else "prance",
		"x": px, "y": ground_height_at(px, pz) + 0.05 + leap, "z": pz,
		"heading_x": heading_x, "heading_z": heading_z, "leap": leap,
	}
