shader_type sky;
// Painted xianxia sky: steep horizon gradient, warm sun glow, cloud decks,
// stars and a faint celestial nebula over the immortal void.

uniform vec3 top_color : source_color = vec3(0.17, 0.30, 0.49);
uniform vec3 horizon_color : source_color = vec3(1.0, 0.78, 0.52);
uniform vec3 sun_color : source_color = vec3(1.0, 0.85, 0.64);
uniform vec3 sun_dir = vec3(-0.24, 0.20, -0.92);
uniform float star_visibility = 0.05;
uniform float space_mix = 0.0;
uniform float cloud_cover = 1.0;
uniform float cloud_time = 0.0;
uniform float brightness = 1.0;

float hash21(vec2 p) {
	return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float hash31(vec3 p) {
	return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
}

float noise2(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	float a = hash21(i);
	float b = hash21(i + vec2(1.0, 0.0));
	float c = hash21(i + vec2(0.0, 1.0));
	float d = hash21(i + vec2(1.0, 1.0));
	return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
	float v = 0.0;
	float a = 0.5;
	mat2 m = mat2(vec2(1.6, 1.2), vec2(-1.2, 1.6));
	for (int i = 0; i < 4; i++) {
		v += a * noise2(p);
		p = m * p;
		a *= 0.5;
	}
	return v;
}

void sky() {
	vec3 dir = normalize(EYEDIR);
	vec3 sd3 = normalize(sun_dir);
	float h = dir.y;

	// Main gradient: steep near the horizon so the zenith stays deep.
	float t = pow(1.0 - clamp(h, 0.0, 1.0), 5.0);
	vec3 col = mix(top_color, horizon_color, t);

	// Below the horizon melt into a hazy earth tone.
	vec3 under = mix(horizon_color * 0.82, top_color * 0.55, clamp(-h * 3.0, 0.0, 1.0));
	col = mix(col, under, smoothstep(0.0, -0.12, h));

	float sd = max(dot(dir, sd3), 0.0);
	float horizon_band = pow(1.0 - clamp(abs(h), 0.0, 1.0), 3.0);

	// Warm azure glow in the sun's direction along the horizon.
	vec2 dxz = normalize(dir.xz + vec2(0.0001));
	vec2 sxz = normalize(sd3.xz + vec2(0.0001));
	float az = pow(max(dot(dxz, sxz), 0.0), 3.0) * horizon_band;
	col += sun_color * az * 0.42 * (1.0 - space_mix * 0.85);

	// Sun halo and disc.
	float halo = pow(sd, 8.0) * 0.22 + pow(sd, 90.0) * 0.55;
	float disc = smoothstep(0.9984, 0.9996, sd) * 2.4;
	col += sun_color * (halo + disc) * (1.0 - space_mix * 0.7);

	// Painted cloud decks projected on a high plane.
	float cloud_amount = 0.0;
	vec3 cloud_col = col;
	if (h > 0.0) {
		vec2 p = dir.xz / (h + 0.14) * 0.9 + vec2(cloud_time * 0.011, cloud_time * 0.004);
		float n = fbm(p * 0.62);
		float n2 = noise2(p * 2.1 + vec2(3.1, 1.7) + cloud_time * 0.006);
		float deck = smoothstep(0.50, 0.78, n * 0.86 + n2 * 0.2);
		float band = smoothstep(0.012, 0.11, h) * (1.0 - smoothstep(0.52, 0.98, h));
		cloud_amount = deck * band * cloud_cover * (1.0 - space_mix * 0.92);

		vec3 cloud_shadow = mix(top_color * 0.82, horizon_color, 0.46);
		vec3 cloud_lit = mix(sun_color, vec3(1.0, 0.94, 0.86), 0.26);
		float lit = clamp(0.30 + 0.52 * pow(sd, 3.0) + 0.42 * n, 0.0, 1.0);
		cloud_col = mix(cloud_shadow, cloud_lit, lit);
		col = mix(col, cloud_col, cloud_amount * 0.85);

		float rim = smoothstep(0.50, 0.57, n) * (1.0 - smoothstep(0.57, 0.68, n));
		col += sun_color * rim * pow(sd, 4.0) * band * 0.7 * (1.0 - space_mix);
	}

	// Stars: a sparse hash grid on the celestial sphere.
	if (star_visibility > 0.001) {
		vec3 cell = floor(dir * 190.0);
		float rnd = hash31(cell);
		float star = step(0.9955, rnd) * pow((rnd - 0.9955) / 0.0045, 2.0);
		float twinkle = 0.7 + 0.3 * sin(cloud_time * 2.0 + rnd * 300.0);
		float star_mask = smoothstep(-0.02, 0.22, h) * (1.0 - cloud_amount * 0.8);
		col += vec3(0.86, 0.92, 1.0) * star * twinkle * 2.2 * star_visibility * star_mask;
	}

	// Celestial nebula for the immortal void.
	if (space_mix > 0.01) {
		float neb = fbm(dir.xz * 2.6 + dir.y * 1.7 + 4.0);
		float neb2 = fbm(dir.xy * 5.0 + dir.z * 2.0 + 9.0);
		float band = smoothstep(0.42, 0.85, neb * 0.7 + neb2 * 0.45);
		vec3 neb_col = mix(vec3(0.10, 0.06, 0.30), vec3(0.05, 0.16, 0.34), neb2);
		col += neb_col * band * space_mix * 1.35;
	}

	COLOR = col * brightness;
}
