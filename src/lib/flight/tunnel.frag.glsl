varying vec2 tube;
uniform sampler2D field;
uniform float seconds;
uniform float distanceFlown;
uniform float strength;

// Light runs down the inside of the transfer tunnel. Its strips are anchored
// in tunnel space so scrubbing backwards retraces the same sequence of lights.
void main(){
  float depth=1.-tube.y;
  float turn=tube.x-.117*depth+.048*seconds;
  float a=turn*6.2831853;
  float t=distanceFlown*.042+seconds*.035;
  vec2 curl=vec2(cos(a),sin(a));
  vec3 fog=texture2D(field,curl*(.36+depth*.134)+vec2(t,depth*.31)).rgb;
  float seam=depth+.032*fog.g;
  float nearEnd=smoothstep(.0,.1,depth)*(1.-smoothstep(.41,1.,depth));
  float lane=turn*114. + 1.2*fog.b;
  float haze=smoothstep(.25,.86,fog.r*.46+fog.b*.69);
  float light=smoothstep(.72,.975,cos(lane*6.2831853));
  float pulse=smoothstep(.31,.99,sin(26.1*seam+lane*.025+t*5.6));
  float coil=pow(max(0.,sin(49.*seam+3.*a+seconds*2.5)),18.);
  vec3 blue=mix(vec3(.053,.15,.43),vec3(.077,.776,1.),haze);
  vec3 plasma=mix(blue,vec3(.6,.16,1.),smoothstep(.1,.93,depth+.31*fog.r));
  float tail=haze*.62+.14+light*pulse*.58+coil*.43;
  vec3 glow=plasma*tail+vec3(.85,.5,.23)*light*pow(pulse,9.)*.55;
  gl_FragColor=vec4(glow,strength*nearEnd);
}
