class_name CollisionWorld
extends Node3D
## Godot physics collision layer for the pilgrimage world.
## WorldProps, covered interiors and landmark buildings are built as one
## StaticBody3D with box / cylinder shapes. The pilgrim's movement and the
## follow camera query this space directly (capsule overlap + camera ray), so
## walls, pillars, tree trunks, lanterns and buildings are solid in Godot.

const LAYER := 1
const DEFAULT_RADIUS := 0.42
const DEFAULT_HEIGHT := 1.68

var _body: StaticBody3D
var _capsule := CapsuleShape3D.new()
var _query := PhysicsShapeQueryParameters3D.new()
var _shape_count := 0


func setup(specs: Array) -> void:
	name = "CollisionWorld"
	_body = StaticBody3D.new()
	_body.name = "StaticColliders"
	_body.collision_layer = LAYER
	_body.collision_mask = 0
	add_child(_body)
	_capsule.radius = DEFAULT_RADIUS
	_capsule.height = DEFAULT_HEIGHT
	_query.shape = _capsule
	_query.collision_mask = LAYER
	_query.collide_with_bodies = true
	_query.collide_with_areas = false
	for spec in specs:
		add_spec(spec)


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
	if shape_name == "box":
		cs.rotation.y = float(spec.get("yaw", 0.0))
	_body.add_child(cs)
	_shape_count += 1


func shape_count() -> int:
	return _shape_count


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


## Slide from `from` toward `to`: full move if clear, then X-only, then Z-only.
func resolve_move(from: Vector3, to: Vector3, radius := DEFAULT_RADIUS, height := DEFAULT_HEIGHT) -> Vector3:
	if _body == null or not is_inside_tree():
		return to
	if not is_blocked(to, radius, height):
		return to
	var x_only := Vector3(to.x, to.y, from.z)
	if absf(to.x - from.x) > 0.0001 and not is_blocked(x_only, radius, height):
		return x_only
	var z_only := Vector3(from.x, to.y, to.z)
	if absf(to.z - from.z) > 0.0001 and not is_blocked(z_only, radius, height):
		return z_only
	return Vector3(from.x, to.y, from.z)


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
