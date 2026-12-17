shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled, fog_disabled, shadows_disabled;

uniform vec4 color : source_color = vec4(0.55, 1.0, 0.9, 1.0);
uniform float opacity = 0.75;

varying float v_y;

void vertex() {
	v_y = VERTEX.y;
}

void fragment() {
	float fade = smoothstep(0.0, 0.12, v_y) * (1.0 - smoothstep(0.72, 1.0, v_y));
	ALBEDO = color.rgb * 1.7;
	ALPHA = opacity * fade * (0.55 + 0.45 * sin(TIME * 2.0 + v_y * 18.0));
}
