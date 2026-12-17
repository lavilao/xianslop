extends SceneTree
# Dev probe: prints each GLB's bounding box and size so placement scale and
# orientation can be chosen. Run: godot --headless --path godot --script res://tests/model_probe.gd

func _initialize() -> void:
	var dir := DirAccess.open("res://assets/models")
	var names: Array = []
	if dir != null:
		for f in dir.get_files():
			if f.ends_with(".glb"):
				names.append(f.get_basename())
	names.sort()
	for n in names:
		var scene: PackedScene = load("res://assets/models/%s.glb" % n)
		if scene == null:
			print("MISSING ", n)
			continue
		var inst: Node3D = scene.instantiate()
		var aabb: AABB = MeshLib.model_aabb(inst)
		var meshes: Array = []
		MeshLib._collect_meshes(inst, meshes)
		var tris := 0
		for mi in meshes:
			var m: Mesh = (mi as MeshInstance3D).mesh
			if m != null:
				for s in m.get_surface_count():
					var arr: Array = m.surface_get_arrays(s)
					var idx: Variant = arr[Mesh.ARRAY_INDEX]
					if idx != null and (idx as PackedInt32Array).size() > 0:
						tris += (idx as PackedInt32Array).size() / 3
					else:
						tris += (arr[Mesh.ARRAY_VERTEX] as PackedVector3Array).size() / 3
		print("%-28s pos=(%6.2f,%6.2f,%6.2f) size=(%6.2f,%6.2f,%6.2f) meshes=%d tris=%d" % [n, aabb.position.x, aabb.position.y, aabb.position.z, aabb.size.x, aabb.size.y, aabb.size.z, meshes.size(), tris])
		inst.free()
	quit()
