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
		"id": "astral-scholar", "pad": "immortal-scholar", "local": Vector3(0.0, 0.2, 0.0),
		"name": "Wandering Scholar", "chinese": "星海游学", "role": "Reader beside the Fallen Blade",
		"color": "#9fb6e8",
		"lines": [
			"This blade belonged to a god. Now it lies in the dust, and I read beside it as if a library were still here.",
			"The heavens shattered, and the pieces kept their beauty. Is that not a lesson for the long road?",
			"Take your time, pilgrim. The stars are in no hurry.",
		],
	},
]


static func get_spot(id: String) -> Dictionary:
	for s in SPOTS:
		if s["id"] == id:
			return s
	return {}
