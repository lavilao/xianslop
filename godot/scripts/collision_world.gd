class_name CollisionWorld
extends Node3D
## Godot physics collision layers for the pilgrimage world.
## Layer 1 (walls): buildings, interior walls and furniture, tree trunks,
## lanterns, bridge railings and the invisible world boundary.
## Layer 2 (ground): the terrain surface as a real concave collision mesh built
## from the same grid as the visible terrain, plus the bridge deck box.
## The pilgrim capsule queries layer 1 for walls and casts a downward ray on
## layer 2 for the floor; the camera ray queries layer 1.

const LAYER := 1
const GROUND_LAYER := 2
const DEFAULT_RADIUS := 0.42
const DEFAULT_HEIGHT := 1.68

var _body: StaticBody3D
var _ground_body: StaticBody3D
var _capsule := CapsuleShape3D.new()
var _query := PhysicsShapeQueryParameters3D.new()
var _cast_query := PhysicsShapeQueryParameters3D.new()
var _shape_count := 0


func setup(specs: Array) -> void:
	name = "CollisionWorld"
	_body = StaticBody3D.new()
	_body.name = "StaticColliders"
	_body.collision_layer = LAYER
	_body.collision_mask = 0
	add_child(_body)
	_ground_body = StaticBody3D.new()
	_ground_body.name = "GroundColliders"
	_ground_body.collision_layer = GROUND_LAYER
	_ground_body.collision_mask = 0
	add_child(_ground_body)
	_capsule.radius = DEFAULT_RADIUS
	_capsule.height = DEFAULT_HEIGHT
	_query.shape = _capsule
	_query.collision_mask = LAYER
	_query.collide_with_bodies = true
	_query.collide_with_areas = false
	_cast_query.shape = _capsule
	_cast_query.collision_mask = LAYER
	_cast_query.collide_with_bodies = true
	_cast_query.collide_with_areas = false
	_build_terrain_shape()
	for spec in specs:
		add_spec(spec)


## Real terrain collision: a concave mesh over the same rows and columns as the
## visible terrain (WorldBuild.DX_COLS / Z_STEP).
func _build_terrain_shape() -> void:
	var rows: int = int((WorldBuild.Z_TOP - WorldBuild.Z_BOTTOM) / WorldBuild.Z_STEP) + 1
	var cols: int = WorldBuild.DX_COLS.size()
	var verts := PackedVector3Array()
	verts.resize(rows * cols)
	for r in rows:
		var z: float = WorldBuild.Z_TOP - float(r) * WorldBuild.Z_STEP
		var cx: float = WorldData.path_center_x(z)
		for c in cols:
			var x: float = cx + float(WorldBuild.DX_COLS[c])
			verts[r * cols + c] = Vector3(x, WorldData.ground_height_at(x, z), z)
	var faces := PackedVector3Array()
	faces.resize((rows - 1) * (cols - 1) * 6)
	var w := 0
	for r in rows - 1:
		for c in cols - 1:
			var a: Vector3 = verts[r * cols + c]
			var b: Vector3 = verts[r * cols + c + 1]
			var d: Vector3 = verts[(r + 1) * cols + c]
			var dd: Vector3 = verts[(r + 1) * cols + c + 1]
			faces[w] = a; faces[w + 1] = b; faces[w + 2] = d
			faces[w + 3] = b; faces[w + 4] = dd; faces[w + 5] = d
			w += 6
	var shape := ConcavePolygonShape3D.new()
	shape.set_faces(faces)
	shape.backface_collision = true
	var cs := CollisionShape3D.new()
	cs.name = "TerrainShape"
	cs.shape = shape
	_ground_body.add_child(cs)
	_shape_count += 1


func add_spec(spec: Dictionary) -> void:
	var cs := CollisionShape3D.new()
	var shape_name := String(spec.get("shape", "box"))
	if shape_name == "cyl":
		var cyl := CylinderShape3D.new()
		cyl.radius = maxf(0.05, float(spec.get("radius", 0.5)))
		cyl.height = maxf(0.05, float(spec.get("height", 2.0)))
		cs.shape = cyl
	else:
		var box := BoxShape3D.new()
		box.size = spec.get("size", Vector3.ONE)
		cs.shape = box
	cs.position = spec.get("pos", Vector3.ZERO)
	if spec.has("euler"):
		cs.rotation = spec["euler"]
	elif shape_name == "box":
		cs.rotation.y = float(spec.get("yaw", 0.0))
	if int(spec.get("layer", LAYER)) == GROUND_LAYER:
		_ground_body.add_child(cs)
	else:
		_body.add_child(cs)
	_shape_count += 1


