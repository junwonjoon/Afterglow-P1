uniform sampler2D residentTex;
uniform vec2 axis;
out float mask;
void main(){
  vec2 size=vec2(textureSize(residentTex,0));
  vec2 uv=gl_FragCoord.xy/size;
  // The two passes spread the light evenly despite the non-square
  // projection. Padding keeps the kernels away from visible neighbours.
  vec2 stride=axis*.018/(profileSize*vec2(2.,4.));
  float sum=0.,weight=0.;
  for(int i=-8;i<=8;i++){
    float r=float(i)/3.;
    float w=exp(-.5*r*r);
    sum+=w*texture(residentTex,uv+stride*r).r;
    weight+=w;
  }
  mask=sum/weight;
}
