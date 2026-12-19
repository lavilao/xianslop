class_name Dialogue
extends RefCounted
## Short roadside dialogue moments. Each spot names a figure standing on a stage
## pad; approaching within arm's reach opens the lines, and the pilgrim can read
## them at their own pace. All text is original to this world.

const SPOTS: Array = [
	{
		"id": "shendao-preacher", "pad": "mortal-sermon", "local": Vector3(0.0, 0.5, 0.2),
		"name": "Shendaoist Preacher", "chinese": "神道传道者", "role": "Keeper of the Longevity Rite",
		"color": "#d8b268",
		"lines": [
			"The road remembers every foot that falls on it, pilgrim. Even the ones that never reach the top.",
			"We burn incense not to buy heaven, but to remind ourselves that time is a river and we are only ripples.",
			"Walk gently. The old ones beneath this valley are listening.",
		],
	},
	{
		"id": "jade-sentinel", "pad": "spirit-gate-ruin", "local": Vector3(-2.8, 0.05, 2.6),
		"name": "Jade Sect Sentinel", "chinese": "玉门剑侍", "role": "Warden of the Broken Gate",
		"color": "#8cffd8",
		"lines": [
			"The paifang fell a hundred years before my master's master was born. We still keep the watch.",
			"Something passed through here once, a serpent of cloud and river. The elders call it Yunhe Long.",
			"If you see it coil above the valley, do not run. Stand still, and let it pass.",
		],
	},
	{
		"id": "bell-keeper", "pad": "mortal-bell-ruin", "local": Vector3(2.3, 0.1, 1.9),
		"name": "Keeper of the Cracked Bell", "chinese": "守钟人", "role": "Villager Who Tends the War-Bell Ruin",
		"color": "#e0b27a",
		"lines": [
			"When the bell cracked, the elders said the war it rang for had ended long before. We ring the shards anyway.",
			"The soldiers who raised it carved no name into the stone. Only the bell remembers them, and now the bell is broken.",
			"Do not ask what they fought. Ask why the lesson was stopped halfway.",
		],
	},
	{
		"id": "drill-instructor", "pad": "spirit-drill", "local": Vector3(0.6, 0.2, 2.8),
		"name": "Jade Sect Drill Instructor", "chinese": "练剑教习", "role": "Teacher of the Morning Sword Form",
		"color": "#7de8c4",
		"lines": [
			"Sword qi is not in the blade. It is in the breath you keep when your arms are tired.",
			"My students strike the same line nine times. The tenth is the one they will remember in a fight.",
			"Walk past us if you like. The forms continue whether the road watches or not.",
		],
	},
	{
		"id": "astral-scholar", "pad": "immortal-scholar", "local": Vector3(0.0, 0.2, 0.0),
		"name": "Wandering Scholar", "chinese": "星海游学", "role": "Reader beside the Fallen Blade",
		"color": "#9fb6e8",
		"lines": [
			"This blade belonged to a god. Now it lies in the dust, and I read beside it as if a library were still here.",
			"The heavens shattered, and the pieces kept their beauty. Is that not a lesson for the long road?",
			"Take your time, pilgrim. The stars are in no hurry.",
		],
	},
	{
		"id": "ferry-boatman", "pad": "xuan-ferry", "local": Vector3(0.2, 0.62, 2.1),
		"name": "Yellow Springs Boatman", "chinese": "黄泉摆渡人", "role": "Ferryman of the Moored Soul Boat",
		"color": "#ff9aa8",
		"lines": [
			"I do not carry the dead across for coin. I carry them because the far bank is lonelier than this one.",
			"The lantern bearers walk this shore each night so the souls can find the landing. I only steer.",
			"Your footsteps still make a sound, pilgrim. That means the river has not yet written your name.",
		],
	},
	{
		"id": "divine-herald", "pad": "divine-throne-ruin", "local": Vector3(0.0, 0.05, 4.3),
		"name": "Herald of the Empty Throne", "chinese": "神庭司仪", "role": "Herald Who Calls the Procession",
		"color": "#ffe08a",
		"lines": [
			"The throne has been empty since the heavens cracked. We keep the procession ready for its return.",
			"I call out the names of the Nine Sovereigns each dawn. Three names are missing from every copy of the roll.",
			"Climb to the altar if you must. Some of us were never given that road.",
		],
	},
]


static func get_spot(id: String) -> Dictionary:
	for s in SPOTS:
		if s["id"] == id:
			return s
	return {}
