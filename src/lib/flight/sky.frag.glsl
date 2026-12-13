varying vec2 vUv;
uniform sampler2D field;
uniform vec2 drift;
uniform float dust;
uniform float aspect;
uniform float flight;
uniform float arrival;
uniform float seconds;
uniform vec2 sun;

void main() {
  vec2 p = (vUv-.5)*vec2(aspect,1.);
  vec2 q = p + drift;
  float band = q.x*.69 - q.y*.76 - .29 + .05*sin(q.x*7.4+1.);
  vec2 uv = vec2(q.x*.66-q.y*.75,q.y*.66+q.x*.75);
  vec3 swirl = texture2D(field,uv*.32+vec2(.72, .26)).rgb-.5;
  vec3 fog = texture2D(field,uv*vec2(.48,.3) + .072*swirl.xy + .001*seconds).rgb;
  vec3 wisps = texture2D(field,uv*.96 + .077*fog.rg).rgb;
  float lace = .48*fog.r+.22*wisps.r+.2*swirl.b+.23*wisps.b;
  float arch = exp(-pow(abs(band + .11*fog.b + .08*swirl.r)*2.98,1.46));
  float spark = smoothstep(.28,.87,lace)*arch;
  float side = smoothstep(-.56,.5,p.x);
  float wake = smoothstep(.1,.72,dust);
  vec3 base = vec3(.011,.017,.061) + vec3(.009,.012,.034)*fog.g;
  vec3 ink = mix(vec3(.075,.112,.32),vec3(.225,.046,.102),wake);
  vec3 indigo = mix(vec3(.157,.21,.69),vec3(.64,.167,.046),wake);
  vec3 violet = mix(vec3(.31,.167,.54),vec3(.42,.074,.32),wake);
  vec3 nebula = mix(indigo, violet, smoothstep(.24,.87, fog.b + .27*swirl.b));
  vec3 sky = base + ink*(arch*.62+.35*side)*(.62+.78*swirl.r);
  sky += nebula * spark * .8 + vec3(.24,.42,.72)*pow(spark,2.)*.67;
  sky += vec3(.04,.07,.16)*flight*pow(max(0.,1.-length(p)),2.);
  sky *= .78 + .2*side;
  sky *= 1. - .56*smoothstep(.38,.87,vUv.x)*smoothstep(.17,.27,abs(drift.x));
  sky += vec3(.002,.007,.023);
  // The low horizon turns rose as we descend to the receiver.
  float blaze = 1. - smoothstep(-.32,.66,p.y);
  sky = mix(sky, sky*.66+vec3(.331,.077,.094)*pow(blaze,2.) +
    vec3(.18,.118,.26)*pow(blaze,1.4) + vec3(.35,.26,.23)*pow(blaze,5.), arrival);
  vec2 ray = (vUv-sun)*vec2(aspect,1.);
  float ring = length(ray);
  sky += vec3(.57,.196,.084)*exp(-ring*5.8) + vec3(.58,.24,.12)*exp(-ring*18.);
  float grain = fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233))) * 43758.5453);
  gl_FragColor = vec4(sky + (grain-.5)*.011,1.);
}