func shape_count() -> int:
	return _shape_count


## Floor height from the real ground collision (terrain + bridge deck).
## Returns NAN when no ground collider is under (x, z).
func ground_height(x: float, z: float, from_y: float) -> float:
	if _ground_body == null or not is_inside_tree():
		return NAN
	var ray := PhysicsRayQueryParameters3D.create(Vector3(x, from_y + 0.6, z), Vector3(x, from_y - 140.0, z), GROUND_LAYER)
	ray.hit_from_inside = false
	var hit := get_world_3d().direct_space_state.intersect_ray(ray)
	if hit.is_empty():
		return NAN
	return float(hit["position"].y)


## True when the pilgrim capsule (feet at `foot`) overlaps any collider.
func is_blocked(foot: Vector3, radius := DEFAULT_RADIUS, height := DEFAULT_HEIGHT) -> bool:
	if _body == null or not is_inside_tree():
		return false
	if absf(_capsule.radius - radius) > 0.001 or absf(_capsule.height - height) > 0.001:
		_capsule.radius = radius
		_capsule.height = height
	_query.transform = Transform3D(Basis.IDENTITY, foot + Vector3(0, height * 0.5 + 0.05, 0))
	var space := get_world_3d().direct_space_state
	return not space.intersect_shape(_query, 1).is_empty()


## Continuous capsule sweep from `from` toward `to` on the wall layer. Stops at
## the first obstacle (no tunnelling through thin railings on slow frames).
func _cast_move(from: Vector3, to: Vector3, radius: float, height: float) -> Vector3:
	if from.distance_squared_to(to) < 0.0001:
		return to
	if absf(_capsule.radius - radius) > 0.001 or absf(_capsule.height - height) > 0.001:
		_capsule.radius = radius
		_capsule.height = height
	_cast_query.transform = Transform3D(Basis.IDENTITY, from + Vector3(0, height * 0.5 + 0.05, 0))
	_cast_query.motion = to - from
	var res: PackedFloat32Array = get_world_3d().direct_space_state.cast_motion(_cast_query)
	if res.is_empty() or res[0] >= 0.999:
		return to
	return from + (to - from) * res[0]


## Whole segment from -> to is clear: endpoint free (overlap test) and the
## continuous sweep finds no thin obstacle crossed within one slow step.
func _path_clear(from: Vector3, to: Vector3, radius: float, height: float) -> bool:
	if is_blocked(to, radius, height):
		return false
	if from.distance_squared_to(to) < 0.0001:
		return true
	return _cast_move(from, to, radius, height).distance_to(to) < 0.01


## Largest free fraction toward a blocked destination, by overlap tests.
func _sweep_blocked(from: Vector3, to: Vector3, radius: float, height: float) -> Vector3:
	var lo := 0.0
	var hi := 1.0
	for i in 8:
		var mid := (lo + hi) * 0.5
		if is_blocked(from.lerp(to, mid), radius, height):
			hi = mid
		else:
			lo = mid
	return from.lerp(to, lo)


## Slide from `from` toward `to`: full move if clear, then a full step along X,
## then along Z; if both are blocked, stop at the contact point (so slow frames
## still reach the wall instead of stalling, and thin walls cannot be crossed).
func resolve_move(from: Vector3, to: Vector3, radius := DEFAULT_RADIUS, height := DEFAULT_HEIGHT) -> Vector3:
	if _body == null or not is_inside_tree():
		return to
	if from.distance_squared_to(to) < 0.0001:
		return to
	if _path_clear(from, to, radius, height):
		return to
	if absf(to.x - from.x) > 0.0001:
		var x_to := Vector3(to.x, from.y, from.z)
		if _path_clear(from, x_to, radius, height):
			return x_to
	if absf(to.z - from.z) > 0.0001:
		var z_to := Vector3(from.x, from.y, to.z)
		if _path_clear(from, z_to, radius, height):
			return z_to
	return _sweep_blocked(from, to, radius, height)


## Pull the follow camera in front of any wall between the look target and the
## desired camera position.
func camera_fix(target: Vector3, desired: Vector3, margin := 0.38) -> Vector3:
	if _body == null or not is_inside_tree():
		return desired
	var delta := desired - target
	var dist := delta.length()
	if dist < 0.01:
		return desired
	var ray := PhysicsRayQueryParameters3D.create(target, desired, LAYER)
	ray.hit_from_inside = false
	var hit := get_world_3d().direct_space_state.intersect_ray(ray)
	if hit.is_empty():
		return desired
	var hit_pos: Vector3 = hit["position"]
	var safe := maxf(0.0, target.distance_to(hit_pos) - margin)
	return target + delta / dist * safe
