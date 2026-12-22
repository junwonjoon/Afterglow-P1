in vec3 col,N,W;
in vec2 st;
flat in int mode;
flat in int vehicle;
flat in vec4 household;
out vec4 outColor;
uniform sampler2D surfaceTex,detailTex,gardenTex,leafTex,groundTex,signTex,shadeTex,laneTex,cloudTex;
uniform sampler2D residentTex;
uniform highp sampler2DShadow shadowTex;
uniform vec2 shadowTilt;
uniform vec3 shadowCentre;
uniform float shadowMix,trainX,trainZ,onBoard,farGlass;
uniform vec4 portal;
uniform vec3 hearth;
uniform float firelight;
uniform float dampness;
vec3 pattern(vec2 uv,vec2 tile){
  return textureGrad(groundTex,tile+.004+.492*fract(uv),dFdx(uv)*.49,dFdy(uv)*.49).rgb;
}
float shadowAt(vec3 p,float lambert){
  if(shadowMix==0.)return 1.;
  vec3 q=p-shadowCentre;
  vec2 uv=.5+.5*(q.xz-q.y*shadowTilt)/shadowCentreRange;
  vec2 w=abs(uv-.5);
  float a=1.-smoothstep(.402,.494,max(w.x,w.y));
  if(a==0.)return 1.;
  float d=.5-.5*(q.y+.062+.074*(1.-lambert))/105.;
  float result=texture(shadowTex,vec3(uv,d));
  return mix(1.,result,a*shadowMix);
}
vec3 terrain(out float wet,out float spray){
  vec2 p=W.xz;
  float grain=n(p*2.6)-.5;
  float lane=texture(laneTex,(p-vec2(32.,0.))/256.).r;
  float edge=min(st.x+grain*.44,(.5-lane)*1.695+grain*.18);
  vec3 slope=abs(normalize(N));
  float steep=1.-smoothstep(.67,.92,slope.y+grain*.11);
  float grass=max(smoothstep(-.22,.26,edge),steep);
  float sand=st.y*(1.-smoothstep(.365,.664,lane));
  vec3 path=pattern(p*.38,vec2(0.));
  vec3 herbs=pattern(p*.217,vec2(.5,0.))*vec3(.76,.91,.9);
  vec3 c=mix(path,herbs,grass);
  c*=.9+.14*n(p*.267)+.06*n(p*.83);
  c*=1.-.12*exp(-edge*edge*5.)*(1.-steep);
  // Cross-fade both vertical projections on a bend. There is no switch
  // between east and north faces, even when looking up from under a ledge.
  if(slope.y<.92){
    vec2 yz=vec2(W.z,-W.y),xy=vec2(W.x,-W.y);
    float west=slope.x*slope.x;
    float side=west/(west+slope.z*slope.z+.0001);
    float level=clamp(log2(1.+length(W-eye)*.088),0.,6.);
    vec3 turf=mix(textureLod(groundTex,vec2(.504,.004)+.49*fract(xy*.217),level).rgb,
                  textureLod(groundTex,vec2(.504,.004)+.49*fract(yz*.217),level).rgb,side);
    float streak=mix(n(xy*vec2(.63,1.14)),n(yz*vec2(.63,1.14)),side);
    float chips=mix(n(xy*3.57),n(yz*3.57),side);
    float s=slope.y+.34*(streak-.52)+.15*(chips-.5);
    vec3 soil=mix(vec3(.34,.326,.305),vec3(.69,.601,.47),.63*streak+.37*chips);
    soil*=.93+.07*smoothstep(.36,.45,streak+.35*chips);
    vec3 bank=mix(soil,turf*vec3(.74,.863,.877),smoothstep(.41,.77,s));
    c=mix(c,bank,1.-smoothstep(.49,.92,slope.y));
  }
  if(sand>.001){
    vec3 grit=pattern(p*.268,vec2(0.,.5));
    c=mix(c,grit,sand);
    wet=(1.-smoothstep(.09,.62,W.y))*sand;
  }
  if(W.y<.5){
    float v=W.y-.135*sin(time*1.29+p.x*.23+p.y*.594)-.067*sin(time*1.88+p.y*.87+p.x*.74)+.075*grain;
    if(v<-.02)discard;
    float foamTex=n(p*8.4+time*.29);
    float shoreRake=smoothstep(.13,.48,n(p*vec2(4.7,9.)+time*.62));
    spray=(1.-smoothstep(.0,.099,v))*(.28+foamTex*.8)+
      (1.-smoothstep(.0,.022,abs(v-.044-.022*grain)))*shoreRake*.66+
      (1.-smoothstep(.0,.217,v))*smoothstep(.75,.961,foamTex)*.53;
  }
  return c;
}
// The projected width, including foreshortening, determines whether fine
// joinery can still be resolved. Keep light in the window as the bars fade.
float muntin(float gap,float halfWidth,float pixel){
  float w=max(pixel,.00001);
  return (1.-smoothstep(halfWidth-.5*w,halfWidth+.5*w,abs(gap)))*
    smoothstep(.38,1.22,2.*halfWidth/w);
}
// Only the light behind the screen changes. The paper texture, plants
// and wooden bars all stay in front of the projected silhouette.
vec3 passingShadow(vec3 paper,vec2 p,vec2 px,float light){
  const float scale=1.41;
  float walk=abs(household.y),aspect=abs(household.z);
  px.x*=aspect;
  float pixel=max(px.x,px.y);
  float x=((p.x-.5)*sign(household.y)*aspect-(walk-.5)*(aspect+.8))*scale;
  if(pixel>=.046||abs(x-profileCentre.x)>.46*profileSize.x)return paper;
  float phase=(walk-.34)*(aspect+.8)*7.5;
  float y=profileCentre.y+(.5-p.y)*scale-.012*cos(2.*phase);
  vec2 uv=(vec2(x,y)-profileCentre)/profileSize;
  uv=(uv+vec2(.5,.5+household.w))*vec2(.5,.25);
  vec2 footprint=px*scale*256./profileSize;
  float lod=clamp(log2(max(footprint.x,footprint.y)),0.,3.);
  float a=textureLod(residentTex,uv,lod).r;
  float b=textureLod(residentTex,uv+vec2(.5,0.),lod).r;
  float shade=mix(a,b,.5+.5*sin(phase));
  shade*=light*smoothstep(.29,.66,night)*(1.-smoothstep(.014,.046,pixel));
  return paper*(1.-shade*vec3(.182,.235,.25));
}
void main(){
  // Keep centimetre-scale details distinct at the far side of the bay.
  // Camera clipping stays at 5.7 cm, but store d / (d + 12) in the depth
  // buffer. Reciprocal clip W is interpolated even across a large triangle.
  gl_FragDepth=gl_DepthRange.near+gl_DepthRange.diff/(1.+12.*gl_FragCoord.w);
  bool upperTrack=abs(W.z-12.)<2.3;
  float tunnel=upperTrack?max(108.-W.x,W.x-182.):max(22.-W.x,W.x-292.);
  if(vehicle>=13&&tunnel>52.)discard;
  if(mode==38){
    // Fade before roomGlass drops the entire house at 31 m from its centre.
    vec3 delta=W-eye;
    float pane=1.-smoothstep(15.,25.,length(delta));
    float edge=pow(1.-abs(dot(N,normalize(delta))),3.);
    float glint=smoothstep(.93,1.,cos(19.*st.x+5.*st.y));
    outColor=vec4(mix(skyline,zenith,.2),(.054+.15*edge+.034*glint)*(1.-.48*night)*pane);
    return;
  }
  if(mode==37){
    float edge=abs(st.x-.5)*2.;
    outColor=vec4(mix(col,vec3(.47,.66,.75),.52*night),.72*(1.-smoothstep(.05,1.,edge)));
    return;
  }
  if(mode==10){
    // Only the near sheet tints an outside view. Opposite windows pick
    // up the passenger's reflections gradually as they cross the sill.
    bool inside=dot(W-eye,N)>0.;
    if(inside&&onBoard<=0.)discard;
    float dark=mix(smoothstep(3.,20.,tunnel),smoothstep(12.,26.,portal.x),onBoard);
    vec3 ray=normalize(W-eye);
    float grazing=1.-abs(dot(N,ray));
    vec3 sky=mix(sea*.64,skyline,smoothstep(-.19,.12,ray.y));
    sky=mix(sky,zenith,smoothstep(.06,.81,ray.y));
    vec2 local=W.xy-vec2(trainX,portal.z);
    if(trainZ>20.){
      mat2 level=mat2(1.,.054,-.054,1.)*inversesqrt(1.+.054*.054);
      ray.xy=level*ray.xy;
      local=level*local;
    }
    float line=abs(ray.y-.29-.06*sin(2.4*ray.x));
    float glow=exp(-line*35.)*(.5+.5*cos(11.*ray.x));
    vec3 pane=mix(mix(sky,vec3(.51,.69,.76),.24+.76*onBoard),vec3(.036,.055,.105),dark);
    pane+=vec3(.6,.416,.21)*glow*(.43+.4*night);
    if(dark>0.&&abs(N.z)>.5){
      // Continue the warm sconces behind the deep, opaque glass. Cast
      // from the eye to the tunnel wall for parallax when looking back.
      vec2 wall=local+ray.xy*((1.956-abs(W.z-trainZ))/max(.08,abs(ray.z)));
      float along=mod(portal.y+wall.x+.5*portal.w,portal.w)-.5*portal.w;
      vec2 bulb=vec2(along,1.25*(wall.y-2.25));
      float r2=dot(bulb,bulb);
      float lamp=.62*exp(-34.*r2)+.24*exp(-3.1*r2)+.06*exp(-.57*r2);
      pane+=vec3(1.,.61,.29)*lamp*dark*smoothstep(.07,.34,abs(ray.z));
    }
    float alpha=mix(.074-.037*onBoard+.155*grazing*grazing+.16*glow,1.,dark);
    if(inside)alpha*=onBoard;
    if(farGlass>0.){
      // Seat detail disappears only after the distant glass is opaque.
      float warm=smoothstep(.18,.74,night+.62*dusk)*(1.-.78*abs(N.x));
      vec3 shade=mix(vec3(.24,.41,.46),vec3(.86,.635,.382),warm);
      shade=mix(shade,sky,.42-.23*warm+.21*grazing);
      float haze=1.-exp(-length(W-eye)*air);
      shade=mix(shade,skyline,haze*.78);
      pane=mix(pane,mix(shade,vec3(.032,.041,.076),dark),farGlass);
      alpha=mix(alpha,1.,farGlass);
    }
    outColor=vec4(pane,alpha);
    return;
  }
  if(mode!=6&&W.y<-.027)discard;
  if(mode==31){
    float d=length(W-eye);
    float fade=smoothstep(.73,2.,d)*(1.-smoothstep(7.,11.,d))*
      (1.-smoothstep(3.65,4.4,abs(W.y-eye.y)));
    outColor=vec4(col*(.96-.41*night),(.148+.26*st.y)*fade*skyWeather.y);
    return;
  }
  if(mode==32){
    outColor=vec4(col,1.);
    return;
  }
  if(mode==34){
    outColor=vec4(mix(vec3(.19,.164,.168)*(1.-.59*night),col,smoothstep(0.,.85,firelight)),1.);
    return;
  }
  if(mode==35){
    float vapour=1.-smoothstep(.08,1.,length(st*2.-1.));
    outColor=vec4(col,.167*vapour);
    return;
  }
  if(mode==11){
    float k=length(st*2.-1.);
    outColor=vec4(col,.53*(1.-smoothstep(.13,1.,k)));
    return;
  }
  vec3 V=W-eye;
  float dist=length(V);
  vec3 dir=V/dist;
  vec3 normal=normalize(N);
  float lambert=sat(dot(normal,normalize(vec3(shadowTilt.x,1.,shadowTilt.y))));
  vec4 s=vec4(1.);
  float emit=0.,wet=0.,spray=0.;
  float roomLight=0.;
  bool flora=mode==3||mode==4;
  bool room=mode>=12&&mode<30;
  bool plain=room&&household.z<0.;
  int schedule=room?(mode-12)%6:0;
  vec2 uv=st;
  if(room){
    if(mode>=24)uv=.03*vec2(2.,1.)+uv*vec2(.61,.9);
    uv=.007+.486*uv;
    if(mode>=18&&mode<24)uv.x=.5-uv.x;
  }
  if(mode==1){
    s=texture(surfaceTex,st);
  }else if(mode==2||room){
    if(!plain)s=texture(detailTex,uv);
    if(uv.x<.5){
      float afternoon=1.-smoothstep(.05,.35,dusk+night);
      float hour=dusk*.69+night*.96;
      float delay=room?.091*float(schedule):.13;
      float lit=smoothstep(delay+.063,delay+.34,hour);
      if(room){
        lit*=mix(1.,household.x,smoothstep(.14,.67,night));
        roomLight=lit;
      }
      if(plain){
        float rim=smoothstep(.0,.12,min(min(st.x,1.-st.x),min(st.y,1.-st.y)));
        vec3 sky=mix(skyline,zenith,.36)*(.88-.39*st.y);
        vec3 paper=mix(vec3(.78,.454,.322),vec3(1.,.732,.424),smoothstep(.0,.68,st.y));
        s.rgb=mix(sky,paper,lit)*(.81+.19*rim);
        emit=.26+.61*lit;
      }else if(uv.y<.5){
        float pane=smoothstep(.09,.56,s.r);
        float y=dot(s.rgb,vec3(.27,.59,.14));
        vec3 blueGlass=mix(skyline,zenith,.28)*(.22+1.15*y);
        vec3 inside=mix(vec3(.238,.177,.198),vec3(1.,.695,.365),smoothstep(.18,.89,y));
        vec3 sunset=mix(s.rgb,inside,night*.95);
        s.rgb=mix(s.rgb,mix(blueGlass,sunset,lit),pane);
        emit=mix(.32,.87,lit);
      }else{
        s.rgb=mix(vec3(.74,.79,.88)*(.77+.23*s.g),s.rgb,lit);
        emit=1.06*lit;
      }
      emit-=afternoon*.08;
    }else if(st.y<.5){
      // The atlas has warm light baked into the upper paper panels.
      // Recolour the glazing only. Keep the timber, pulls and kick panels.
      float glass=(1.-smoothstep(.345,.358,st.y))*smoothstep(.012,.024,abs(st.x-.75));
      float paper=glass*smoothstep(.32,.59,s.r);
      float lit=smoothstep(.19,.53,dusk*.69+night*.96);
      vec3 sky=mix(skyline,zenith,.36)*(.86-.49*st.y);
      s.rgb=mix(s.rgb,sky*(.77+.23*s.g),paper*(1.-lit));
      emit=mix(.18*paper,.073+.44*night+.34*dusk,lit);
    }
  }else if(mode==3){
    s=texture(gardenTex,st);
    if(s.a<.36)discard;
  }else if(mode==4){
    s=texture(leafTex,st);
    if(s.a<.38-.12*smoothstep(9.,80.,dist))discard;
  }else if(mode==5){
    s=texture(groundTex,st);
  }else if(mode==6){
    s.rgb=terrain(wet,spray);
  }else if(mode==7){
    emit=1.21*smoothstep(.16,.73,night+.68*dusk);
  }else if(mode==8){
    s.rgb=pattern(st,vec2(.5))*1.23;
  }else if(mode==9){
    s=texture(signTex,vec2((floor(st.x*4.)+.5)*.5-st.x,st.y));
    if(s.a<.42)discard;
  }else if(mode==33){
    // These fixtures are on even in full daylight.
    emit=1.;
  }
  vec2 pools=texture(shadeTex,(W.xz+64.)/512.).rg;
  float ao=mode==6?1.-pools.r*.54:1.;
  float sunlit=shadowAt(W,lambert);
  float above=.83+.17*normal.y;
  vec3 daylight=ambient*above+(keyLight*(.19+.57*lambert))*sunlit*(1.-veil*.44);
  if(flora)daylight=mix(daylight,ambient+keyLight*.47,.42);
  vec3 base=col*s.rgb;
  vec3 c=base*daylight*ao;
  float warm=night+.64*dusk;
  if(mode==9)c+=base*vec3(.56,.4,.324)*pools.g*(.425+warm*.63);
  if(mode==6||mode==1||flora||mode==0){
    c+=(vec3(1.,.54,.24)*base+.038*PEACH)*pools.g*warm*(mode==6?.79:.37);
  }
  // Diffuse light cast by the passing carriage on lane walls and signs.
  // No extra light sources or extra geometry in the shadow pass.
  if(vehicle==-1&&warm>.19&&!flora&&abs(W.z-trainZ)<18.&&abs(W.x-trainX)<18.){
    float across=abs(W.z-trainZ);
    float face=clamp(.3*normal.y+normal.z*sign(trainZ-W.z),0.,1.);
    float altitude=trainZ<20.?44.65:18.65-.054*trainX;
    float pane=1.-smoothstep(1.,2.6+.246*across,abs(W.y-altitude-2.12));
    float falloff=smoothstep(1.3,2.7,across)*(1.-smoothstep(3.,18.,across));
    float x=abs(W.x-trainX);
    float cars=(1.-smoothstep(11.,17.6,x))*(.65+.35*smoothstep(0.,2.9,x));
    c+=vec3(1.,.525,.218)*(.05+.154*base.r)*face*warm*pane*falloff*cars;
  }
  if(emit>0.){
    vec3 lit=base*vec3(1.14,1.04,.99)+vec3(.09,.044,.014)*smoothstep(.21,.86,base.r);
    if((room||mode==2)&&uv.x<.5&&uv.y<.5&&schedule<4){
      float mask=smoothstep(.12,.53,base.r);
      lit=mix(lit,vec3(1.,.654,.317)*(.25+.91*base.r),mask*night*.47);
    }
    c=mix(c,lit,min(1.,emit));
  }
  if(mode==8||(mode==1&&st.x<.5&&st.y<.5)){
    vec3 R=reflect(dir,normal);
    c+=skyline*.091*smoothstep(.12,.94,R.y);
    c+=keyLight*.19*pow(sat(dot(R,sun)),16.);
  }
  if(room||mode==30){
    vec2 p=abs(st-.5),px=fwidth(st);
    if(roomLight>.55&&abs(household.y)>0.){
      c=passingShadow(c,st,px,roomLight);
    }
    float frame=muntin(p.x,.012,px.x);
    if(mode==30||(mode>=18&&mode<24)){
      frame=max(frame,max(muntin(p.x-.27,.006,px.x),muntin(p.y-.17,.016,px.y)));
    }
    c=mix(c,vec3(.36,.225,.207)*daylight,frame);
  }
  if(dampness>.001&&(mode==6||mode==5||mode==8)){
    float sheen=dampness*smoothstep(.49,.91,normal.y);
    float grazing=1.-smoothstep(.08,.85,abs(dot(dir,normal)));
    c*=1.-.137*sheen;
    c=mix(c,skyline,sheen*grazing*(.07+.14*n(W.xz*1.25)));
    c+=sheen*(.06+.34*grazing)*pools.g*PEACH*(.21+night+.48*dusk);
  }
  if(wet>0.){
    float glint=pow(max(0.,dot(normalize(dir.xz),normalize(sun.xz))),12.);
    vec3 gloss=mix(sea*1.17,horizon,.28+glint*.47);
    c=mix(c,gloss,wet*.67);
  }
  c=mix(c,vec3(.88,.95,1.)*(.44+.55*ambient.g),sat(spray));
  vec3 toFire=hearth-W;
  float heat=dot(toFire,toFire);
  if(heat<17.){
    float flicker=firelight*(.44+.61*night+.32*dusk);
    float facing=.52+.48*max(0.,dot(normal,normalize(toFire)));
    c+=vec3(1.,.394,.092)*flicker*facing*(1.-smoothstep(.0,17.,heat))/(.67+heat);
  }
  vec3 fog=mix(mist(dir),skyline,.32);
  float airDepth=1.-exp(-max(0.,dist-3.)*air);
  c=mix(c,fog,airDepth*(.86-.18*step(.6,emit)));
  c+=PEACH*pow(max(0.,dot(dir,sun)),13.)*.081*dusk*(.15+.85*airDepth);
  float railHeight=upperTrack?44.65:18.65-.054*W.x;
  if(vehicle<0&&abs(W.z-trainZ)<1.81&&abs(W.x-trainX)<14.){
    float track=railHeight;
    if(W.y<track+.01&&W.y>track-.41)c*=.5+.5*smoothstep(12.58,14.,abs(W.x-trainX));
  }
  if(vehicle==-2){
    float candle=smoothstep(.02,.84,dusk+night);
    float warmLight=.72+.10*normal.y+.06*normal.z;
    vec3 bounce=mix(vec3(.97,.96,1.02),vec3(1.16,.834,.594),candle);
    c=mix(c,base*bounce*warmLight,.48+.32*candle);
    if(mode==2&&uv.y>.5)c+=vec3(.35,.27,.17)*candle;
  }else if(vehicle==26||vehicle>=13&&onBoard>0.){
    // Keep illumination in carriage space. In the darkness of a portal
    // the reading lamps continue to light the same seat and window frame.
    float warmRoom=max(night,smoothstep(-2.,8.,portal.x));
    float overhead=.76+.14*normal.y+.066*abs(normal.x);
    vec3 lit=base*mix(vec3(1.16,1.16,1.17),vec3(1.22,1.045,.899),warmRoom)*overhead;
    vec3 bounced=mix(lit,c,.22*(1.-warmRoom));
    float roomLight=vehicle==26?mix(.92,.0,smoothstep(1.,21.,tunnel)):0.;
    c=mix(c,mode==33?vec3(1.,.95,.78):bounced,max(roomLight,onBoard));
  }else if(tunnel>-.6&&tunnel<52.2&&abs(W.z-(upperTrack?12.:166.))<2.26&&
           W.y>railHeight-1.1&&W.y<railHeight+4.72){
    float shadow=smoothstep(-.6,2.5,tunnel);
    float depth=max(0.,tunnel);
    float k=mix(1.,(.64+.32*emit)*exp(-depth*(emit>.35?.121:.281)),shadow);
    float glow=1.+.012*sin(time*.81+floor((depth+.75)/6.)*2.33);
    if(mode==33){
      c*=glow*(1.04-.62*smoothstep(3.,35.,depth));
    }else{
      c=c*k+vec3(.025,.029,.056)*(1.-k);
      // Evaluate only the nearest bay. No point lights or extra passes.
      vec2 p=vec2(abs(W.z-(upperTrack?12.:166.)),W.y-railHeight);
      float along=mod(depth+.75,6.)-3.;
      vec2 wall=(p-vec2(1.96,2.25))*vec2(1.25,.77);
      vec2 arch=(p-vec2(0.,4.41))*vec2(.75,1.);
      float lamp=exp(-dot(wall,wall))+exp(-dot(arch,arch));
      float spill=lamp*exp(-1.12*along*along)+.16*exp(-.38*along*along);
      c+=vec3(1.,.565,.248)*spill*(.31+.29*base.r)*glow*
        smoothstep(0.,.86,tunnel)*(1.-smoothstep(1.,36.,depth))*(1.-.82*sat(emit));
    }
  }
  // The whole island recedes as a single ridge, including window lights.
  if(dist>360.)c=mix(c,mix(sea*.81,skyline,.33),.93*smoothstep(360.,1080.,dist));
  outColor=vec4(grade(c),1.);
}
