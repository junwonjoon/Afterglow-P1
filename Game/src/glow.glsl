in vec2 st;
in vec3 col;
out vec4 outColor;
void main(){
  gl_FragDepth=gl_DepthRange.near+gl_DepthRange.diff/(1.+12.*gl_FragCoord.w);
  vec2 q=st*2.-1.;
  float r=length(q);
  float a=(.52*exp(-r*5.)+.3*exp(-r*19.))*(1.-smoothstep(.6,1.,r));
  outColor=vec4(col,a);
}
