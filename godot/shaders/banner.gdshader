shader_type spatial;
render_mode cull_disabled;
// Cloth banner: simple vertex wave so stage banners flutter in the wind.

uniform vec4 tint : source_color = vec4(0.56, 0.17, 0.26, 1.0);
uniform float phase = 0.0;
uniform float emission_boost = 0.18;

void vertex() {
	float sway = 1.0 - UV.y;
	float w = sin(TIME * 2.3 + phase + VERTEX.y * 2.1) * 0.24 * sway;
	float w2 = cos(TIME * 1.6 + phase * 1.3 + VERTEX.y * 1.7) * 0.12 * sway;
	VERTEX.x += w;
	VERTEX.z += w2;
}

void fragment() {
	ALBEDO = tint.rgb;
	ROUGHNESS = 0.9;
	METALLIC = 0.0;
	EMISSION = tint.rgb * emission_boost;
}
