// Layered painted cumulus, thin high cloud, distant islands and water share
// the same ray as the village. Coordinates on the ocean are in world metres.
in vec2 screen;
uniform sampler2D cloudTex,bayTex;
uniform float mirrorStrength;
uniform vec4 boatWake,meteor;
uniform vec3 ripples[4],splash[2],fishWave[4];
out vec4 outColor;
float stars(vec2 pos, float density,float threshold,float size){
  vec2 uv=pos*density,cell=floor(uv);
  float a=rand2(cell), b=rand2(cell+32.2), mag=rand2(cell+72.63);
  vec2 pt=fract(uv)-(.16+.68*vec2(a,b));
  float r=length(pt)/size;
  float light=1.-smoothstep(.07,1.+mag,r);
  light+=.17*exp(-r*.63);
  if(mag>.95&&density<40.){
    vec2 streak=abs(pt)/size;
    light+=.41*exp(-min(streak.x,streak.y)*3.-max(streak.x,streak.y)*.44);
  }
  return light*step(threshold,rand2(cell+3.3))*(.49+.52*mag)*(.9+.1*sin(time*b*2.+a*89.));
}
vec3 starlight(vec3 ray){
  vec2 uv=ray.xz/(1.+ray.y);
  float m=stars(uv,27.,.796,.0185);
  if(quality>.65)m+=stars(uv,61.,.743,.029)*.65;
  vec3 light=mix(vec3(1.,.85,.72),vec3(.79,.9,1.),n(uv*62.))*m;
  // A luminous, broken band well above the horizon. Use directions instead
  // of screen coordinates so stars remain fixed when the player looks up.
  if(night>.36){
    float f=dot(ray,normalize(vec3(.679,.203,-.491)));
    vec2 q=uv*7.4;
    float ridge=n(q)*.53+.23*n(q*2.17)+.161*n(q*5.63)+.08*n(q*17.3);
    float band=exp(-square((f+.24*(ridge-.5))*4.9));
    vec3 cloud=mix(vec3(.22,.346,.615),vec3(.6,.347,.66),n(q*.616));
    vec3 bright=cloud*(.27*ridge+.11*n(q*3.5)+.213*smoothstep(.39,.714,ridge));
    float sparkle=stars(uv,128.,.782,.061);
    light+=smoothstep(.36,.87,night)*band*(bright*.71+.5*sparkle);
  }
  return light;
}
vec3 clouds(vec3 bg,vec2 pos,float alpha,float distanceLight) {
  if(pos.x<=0.||pos.x>=1.||pos.y<=0.||pos.y>=1.) return bg;
  float border=smoothstep(.0,.052,min(min(pos.x,1.-pos.x),min(pos.y,1.-pos.y)));
  vec4 cloud=textureLod(cloudTex,pos,quality<.65?1.15:.15);
  float l=dot(cloud.rgb,vec3(.32,.56,.12));
  vec3 dayCloud=mix(skyline*.78,vec3(1.,.993,.94),smoothstep(.12,.96,l));
  vec3 col=mix(dayCloud,cloud.rgb*(vec3(.94,.9,.99)+PEACH*.126*distanceLight),dusk);
  vec3 blue=mix(vec3(.135,.185,.366),vec3(.63,.73,.932),l*l);
  col=mix(col,blue*.78,night);
  col=mix(col,bg,.08);
  return mix(bg,col,alpha*border*cloud.a);
}
vec3 skyColor(vec3 ray,float heading) {
  float alt=max(ray.y,0.);
  float toSun=max(0.,dot(ray,sun));
  float sunGlow=pow(toSun,10.);
  float az=atan(sun.x,sun.z);
  float gold=pow(.5+.5*cos(az-heading),4.);
  vec3 edge=mix(skyline,horizon,.29+.71*gold);
  float h=pow(smoothstep(-.018,.76,alt),.46);
  vec3 c=mix(edge,skyline,smoothstep(.0,.225,alt));
  c=mix(c,zenith,h*.96);
  c+=dusk*vec3(.01,.126,.19)*exp(-square((alt-.224)*6.2));
  c+=vec3(.095,.032,.078)*dusk*exp(-square((alt-.075)*26.));
  float daystar=smoothstep(-.115,.016,sun.y)*(1.-night)*(1.-.93*skyWeather.x);
  float radius=length(ray-sun);
  vec3 shine=mix(PEACH,vec3(1.,.92,.82),smoothstep(.06,.48,sun.y));
  c+=shine*daystar*(.205*sunGlow+.23*exp(-8.5*radius)+.5*exp(-31.*radius));
  c=mix(c,vec3(1.23,1.11,.93),(1.-smoothstep(.014,.016,radius))*daystar);
  if(alt>.008){
    vec2 uv=ray.xz/(.22+ray.y);
    float opacity=(night+.365*dusk*smoothstep(.184,.52,alt))*(1.-skyWeather.x);
    if(opacity>.001)c+=starlight(ray)*opacity*smoothstep(.018,.214,alt);
    float md=distance(ray,moon);
    c+=vec3(.66,.78,1.)*night*(exp(-md*10.)*.4+exp(-md*29.)*.48);
    c=mix(c,vec3(.99,.976,.842)*(.9+.1*n(uv*173.)),(1.-smoothstep(.017,.0182,md))*night);
    // World-space trail. The moon, clouds and horizon keep their own light.
    float k=meteor.z;
    if(k>=0.&&night>.46){
      vec2 p=vec2((heading-meteor.x)*meteor.w,alt-meteor.y)-vec2(.29,-.152)*(k-.84);
      float t=dot(p,vec2(-.886,.464));
      float line=abs(dot(p,vec2(.464,.886)));
      float tail=exp(-line*816.)*smoothstep(-.004,.001,t)*(1.-smoothstep(.0,.161,t));
      float spark=exp(-length(p)*412.);
      c+=vec3(.75,.86,1.)*(.94*tail+.84*spark)*sin(k*1.88)*opacity;
    }
  }
  // Extremely slow, differently sized repeating banks; the opposite shore
  // uses the same paint reversed in order to keep the wrap continuous.
  vec4 banks=cloudBanks(heading,ray.y);
  float height=asin(clamp(ray.y,-1.,1.));
  vec2 gap=vec2(heading*5.+time*-.005,height*35.+time*.004);
  float streak=n(gap)*.55+n(gap*2.45)*.28+n(gap*5.9)*.17;
  float cirrus=smoothstep(.54,.79,streak)*(1.-smoothstep(.13,.63,alt))*smoothstep(.014,.075,alt);
  c=mix(c,mix(vec3(1.,.797,.71),skyline+.1,night),cirrus*(.49-.24*night));
  c=clouds(c,banks.xy,.8,gold);
  c=clouds(c,banks.zw,.975,gold);
  c+=shine*(daystar*(.055*sunGlow+.21*exp(-27.*radius))*(1.-veil*.67));
  c+=vec3(.035,.061,.148)*night*pow(max(0.,dot(ray,moon)),7.);
  c=mix(c,edge,(1.-smoothstep(-.009,.028,ray.y))*.64);
  if(skyWeather.x>.001){
    vec2 deck=ray.xz/(alt+.236)*2.08+time*vec2(.016,.004);
    float mass=.53*n(deck)+.31*n(deck*2.27)+.16*n(deck*5.63);
    vec3 overcast=mix(skyline,horizon,.35)*(1.175-.66*alt+.54*(mass-.5));
    float veil=smoothstep(.02,.64,mass+.19*skyWeather.y);
    c=mix(c,overcast,skyWeather.x*(.28+.66*veil));
  }
  return c;
}
// Fine, broken strokes stretched parallel to the coast. Close bands travel
// towards shore. The harbour only gets a little of the open swell.
vec3 ocean(vec3 ray,float heading,vec3 sky){
  float t=eye.y/max(.00008,-ray.y);
  vec2 p=eye.xz+t*ray.xz;
  float shore=1.-smoothstep(0.,95.,t);
  float calm=smoothstep(173.,223.,p.x)*(1.-smoothstep(224.,249.,p.y));
  float speed=time*(1.-.37*calm);
  vec2 uv=p*vec2(1.3,4.5);
  vec2 big=vec2(p.x*.065,p.y*.167+speed*.196);
  float low=n(big);
  float ripple=n(uv*.49+vec2(speed*.24,speed*.85+low));
  float high=n(uv*1.62+vec2(-speed*.36,speed*2.2+low*2.));
  // Distant waves change angular frequency smoothly, avoiding moire.
  vec2 angular=vec2(heading*65.,ray.y*1400.);
  float distant=n(angular+vec2(-time*.42,time*.61))+n(angular*2.53-vec2(time*.33,-time*.9))*.45;
  float detail=smoothstep(24.,176.,t);
  float wave=mix(.24*low+.42*ripple+.34*high,distant*.693,detail);
  vec2 q=p*vec2(4.2,14.3);
  float stroke=n(q+vec2(2.*low-speed*.9,3.*ripple+speed*2.1));
  float warp=n(uv*.22+vec2(.071,.25)*time+low*2.);
  float phase=p.y*7.4+speed*2.06+warp*5.52+low*7.2;
  float comb=.5+.5*sin(phase+ripple*4.+stroke*1.61);
  wave=mix(mix(wave,.48*wave+.29*stroke+.23*comb,1.-detail),.475,detail*.23);
  float tilt=(wave-.5)*(1.-.45*calm);
  float haze=exp(-abs(ray.y)*30.);
  float chop=n(p*vec2(1.13,7.)+vec2(speed*.18,speed*.91+1.9*low));
  float close=1.-smoothstep(6.,49.,t);
  float ridges=(sin(phase*1.85-chop*4.15+high*2.73)+.52*sin(p.x*2.8+p.y*16.4+low*8.+time*3.22+stroke*3.6))*.64;
  ridges=mix(2.*wave-1.,ridges,close);
  vec3 refl=mix(skyline,horizon,.33+.67*pow(max(0.,cos(heading-atan(sun.x,sun.z))),4.));
  vec3 color=mix(sea,refl,.27+.65*haze);
  color=mix(color,vec3(.048,.57,.68)*ambient,.72*shore);
  color+=tilt*vec3(.225,.36,.47)*(.91-.44*night);
  color+=vec3(.052,.069,.077)*ridges*close*(1.-.71*night);
  float objectLight=0.;
  if(mirrorStrength>0.){
    vec2 uv2=screen*.5+.5;
    vec2 drift=vec2((high-.5)*.013,(.7*tilt+.055*ridges+.27*chop-.14)*.079);
    drift*=.24+.36*shore+.62*close-.15*calm;
    vec4 sampleA=textureLod(bayTex,clamp(uv2+drift,.001,.999),0.);
    float opacity=mirrorStrength*smoothstep(.0,.013,-ray.y);
    objectLight=opacity*sampleA.a;
    vec3 surface=sampleA.rgb*vec3(.73,.84,.98)+sea*.15;
    color=mix(color,surface,objectLight*(.76+.12*low));
    color+=vec3(.05,.13,.18)*tilt;
    float crest=smoothstep(.57,.86,ridges)*smoothstep(.48,.85,stroke+.22*high);
    color+=crest*vec3(.244,.305,.349)*close*(1.-.72*night);
  }
  float sunSpot=length(normalize(ray.xz)-normalize(sun.xz));
  float moonSpot=length(normalize(ray.xz)-normalize(moon.xz));
  float spec=mix(sunSpot,moonSpot,night)+.021*(1.-detail)*(chop-.5);
  float spread=.044+.29*abs(ray.y);
  float lane=exp(-square((spec+tilt*.21)/spread));
  float flare=exp(-square(spec/(spread*3.3)));
  vec3 light=mix(mix(vec3(1.,.92,.81),vec3(1.,.52,.271),dusk),vec3(.48,.72,1.),night);
  float strip=max(smoothstep(-.148,.043,sun.y),night*.8);
  float fleck=smoothstep(.56,.77,wave+.135*lane);
  color+=light*strip*(.09*flare+.17*lane+fleck*lane*1.02)*(.97-.38*veil)*(1.-.9*objectLight);
  color+=mix(vec3(.8,.92,.99),light,.43)*smoothstep(.731,.875,wave)*(.1+.23*strip);
  // Broken vertical reflections of the quay lamps and beacon.
  if(t<530.&&p.y>209.){
    for(int j=0;j<4;j++){
      float x=j==3?260.:198.+float(j)*13.;
      vec2 d=vec2(x,j==3?222.:213.)-eye.xz;
      float g=distance(normalize(d),normalize(ray.xz));
      float f=exp(-g*126./(.56+wave*2.))*smoothstep(0.,.055,ray.y+eye.y/length(d));
      color+=PEACH*f*(night+dusk*.44)*(.07+smoothstep(.48,.71,wave)*.7);
    }
  }
  if(t<19.&&ripples[0].z>=0.){
    float rings=0.;
    for(int j=0;j<4;j++){
      float age=ripples[j].z;
      if(age<0.)break;
      float r=length(p-ripples[j].xy)+.021*(high-.5);
      float d=r-(.048+age*(.77-.193*age));
      float width=.024+.002*max(0.,t-5.);
      float front=exp(-square(d/width))-.57*exp(-square((d+width*1.13)/(width*1.37)));
      float inner=exp(-square((d+.136)/.019))*.42;
      rings+=(front+inner)*(1.-smoothstep(.035,1.11,age));
    }
    color+=rings*vec3(.38,.47,.52)*(.37+.63*ripple)*(1.-night*.49);
  }
  if(abs(boatWake.w)>.014&&t<18.){
    vec2 delta=p-boatWake.xy;
    vec2 along=vec2(sin(boatWake.z),cos(boatWake.z))*sign(boatWake.w);
    float across=abs(dot(delta,vec2(-along.y,along.x)));
    float behind=-dot(delta,along);
    float f=smoothstep(-2.5,.3,behind)*(1.-smoothstep(1.,10.,behind));
    float broken=.25+.75*smoothstep(.29,.8,stroke+.20*ripple);
    float width=.72+.24*behind+.043*sin(behind*6.-time*4.)+.14*low;
    float eddy=exp(-square((across-width)/(.16+.3*high)))*f;
    float churn=exp(-square(across/.68))*smoothstep(2.6,3.6,behind)*(1.-smoothstep(3.,9.,behind));
    color=mix(color,vec3(.78,.96,1.)*(1.-.54*night),(.82*eddy+.52*churn)*broken*abs(boatWake.w));
  }
  if(t<24.&&fishWave[0].z>=0.)for(int i=0;i<4;i++){
    float age=fishWave[i].z;
    if(age<0.)break;
    float r=length(p-fishWave[i].xy)+.028*(high-.5);
    float ring=r-.062-age*(1.014-.125*age);
    float light=exp(-square(ring/.04))+.56*exp(-square((ring+.21)/.027));
    color+=vec3(.52,.71,.76)*light*(.41+.55*wave)*(1.-smoothstep(.07,1.89,age))*(1.-night*.45);
  }
  if(splash[0].z>=0.){
    for(int j=0;j<2;j++){
      float age=splash[j].z;
      if(age<0.||age>2.42)continue;
      vec2 d=p-splash[j].xy;
      float r=length(d)+.16*(wave-.52);
      if(r>4.6)continue;
      float u=r-.2-age*(2.4-.31*age);
      float broken=.49+.51*smoothstep(.18,.51,n(p*2.43));
      float ring=exp(-square(u/.107))+.64*exp(-square((u+.53)/.14));
      float foam=(1.-smoothstep(.48,1.43,r))*(1.-smoothstep(.16,1.51,age));
      color=mix(color,vec3(.88,.98,1.)*(1.-.48*night),sat((ring*.69+foam*.93)*
          (1.-smoothstep(.46,2.42,age))*broken*(j==0?.73:1.)));
    }
  }
  if(skyWeather.y>.001&&t<23.){
    vec2 cell=p*1.39;
    float seed=rand2(floor(cell)),age=fract(time*1.43+seed*45.);
    float ring=length(fract(cell)-.5)-age*.36;
    color+=vec3(.26,.37,.44)*exp(-square(ring/.033))*(1.-age)*skyWeather.y*(1.-smoothstep(9.,23.,t));
  }
  return mix(color,sky,haze*.51);
}
float mountain(float a,float scale,float seed){
  vec2 p=vec2(cos(a),sin(a))*scale+seed;
  return n(p)*.52+n(p*2.2)*.29+n(p*5.63)*.124+n(p*16.)*.045+n(p*38.)*.021;
}
void main(){
  vec3 ray=normalize(fw+rightV*(screen.x*lens.x)+upV*(screen.y*lens.y));
  float heading=atan(ray.x,ray.z);
  vec3 c;
  if(ray.y>-.002)c=skyColor(ray,heading);
  else c=ocean(ray,heading,mist(ray));
  if(ray.y>-.105&&ray.y<.29){
    float base=eye.y*.00062;
    float m=mountain(heading,7.,0.);
    float front=abs(heading-.11);
    float h=(.075*m+.054*(1.-ray.z)-.009)*smoothstep(.04,.48,front)-.003;
    vec3 farColor=mix(mix(skyline,horizon,.63),vec3(.26,.311,.578)*ambient,.47);
    if(ray.y>-base*.5)c=mix(c,farColor,1.-smoothstep(h-base*.5,h-base*.5+.002,ray.y));
    float foothills=mountain(heading,4.7,40.7);
    float edge=(.149*foothills+.14*(1.-ray.z)-.016)*smoothstep(.28,.77,front)-.014;
    vec3 hills=mix(vec3(.18,.291,.50)*ambient,skyline,.36+.95*max(0.,ray.y));
    float land=mountain(heading-1.46*ray.y,18.,13.7);
    hills+=vec3(.066,.072,.091)*(land-.51);
    hills+=.052*foothills;
    if(ray.y>-base)c=mix(c,hills,1.-smoothstep(edge-base,edge-base+.0013,ray.y));
    float island=(mountain(heading,10.,23.2)*.108+.12*(1.-ray.z)-.009)*smoothstep(.54,.86,front)-.012;
    if(ray.y>-base*2.1){
      float coast=ray.y+base*2.1;
      vec3 ridge=mix(sea*.82,skyline,.27)+.052*m;
      ridge+=.061*(land+n(vec2(heading,ray.y)*79.)*.31-.612);
      ridge+=.055*exp(-coast*43.);
      float street=1.-smoothstep(.0001,.0014,abs(coast-.0018-.0011*n(vec2(heading*78.,21.))));
      ridge+=PEACH*street*smoothstep(.58,.93,n(vec2(heading*257.,43.)))*(.53*dusk+.81*night)*smoothstep(.16,.68,land);
      c=mix(c,ridge,1.-smoothstep(island,island+.0014,coast));
    }
  }
  if(skyWeather.z>.001||skyWeather.y>.001){
    float fog=(.81*skyWeather.z+.31*skyWeather.y)*exp(-abs(ray.y)*5.8);
    c=mix(c,mix(horizon,skyline,.66),sat(fog));
  }
  outColor=vec4(grade(c)+(rand2(gl_FragCoord.xy)-.5)/236.,1.);
}
