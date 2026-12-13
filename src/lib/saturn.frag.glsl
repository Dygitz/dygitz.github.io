#version 300 es
precision highp float;

in vec2 position;
out vec4 color;

uniform sampler2D clouds;
uniform vec2 axis;
uniform float inclination;
uniform float spin;
uniform float orbit;

const float PI = 3.14159265;
const vec3 gold = vec3(1., .49, .17);
const vec3 blue = vec3(.005, .4, 1.);

float grain(vec2 p) {
  vec3 a = fract(p.xyx * vec3(.1031, .1030, .0973));
  a += dot(a, a.yzx + 33.33);
  return fract((a.x + a.y) * a.z);
}

// Orthographic sphere and a cylindrical cloud map on its own spin axis.
vec3 atmosphere(vec3 surface, vec3 sun, vec2 pole, float radius) {
  float day = dot(surface, sun);
  surface.xy = mat2(0.9780, 0.2085, -0.2085, 0.9780) * surface.xy;
  float latitude = asin(clamp(dot(surface.yz, pole), -1., 1.));
  float longitude = atan(surface.x, dot(surface.zy, pole * vec2(1., -1.)));
  vec2 uv = vec2(.36 + spin + longitude / PI * .78, .76 - latitude / PI * 1.6);
  vec3 albedo = texture(clouds, uv).rgb;
  albedo = pow(albedo, vec3(1.42, 1.56, 1.68));
  float diffuse = smoothstep(-.38, .94, day);
  vec3 reflected = albedo * vec3(.027, .081, .175);
  vec3 sunlight = albedo * vec3(1.57, 1.43, 1.30);
  return mix(reflected, sunlight, diffuse) +
    blue * .105 * pow(radius, 9.) + gold * diffuse * pow(radius, 6.) * .46;
}

// Optically thin dust and dense, bright ice bands share one equatorial plane.
vec4 rings(vec3 point, vec3 sun) {
  float r = length(point);
  float width = fwidth(r);
  float gap = smoothstep(1.554, 1.562, r) * (1. - smoothstep(1.583, 1.596, r));
  float band = smoothstep(1.06, 1.31, r) * (1. - smoothstep(1.63, 1.78, r));
  float stripes = .051 * sin(98. * r) + .11 * sin(204. * r) + .145 * sin(389. * r);
  stripes += .23 * (grain(vec2(floor(r * 317.), 3.)) - .5);
  float density = .37 + stripes * (1. - smoothstep(.005, .042, width));
  density += .48 * smoothstep(1.29, 1.39, r) * (1. - smoothstep(1.42, 1.49, r));
  density += .46 * exp(-abs(r - 1.74) * 180.);
  density += .2 * exp(-abs(r - 1.63) * 102.);
  float angle = atan(point.x, point.z);
  vec2 dust = vec2(r * 660., (angle + spin * 2.) * 290.);
  float grains = grain(floor(dust)) - .5;
  float light = .36 + .64 * smoothstep(-.28, 1.1, dot(point, sun) + 1.4);
  vec3 ice = mix(vec3(.32, .37, .47), vec3(1.22, .99, .84), density);
  return vec4(ice * (light + grains * .32), band * (1. - gap * .94) * min(1., density));
}

// Procedural pitted surface for the little orbiting moon.
vec3 moon(vec3 normal, vec3 sun) {
  vec2 cell = normal.xy * 6.;
  vec2 p = fract(cell) - .5;
  float rad = grain(floor(cell)) * .35;
  float crater = 1. - smoothstep(rad * .55, rad + .001, length(p));
  float detail = grain(floor(normal.xy * 46.));
  float light = dot(normalize(normal - vec3(p * 3. * crater, 0.)), sun);
  return mix(vec3(.012, .025, .053), vec3(1.42, 1.02, .78),
    smoothstep(-.21, .94, light) * (.72 + detail * .29 - crater * .58));
}

void main() {
  // Work in projected equatorial coordinates. Z points at the viewer.
  mat2 basis = mat2(axis.x, -axis.y, axis.y, axis.x);
  vec2 p = basis * position;
  vec3 sun = normalize(vec3(basis * vec2(-1., .38), -.24));
  vec2 pole = vec2(cos(inclination), sin(inclination));
  float pixel = fwidth(position.x);
  float r = length(p);
  vec3 surface = vec3(p, sqrt(max(0., 1. - r * r)));
  float coverage = 1. - smoothstep(1. - pixel, 1. + pixel, r);
  vec3 rgb = vec3(0.);
  if (r < 1. + pixel) {
    rgb = atmosphere(surface, sun, pole, r) * coverage;
  }

  float rim = abs(r - 1.);
  float warm = smoothstep(-.34, .73, dot(p, sun.xy));
  vec3 glow = mix(blue * .72, gold * 2., warm);
  rgb += glow * (.9 * exp(-rim * 290.) + .16 * exp(-rim * 36.) + .04 * exp(-rim * 9.));

  // Compare the ring plane and moon depths against the visible hemisphere.
  vec3 ring = vec3(p, -p.y * pole.x / pole.y);
  vec4 belt = rings(ring, sun);
  if (r > 1. || ring.z > surface.z) {
    rgb = mix(rgb, belt.rgb, belt.a);
    coverage = max(coverage, belt.a);
  }

  // A chain of small rocks along the nearest arc of the brightest band.
  if (abs(p.x) < 1.37 && p.y < 0. && p.y > -.4) {
    float cell = floor((asin(p.x / 1.45) + spin * 2.) * 48.);
    float a = (cell + .5) / 48. - spin * 2.;
    float size = .003 + .016 * pow(grain(vec2(cell, .2)), 5.);
    vec2 rockCenter = vec2(sin(a), -cos(a) * pole.y) * 1.45;
    vec2 offset = (p - rockCenter) / size;
    float dist = length(offset);
    vec3 n = vec3(offset, sqrt(max(0., 1. - dist * dist)));
    float mask = 1. - smoothstep(1. - pixel / size, 1. + pixel / size, dist);
    rgb = mix(rgb, moon(n, sun), mask);
    coverage = max(coverage, mask);
  }

  vec3 center = vec3(cos(orbit), -sin(orbit) * .5, sin(orbit) * .866) * 1.31;
  vec2 q = (p - center.xy) / .112;
  float d = length(q);
  if (d < 1. + pixel * 10. && (r > 1. || center.z > surface.z)) {
    vec3 normal = vec3(q, sqrt(max(0., 1. - d * d)));
    vec3 rock = moon(normal, sun);
    rock += max(.02, dot(normal, sun)) * exp(-abs(d - 1.) * 11.) * vec3(1.1, .88, .62);
    float mask = 1. - smoothstep(1. - pixel * 9., 1. + pixel * 9., d);
    rgb = mix(rgb, rock, mask);
    coverage = max(coverage, mask);
  }
  color = vec4(rgb, max(coverage, max(rgb.r, max(rgb.g, rgb.b))));
}
