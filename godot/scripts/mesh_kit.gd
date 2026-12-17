class_name MeshKit
extends RefCounted
## Small vertex-coloured mesh builder for procedural props, figures and creatures.
## All primitives take a colour, a local position and an euler rotation; triangles are
## unindexed and used with a cull-disabled vertex-colour material.

var verts := PackedVector3Array()
var cols := PackedColorArray()


func tri(a: Vector3, b: Vector3, c: Vector3, col: Color) -> void:
	verts.append(a)
	cols.append(col)
	verts.append(b)
	cols.append(col)
	verts.append(c)
	cols.append(col)


func quad(a: Vector3, b: Vector3, c: Vector3, d: Vector3, col: Color) -> void:
	tri(a, b, c, col)
	tri(a, c, d, col)


static func _xf(pos: Vector3, rot: Vector3) -> Transform3D:
	return Transform3D(Basis.from_euler(rot), pos)


## Axis-aligned box, centred on `pos`.
func box(size: Vector3, col: Color, pos := Vector3.ZERO, rot := Vector3.ZERO) -> void:
	var h := size * 0.5
	var xf := _xf(pos, rot)
	var p: Array = [
		xf * Vector3(-h.x, -h.y, -h.z), xf * Vector3(h.x, -h.y, -h.z), xf * Vector3(h.x, -h.y, h.z), xf * Vector3(-h.x, -h.y, h.z),
		xf * Vector3(-h.x, h.y, -h.z), xf * Vector3(h.x, h.y, -h.z), xf * Vector3(h.x, h.y, h.z), xf * Vector3(-h.x, h.y, h.z),
	]
	quad(p[0], p[1], p[2], p[3], col)
	quad(p[4], p[5], p[6], p[7], col)
	quad(p[0], p[1], p[5], p[4], col)
	quad(p[1], p[2], p[6], p[5], col)
	quad(p[2], p[3], p[7], p[6], col)
	quad(p[3], p[0], p[4], p[7], col)


## Vertical (local +Y) tapered cylinder, centred on `pos`.
func cyl(r_top: float, r_bot: float, h: float, col: Color, pos := Vector3.ZERO, rot := Vector3.ZERO, segs := 8, caps := true) -> void:
	var xf := _xf(pos, rot)
	var y0 := -h * 0.5
	var y1 := h * 0.5
	for s in segs:
		var a0 := TAU * float(s) / float(segs)
		var a1 := TAU * float(s + 1) / float(segs)
		var p0 := xf * Vector3(cos(a0) * r_bot, y0, sin(a0) * r_bot)
		var p1 := xf * Vector3(cos(a1) * r_bot, y0, sin(a1) * r_bot)
		var q0 := xf * Vector3(cos(a0) * r_top, y1, sin(a0) * r_top)
		var q1 := xf * Vector3(cos(a1) * r_top, y1, sin(a1) * r_top)
		quad(p0, p1, q1, q0, col)
		if caps:
			tri(xf * Vector3(0, y1, 0), q1, q0, col)
			tri(xf * Vector3(0, y0, 0), p0, p1, col)


## Cone with its base at -h/2 and tip at +h/2 along local +Y, centred on `pos`.
func cone(radius: float, h: float, col: Color, pos := Vector3.ZERO, rot := Vector3.ZERO, segs := 8) -> void:
	cyl(0.002, radius, h, col, pos, rot, segs, true)


func sphere(radius: float, col: Color, pos := Vector3.ZERO, squash := Vector3.ONE, rings := 6, segs := 8, rot := Vector3.ZERO) -> void:
	var xf := _xf(pos, rot)
	for r in rings:
		var v0 := PI * float(r) / float(rings) - PI * 0.5
		var v1 := PI * float(r + 1) / float(rings) - PI * 0.5
		for s in segs:
			var u0 := TAU * float(s) / float(segs)
			var u1 := TAU * float(s + 1) / float(segs)
			var p00 := xf * (Vector3(cos(v0) * cos(u0), sin(v0), cos(v0) * sin(u0)) * radius * squash)
			var p01 := xf * (Vector3(cos(v0) * cos(u1), sin(v0), cos(v0) * sin(u1)) * radius * squash)
			var p10 := xf * (Vector3(cos(v1) * cos(u0), sin(v1), cos(v1) * sin(u0)) * radius * squash)
			var p11 := xf * (Vector3(cos(v1) * cos(u1), sin(v1), cos(v1) * sin(u1)) * radius * squash)
			quad(p00, p10, p11, p01, col)


