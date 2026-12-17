shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled, fog_disabled, shadows_disabled;

// Expanding Spirit Pulse shockwave ring on a flat quad.

uniform vec4 ring_color : source_color = vec4(0.62, 0.98, 0.9, 1.0);
uniform float opacity = 0.0;

void fragment() {
	float d = length(UV - 0.5) * 2.0;
	float ring = exp(-pow((d - 0.84) * 9.5, 2.0));
	float inner = smoothstep(0.95, 0.35, d) * 0.14;
	ALBEDO = ring_color.rgb * 1.5;
	ALPHA = (ring + inner) * opacity * smoothstep(1.0, 0.92, d);
}
