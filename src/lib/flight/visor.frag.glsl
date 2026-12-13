varying vec3 surface;
varying vec3 view;
varying vec3 norm;
uniform vec2 gaze;
uniform float blink;
uniform float joy;
uniform float scan;
uniform float time;

float capsule(vec2 p, float r, float extent) {
  p.y -= clamp(p.y, -extent, extent);
  return length(p) - r;
}

void main() {
  vec3 N = normalize(norm);
  vec3 R = reflect(-normalize(view), N);
  float f = 1. - clamp(dot(normalize(view), N),0.,1.);
  float fresnel = f * f;
  float panel = surface.z;
  vec3 shell = enamelColor(N,normalize(view),vec4(1.,.978,.95,.6));
  float metal = smoothstep(.539,.553,panel)-smoothstep(.575,.59,panel);
  shell = mix(shell, enamelColor(N,normalize(view),vec4(.6,.639,.704,.93)),metal);
  shell = mix(shell,vec3(.053,.072,.129),smoothstep(.566,.58,panel));
  shell += vec3(.48,.66,.77)*smoothstep(.603,.61,panel)*(1.-smoothstep(.61,.622,panel));
  if(panel < .61) {gl_FragColor=vec4(shell,1.);return;}
  vec2 uv = surface.xy;
  vec3 glass = mix(vec3(.009,.017,.052), vec3(.029,.076,.135), smoothstep(.08,.8,R.y));
  glass += vec3(.032,.048,.074)*smoothstep(.51,.54,R.y-.22*R.x);
  glass += vec3(.055,.062,.11)*smoothstep(.86,.93, R.y);
  glass += vec3(.06,.1,.18)*smoothstep(.28,.76, -R.y);
  // Sun, limb and long strip lights slide across the curved glass as it tilts.
  float horizon = R.y + .76 + .26*R.x + .14*R.x*R.x;
  glass += vec3(.23,.44,.81) * exp(-abs(horizon)*27.) * (.23 + fresnel);
  glass += vec3(.1,.19,.35) * (1. - smoothstep(-.35,.0,horizon)) * .42;
  glass += vec3(.06,.23,.39) * fresnel;
  float sun = clamp(dot(R, normalize(vec3(-.88,.52,-.2))), 0.,1.);
  glass += vec3(1.,.6,.37) * (pow(sun,45.) * .68 + pow(sun,550.)*.9);
  glass += vec3(.54,.76,1.) * smoothstep(.967,.982, R.x + .22*R.y) * .48;
  glass += vec3(.84,.9,1.) * smoothstep(.998,1.,dot(R,normalize(vec3(-.43,.82,.36)))) * .67;
  glass += vec3(.33,.68,1.) * pow(f,5.);

  vec2 p = uv - gaze - vec2(0.,.064);

  p.x = abs(p.x) - .39;
  p.y += abs(p.x)*.035;
  vec2 q = p;
  q.y /= max(.15,blink);
  float pill = capsule(q,.084,.104);
  float happy = max(abs(length((p + vec2(0.,.066))*vec2(1.,.92)) - .118) - .04, -.049 - p.y);
  float eye = mix(pill, happy, joy);
  float pixels = .97+.03*cos(520.*p.y);
  vec3 blue = mix(vec3(.07,.81,1.),vec3(1.,.56,.12),scan);
  float led = 1. - smoothstep(-.004,.006,eye);
  glass += blue * (led * .88 * pixels + exp(-abs(eye)*24.) * .33 + .22*exp(-length(p)*3.8));
  glass += vec3(.42,.88,1.) * (1. - smoothstep(-.036,.002,eye)) * (.77 + .22*p.y);
  // Smile and two dashes under each eye.
  vec2 m = uv - gaze*.7 + vec2(0.,.173);
  float smile = max(abs(length(vec2(m.x, m.y-.044)) - .122) - .013, max(abs(m.x) - .091,m.y+.021));
  glass += blue * (.85 * (1. - smoothstep(-.002,.006,smile)) + .37*exp(-abs(smile)*40.));
  float cheek = capsule(vec2(p.y+.218,p.x-.17),.017,.046);
  glass += vec3(.85,.2,.084)*(.48 + joy*.5) * (1. - smoothstep(-.003,.005,cheek));
  glass += blue*.045*pow(max(0.,cos(uv.y*15.+time*2.)),12.);
  gl_FragColor = vec4(mix(shell,glass,smoothstep(.622,.636,panel)),1.);
}
