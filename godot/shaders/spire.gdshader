shader_type spatial;
render_mode cull_disabled, diffuse_lambert;

// Karst pillars: per-instance colour from MultiMesh, vertical strata bands and
// mossy top caps from world-space height.

varying vec3 wpos;
varying vec3 icol;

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

void vertex() {
	wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	icol = COLOR.rgb;
}

void fragment() {
	float n = noise2(wpos.xz * 0.22 + wpos.y * 0.16);
	float strata = sin(wpos.y * 0.62 + n * 4.2) * 0.5 + 0.5;
	float vertical = noise2(vec2(wpos.x + wpos.z, wpos.y * 0.09) * 1.1);
	vec3 rock = icol * (0.72 + 0.22 * strata + 0.24 * n) * (0.88 + 0.22 * vertical);
	ALBEDO = rock;
	ROUGHNESS = 0.97;
	SPECULAR = 0.03;
	METALLIC = 0.0;
}