## Octahedron (diamond), centred on `pos`.
func octa(radius: float, col: Color, pos := Vector3.ZERO, squash := Vector3.ONE, rot := Vector3.ZERO) -> void:
	var xf := _xf(pos, rot)
	var top := xf * Vector3(0, radius * squash.y, 0)
	var bot := xf * Vector3(0, -radius * squash.y, 0)
	var ring: Array = []
	for s in 4:
		var a := TAU * float(s) / 4.0 + PI * 0.25
		ring.append(xf * Vector3(cos(a) * radius * squash.x, 0, sin(a) * radius * squash.z))
	for s in 4:
		var a2: Vector3 = ring[s]
		var b2: Vector3 = ring[(s + 1) % 4]
		tri(top, a2, b2, col)
		tri(bot, b2, a2, col)


## Torus lying in the local XZ plane, centred on `pos`.
func torus(major: float, minor: float, col: Color, pos := Vector3.ZERO, rot := Vector3.ZERO, segs := 14, sides := 5) -> void:
	var xf := _xf(pos, rot)
	for s in segs:
		var a0 := TAU * float(s) / float(segs)
		var a1 := TAU * float(s + 1) / float(segs)
		for k in sides:
			var b0 := TAU * float(k) / float(sides)
			var b1 := TAU * float(k + 1) / float(sides)
			quad(_torus_pt(xf, major, minor, a0, b0), _torus_pt(xf, major, minor, a1, b0),
				_torus_pt(xf, major, minor, a1, b1), _torus_pt(xf, major, minor, a0, b1), col)


static func _torus_pt(xf: Transform3D, major: float, minor: float, a: float, b: float) -> Vector3:
	var rr := major + cos(b) * minor
	return xf * Vector3(cos(a) * rr, sin(b) * minor, sin(a) * rr)


## Lathe surface from a profile of Vector2(radius, y) pairs. Gives robes, bells and pots.
func lathe(profile: Array, col: Color, pos := Vector3.ZERO, rot := Vector3.ZERO, scale := Vector3.ONE, segs := 12) -> void:
	var xf := _xf(pos, rot)
	for i in profile.size() - 1:
		var a: Vector2 = profile[i]
		var b: Vector2 = profile[i + 1]
		for s in segs:
			var a0 := TAU * float(s) / float(segs)
			var a1 := TAU * float(s + 1) / float(segs)
			var p0 := xf * (Vector3(cos(a0) * a.x, a.y, sin(a0) * a.x) * scale)
			var p1 := xf * (Vector3(cos(a1) * a.x, a.y, sin(a1) * a.x) * scale)
			var q0 := xf * (Vector3(cos(a0) * b.x, b.y, sin(a0) * b.x) * scale)
			var q1 := xf * (Vector3(cos(a1) * b.x, b.y, sin(a1) * b.x) * scale)
			quad(p0, p1, q1, q0, col)


## Flat ribbon along a polyline; `widths` gives a width per point and `cols` a colour per point.
func ribbon(pts: Array, widths: Array, cols: Array, side: Vector3) -> void:
	var s := side.normalized()
	for i in pts.size() - 1:
		var p0: Vector3 = pts[i]
		var p1: Vector3 = pts[i + 1]
		var w0: float = float(widths[i]) * 0.5
		var w1: float = float(widths[i + 1]) * 0.5
		var c0: Color = cols[i]
		var c1: Color = cols[i + 1]
		var a := p0 - s * w0
		var b := p0 + s * w0
		var c := p1 + s * w1
		var d := p1 - s * w1
		tri(a, b, c, c0)
		tri(a, c, d, c0.lerp(c1, 0.5))


func commit() -> ArrayMesh:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in verts.size():
		st.set_color(cols[i])
		st.add_vertex(verts[i])
	st.generate_normals()
	var mesh := st.commit()
	return mesh


func is_empty() -> bool:
	return verts.is_empty()
