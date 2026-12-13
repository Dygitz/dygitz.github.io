uniform sampler2D globe;
uniform float seconds;
uniform float overview;
uniform vec3 lightDir;
varying vec3 vNormal;
varying vec2 coordinates;

void main() {
  vec3 n = normalize(vNormal);
  vec2 uv = coordinates;
  vec3 map = texture2D(globe,uv).rgb;
  float cloud=texture2D(globe,uv+vec2(seconds*.00096,0.)).g;
  float land = smoothstep(.31,.47,map.r);
  float night = dot(n,lightDir);
  float lit = smoothstep(-.36,.71,night);
  float edge = 1.-clamp(n.z,0.,1.);
  vec3 ocean = vec3(.028,.109,.254) + vec3(.12,.25,.39)*max(.0,.33-map.r);
  ocean += vec3(.013,.11,.226)*smoothstep(.18,.32,map.r);
  vec3 ground = mix(vec3(.12,.29,.394),vec3(.36,.58,.69),smoothstep(.48,.99,map.r));
  vec3 color = mix(ocean,ground,land);
  color *= vec3(.215,.28,.41)+vec3(1.05,.96,.98)*lit;
  float c = smoothstep(.207,.76,cloud);
  color = mix(color, vec3(.99,.94,.9)*lit + vec3(.07,.116,.17), c*(.61-overview*.28));
  color += vec3(1.5,.84,.32) * map.b * (1. - .93*lit)*(1.-.8*c);
  // A fine latitude/longitude grid rises as the camera leaves low orbit.
  vec2 angular = uv * vec2(24.,12.);
  vec2 grid = abs(fract(angular - .5) - .5) / max(fwidth(angular),.0001);
  float line = 1. - smoothstep(.1,1.,min(grid.x,grid.y));
  color += line*vec3(.055,.12,.17)*overview;
  color *= mix(.71,1.,overview);
  color += vec3(.018,.136,.33)*pow(edge,1.26);
  color += vec3(.32,.63,1.)*pow(edge,7.)*mix(.38,.92,lit);
  color += vec3(.87,.89,.96)*pow(edge,18.);
  color += vec3(.74,.28,.1)*pow(max(0.,night),42.)*edge*edge;
  gl_FragColor=vec4(color,1.);
}
