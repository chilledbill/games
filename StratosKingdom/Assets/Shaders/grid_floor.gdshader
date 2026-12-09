// World-space grid for judging distances in the Combat Lab.
// Thin lines every 1 m, bold lines every 5 m, colored axes through the origin.
shader_type spatial;
render_mode cull_back;

uniform vec3 base_color : source_color = vec3(0.32, 0.34, 0.38);
uniform vec3 minor_color : source_color = vec3(0.24, 0.25, 0.29);
uniform vec3 major_color : source_color = vec3(0.86, 0.88, 0.92);
uniform float minor_width = 0.025;
uniform float major_width = 0.05;

varying vec3 world_position;

void vertex() {
	world_position = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

float grid_line(vec2 coordinate, float spacing, float width) {
	vec2 cell = abs(fract(coordinate / spacing - 0.5) - 0.5) * spacing;
	vec2 aa = fwidth(coordinate) * 0.75;
	vec2 line = 1.0 - smoothstep(vec2(width) - aa, vec2(width) + aa, cell);
	return max(line.x, line.y);
}

void fragment() {
	vec2 xz = world_position.xz;
	vec3 color = base_color;
	color = mix(color, minor_color, grid_line(xz, 1.0, minor_width));
	color = mix(color, major_color, grid_line(xz, 5.0, major_width) * 0.55);
	float x_axis = 1.0 - smoothstep(0.03, 0.06, abs(xz.y));
	float z_axis = 1.0 - smoothstep(0.03, 0.06, abs(xz.x));
	color = mix(color, vec3(0.85, 0.25, 0.25), x_axis);
	color = mix(color, vec3(0.25, 0.45, 0.95), z_axis);
	ALBEDO = color;
	ROUGHNESS = 0.95;
}
