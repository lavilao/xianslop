shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled, fog_disabled, shadows_disabled;

// Flowing spirit water for waterfalls, the Yellow Springs river and qi falls.

uniform vec4 water_color : source_color = vec4(0.45, 0.85, 0.95, 1.0);
uniform float flow_speed = 1.8;
uniform float opacity = 0.6;
uniform float streak_scale = 3.0;

float hash21(vec2 p) {
	return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise2(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
		mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
}

void fragment() {
	vec2 uv = UV;
	float streak = noise2(vec2(uv.x * 16.0, uv.y * streak_scale - TIME * flow_speed));
	float streak2 = noise2(vec2(uv.x * 34.0 + 3.0, uv.y * streak_scale * 1.8 - TIME * flow_speed * 1.5));
	float flow = 0.55 + 0.45 * streak * 0.7 + 0.35 * streak2;
	float side = smoothstep(0.0, 0.18, uv.x) * (1.0 - smoothstep(0.82, 1.0, uv.x));
	float ends = smoothstep(0.0, 0.08, uv.y) * (1.0 - smoothstep(0.86, 1.0, uv.y));
	ALBEDO = water_color.rgb * (0.55 + 0.9 * flow);
	ALPHA = clamp(opacity * side * ends * (0.35 + 0.65 * flow), 0.0, 1.0);
}
