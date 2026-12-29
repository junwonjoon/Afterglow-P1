layout(location=0) in vec3 position;
layout(location=1) in vec2 uv0;
layout(location=2) in vec4 paint;
layout(location=3) in vec4 normal;
uniform vec3 shadowCentre;
uniform vec2 shadowTilt;
out vec2 st;
out vec3 col,N,W;
flat out int mode;
flat out int vehicle;
flat out vec4 household;
uniform float stillRooms;
float lamp(float home,float cycle){
  float r=rand2(vec2(home,cycle+53.));
  return r<.20?0.:r<.45?.22+.12*r:.87+.13*r;
}
// Independent evening routines. The same room is sampled in world time
// for the main view, water reflection and photos, even if out of sight.
vec2 indoors(float slot,float aspect){
  float home=abs(slot);
  float seed=rand2(vec2(home,79.));
  float span=78.+86.*seed;
  float t=time+span*rand2(vec2(home,11.));
  float cycle=floor(t/span),s=mod(t,span);
  float level=mix(lamp(home,cycle-1.),lamp(home,cycle),smoothstep(0.,2.3+seed*3.2,s));
  if(slot>=0.||stillRooms>.5||night<.29||level<.56)return vec2(level,0.);
  float delay=10.+rand2(vec2(home,cycle+104.))*(span-24.);
  float walk=(s-delay)/((aspect+.8)*(1.18+.28*seed));
  float direction=rand2(vec2(home,cycle+47.))<.5?1.:-1.;
  return vec2(level,walk>0.&&walk<1.?direction*walk:0.);
}
uniform mat4 poses[26];
vec3 shadowCoord(vec3 p){
  vec3 q=p-shadowCentre;
  return vec3((q.xz-q.y*shadowTilt)/shadowCentreRange,-q.y/105.);
}
void main(){
  vec3 p=position;
  N=normal.xyz;
  vehicle=-1;
  mode=int(paint.a*255.+.5);
  if(mode>=128){mode-=128;vehicle=26;}
  else if(mode>=64){mode-=64;vehicle=-2;}
  if(mode==39){
    // The 57 mm of skirt below the water stays submerged at the crest.
    p.y+=.032*sin(time*1.27+uv0.x)+.014*sin(time*1.883-uv0.x*.35);
    mode=uv0.y>.5?7:0;
  }
  #ifndef DEPTH
  if(normal.w<-.002){
    vehicle=int(-normal.w*127.+.5)-1;
    // The saloon shares the carriage pose, with its own interior light.
    mat4 local=poses[vehicle==26?13:clamp(vehicle,0,25)];
    p=(local*vec4(position,1.)).xyz;
    N=mat3(local)*N;
  }else if(normal.w>.001){
    float wind=(sin(p.z*.56+p.x*.213+time*1.4)+.52*sin(p.y*.78+time*2.13)+sin(p.z*.46+time*.56))*.215;
    p.x+=normal.w*wind;
    p.z+=normal.w*wind*.46;
    p.y+=normal.w*.084*sin(p.x*2.+time*1.7);
  }
  vec3 v=p-eye;
  float z=dot(v,fw);
  // Infinite far plane. The custom depth in solid.glsl still preserves
  // close-up joinery, without slicing the village off at 518 metres.
  gl_Position=vec4(dot(v,rightV)/lens.x,dot(v,upV)/lens.y,z-.114,z);
  #else
  gl_Position=vec4(shadowCoord(p),1.);
  #endif
  st=uv0;
  household=vec4(1.,0.,1.,0.);
  if(mode>=12&&mode<=30){
    float room=floor(st.x*.5);
    st.x-=room*2.;
    float packedAspect=floor(st.y*.5);
    st.y-=packedAspect*2.;
    float aspect=mod(abs(packedAspect),512.)*.01;
    household=vec4(indoors(room,aspect),sign(packedAspect)*aspect,floor(abs(packedAspect)/512.));
  }
  col=paint.rgb;
  #ifndef DEPTH
  // Slow, spatially offset variations on luminous surfaces and halos only.
  // Local coordinates keep the light steady as a carriage moves.
  if(mode==7||(mode==2&&(uv0.x<.5||uv0.y<.5))||(mode>=12&&mode<30)){
    float phase=dot(position,vec3(.39,.18,.25));
    float pulse=.68*sin(time*.81+phase)+.32*sin(time*1.41-.57*phase);
    float amount=mode==7||mode==2&&uv0.y>.5?.042:.017;
    col*=1.+amount*pulse*smoothstep(.16,.73,night+.68*dusk);
  }
  #endif
  W=p;
}
