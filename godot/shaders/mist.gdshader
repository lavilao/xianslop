shader_type spatial;
render_mode unshaded, blend_mix, depth_draw_never, cull_disabled, fog_disabled, shadows_disabled;

// Valley mist that pools around the karst spires and hides the world edges.

uniform vec3 lit_color : source_color = vec3(1.0, 0.86, 0.68);
uniform vec3 shadow_color : source_color = vec3(0.45, 0.42, 0.55);
uniform float opacity = 1.0;
uniform float mist_time = 0.0;
uniform float density = 1.0;

varying vec3 wpos;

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

float fbm(vec2 p) {
	float v = 0.0;
	float a = 0.5;
	for (int i = 0; i < 3; i++) {
		v += a * noise2(p);
		p = p * 2.03 + vec2(11.3, 7.1);
		a *= 0.5;
	}
	return v;
}

void vertex() {
	wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
	vec2 p = wpos.xz;
	float n = fbm(p * 0.016 + vec2(mist_time * 0.012, mist_time * 0.006));
	float n2 = noise2(p * 0.045 - vec2(mist_time * 0.018, 0.0) + 13.0);
	float dens = smoothstep(0.36, 0.78, n * 0.8 + n2 * 0.3) * density;
	vec3 cam = INV_VIEW_MATRIX[3].xyz;
	float dist = distance(cam, wpos);
	float near_fade = smoothstep(10.0, 48.0, dist);
	float far_fade = 1.0 - smoothstep(560.0, 820.0, dist);
	float edge = smoothstep(0.0, 0.14, UV.x) * (1.0 - smoothstep(0.86, 1.0, UV.x))
		* smoothstep(0.0, 0.1, UV.y) * (1.0 - smoothstep(0.9, 1.0, UV.y));
	ALBEDO = mix(shadow_color, lit_color, 0.42 + 0.5 * n);
	ALPHA = clamp(dens * near_fade * far_fade * edge * opacity * 0.62, 0.0, 1.0);
}
