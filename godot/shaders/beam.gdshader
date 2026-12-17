shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled, fog_disabled, shadows_disabled;

// Additive light pillar climbing from the Cloud-Top Palace into the sky.

uniform vec4 beam_color : source_color = vec4(1.0, 0.86, 0.55, 1.0);
uniform float strength = 0.55;

void fragment() {
	float vertical = smoothstep(0.0, 0.06, UV.y) * (1.0 - smoothstep(0.45, 1.0, UV.y));
	float facing = abs(dot(normalize(NORMAL), vec3(0.0, 0.0, 1.0)));
	float soft = pow(clamp(facing, 0.0, 1.0), 1.4);
	ALBEDO = beam_color.rgb * 1.7;
	ALPHA = vertical * soft * strength;
}
