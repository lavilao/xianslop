shader_type spatial;
render_mode unshaded, cull_disabled, fog_disabled;

// The pilgrim's luminous scarf (the Journey-like signature).

uniform float glow = 1.25;

void fragment() {
	ALBEDO = COLOR.rgb * glow;
}
