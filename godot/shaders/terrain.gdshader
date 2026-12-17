shader_type spatial;
render_mode cull_disabled, diffuse_lambert;

// Rolling realm terrain. Vertex colours carry the biome blend; world-space
// noise breaks up the surface so the ground never reads as flat paint.

varying vec3 world_pos;
varying vec3 base_col;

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
	world_pos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	base_col = COLOR.rgb;
}

void fragment() {
	float n = noise2(world_pos.xz * 0.38) * 0.55 + noise2(world_pos.xz * 1.7) * 0.28 + noise2(world_pos.xz * 0.07) * 0.35;
	vec3 c = base_col * (0.64 + 0.66 * n);
	ALBEDO = c;
	ROUGHNESS = 0.96;
	SPECULAR = 0.04;
	METALLIC = 0.0;
}
