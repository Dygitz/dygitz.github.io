float lit(float a) { return clamp(a, 0., 1.); }
vec3 enamelColor(vec3 N, vec3 V, vec4 paint) {
  vec3 R = reflect(-V, N);
  float gloss = abs(paint.w);
  float fresnel = pow(1. - lit(dot(N, V)), 3.);
  vec3 key = normalize(vec3(-.78, 1., .58));
  vec3 hot = normalize(vec3(-.85, .44, -.78));
  vec3 cool = normalize(vec3(.8, -.45, -.63));
  float light = dot(key, N);
  float edge = lit(dot(N, hot));
  float rim = lit(dot(N, cool));
  vec3 diffuse = vec3(.113,.145,.252) + vec3(.17,.19,.255) * (.52 + .48*N.y);
  diffuse += vec3(.774,.686,.572) * smoothstep(-.53,.95,light);
  diffuse += vec3(.21,.29,.451) * pow(lit(-N.y), 3.);
  diffuse += vec3(.16,.219,.31) * pow(lit(N.x), 2.);
  diffuse += vec3(.4,.232,.149) * edge;
  vec3 c = paint.rgb * diffuse;
  float spec = pow(lit(dot(R,key)), 16.) * .26 + pow(lit(dot(R,key)), 190.) * .92;
  spec += .09 * smoothstep(.7,.73,R.y);
  c += vec3(1.,.97,.93) * spec * gloss;
  c += vec3(.52,.74,1.) * pow(lit(dot(R, cool)),26.) * gloss;
  c += vec3(.25,.61,1.) * (rim * rim * .36 + fresnel * (.27 + .47*gloss)) * (1.-edge);
  c += vec3(1.,.64,.32) * (pow(edge,4.) * .79 + edge * fresnel);
  if (paint.w < 0.) c = paint.rgb * (1. - paint.w * .1);
  // Gentle highlight shoulder keeps the seams in sunlit white ceramics.
  vec3 h=max(c-.785,0.);
  return min(c,vec3(.785)) + h/(1.+3.25*h);
}
