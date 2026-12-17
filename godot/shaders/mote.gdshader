shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled, fog_disabled, shadows_disabled;

// Camera-facing additive motes for the soul stream, ambient spirit motes and
// pulse bursts. Driven by a MultiMesh with per-instance colour (rgb tint, a = brightness).

varying vec3 v_col;
varying float v_fade;

void vertex() {
	v_col = COLOR.rgb;
	v_fade = COLOR.a;
	float s = length(MODEL_MATRIX[0].xyz);
	MODELVIEW_MATRIX = VIEW_MATRIX * mat4(INV_VIEW_MATRIX[0], INV_VIEW_MATRIX[1], INV_VIEW_MATRIX[2], MODEL_MATRIX[3]);
	MODELVIEW_MATRIX = MODELVIEW_MATRIX * mat4(vec4(s, 0.0, 0.0, 0.0), vec4(0.0, s, 0.0, 0.0), vec4(0.0, 0.0, s, 0.0), vec4(0.0, 0.0, 0.0, 1.0));
}

void fragment() {
	vec2 uv = UV - 0.5;
	float d = length(uv);
	float core = smoothstep(0.5, 0.0, d);
	float hot = smoothstep(0.22, 0.0, d);
	ALBEDO = (v_col + vec3(0.35) * hot) * v_fade;
	ALPHA = core;
}
