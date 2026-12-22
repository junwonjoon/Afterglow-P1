precision highp float;
precision highp sampler2D;
uniform vec3 eye,fw,rightV,upV;
uniform vec2 lens;
uniform float time,night,dusk,veil,quality,air;
uniform vec3 skyWeather;
uniform vec3 sun,moon,zenith,skyline,horizon,sea,ambient,keyLight;
uniform sampler2D randomTex;
const float PI=3.141592654;
const vec3 PEACH=vec3(1.,.657,.389);
// Orthographic frame in metres, shared by the pose bake and window UVs.
const vec2 profileCentre=vec2(.035,1.335),profileSize=vec2(1.12,1.66);
float sat(float a){return clamp(a,0.,1.);}
float square(float x){return x*x;}
float rand2(vec2 s){
  vec3 p=fract(vec3(s.xyx)*vec3(.1031,.103,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float n(vec2 p){return textureLod(randomTex,(p+.5)/256.,0.).r;}
// Shared angular map for the sky and window reflections.
vec4 cloudBanks(float heading,float altitude){
  float a=fract((heading+.46-time*.00063)/(2.*PI)*4.);
  float b=fract((heading+1.55-time*.00116)/(2.*PI)*3.);
  float softT=sin(time*.045+heading*5.);
  float height=asin(clamp(altitude,-1.,1.));
  float vary=.82+.18*sin(heading*2.-time*.001);
  return vec4(1.-b,.973-height/(.295*mix(.43,1.,vary))+.018*softT,
              a,1.035-height/(.69*vary)+.009*softT);
}
vec3 grade(vec3 c){
  float y=dot(c,vec3(.24,.63,.13));
  c=mix(vec3(y),c,1.065);
  c+=vec3(.009,.013,.031)*(1.-sat(y*2.3));
  return c;
}
vec3 mist(vec3 dir){
  float edge=pow(max(0.,dot(dir.xz,sun.xz)),4.);
  return mix(skyline,horizon,.42+.58*edge);
}

uniform float shadowCentreRange;
