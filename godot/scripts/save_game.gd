class_name SaveGame
extends RefCounted
## Saves the pilgrimage as a small JSON file: position, realm, stage, relics,
## discovered places and ascension flag. On the web build Godot keeps user://
## files in the browser's IndexedDB.

const DEFAULT_PATH := "user://soulstream_save.json"


## `settings` holds player audio trims (music_gain, sfx_gain, muted) saved alongside progress.
static func save_to(path: String, sim: SimState, settings: Dictionary = {}) -> bool:
	var f := FileAccess.open(path, FileAccess.WRITE)
	if f == null:
		return false
	var data: Dictionary = sim.to_save_dict()
	for k in settings:
		data[k] = settings[k]
	f.store_string(JSON.stringify(data))
	f.close()
	return true


static func load_from(path: String) -> Dictionary:
	if not FileAccess.file_exists(path):
		return {}
	var f := FileAccess.open(path, FileAccess.READ)
	if f == null:
		return {}
	var text := f.get_as_text()
	f.close()
	var parsed: Variant = JSON.parse_string(text)
	if parsed is Dictionary:
		return parsed
	return {}


static func has_save(path: String = DEFAULT_PATH) -> bool:
	return FileAccess.file_exists(path)


static func clear(path: String = DEFAULT_PATH) -> void:
	if FileAccess.file_exists(path):
		DirAccess.remove_absolute(ProjectSettings.globalize_path(path))
