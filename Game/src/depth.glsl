flat in int mode;
in vec2 st;
uniform sampler2D gardenTex,leafTex;
void main(){
  if(mode==3&&texture(gardenTex,st).a<.46)discard;
  if(mode==4&&texture(leafTex,st).a<.43)discard;
}
