shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled, fog_disabled, shadows_disabled;

// Faint flowing spirit ribbon under the soul stream so it reads at a distance.

uniform float stream_time = 0.0;
uniform float brightness = 1.0;

varying vec3 v_col;
varying vec3 wpos;

void vertex() {
	v_col = COLOR.rgb;
	wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
	vec3 cam = INV_VIEW_MATRIX[3].xyz;
	float depth = distance(cam, wpos);
	float near_fade = smoothstep(6.0, 26.0, depth);
	float flow = 0.68 + 0.32 * sin(depth * 0.5 - stream_time * 1.8);
	float alpha = 0.30 * near_fade * flow * brightness;
	ALBEDO = v_col * (0.95 * brightness);
	ALPHA = clamp(alpha, 0.0, 1.0);
}
