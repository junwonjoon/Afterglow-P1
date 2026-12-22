// Orthographic portrait in metres. Face towards increasing window U.
layout(location=0) in vec3 position;
void main(){
  vec2 p=(vec2(-position.x,position.y)-profileCentre)/profileSize;
  gl_Position=vec4(2.*p,0.,1.);
}
