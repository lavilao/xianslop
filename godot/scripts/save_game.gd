class_name SaveGame
extends RefCounted
## Saves the pilgrimage as a small JSON file: position, realm, stage, relics,
## discovered places and ascension flag. On the web build Godot keeps user://
## files in the browser's IndexedDB.

const DEFAULT_PATH := "user://soulstream_save.json"


static func save_to(path: String, sim: SimState) -> bool:
	var f := FileAccess.open(path, FileAccess.WRITE)
	if f == null:
		return false
	f.store_string(JSON.stringify(sim.to_save_dict()))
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
