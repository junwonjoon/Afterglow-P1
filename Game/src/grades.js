// A single plan for both the visible stone courses and the height field.
// Each group follows increasing distance along one ink line on the map.
const flights={
  0:[[6.2,16.41,1.69],[20.36,35.52,1.79],[40.48,49.1,1.594],[52.23,59.12,1.648]],
  3:[[7,17.38,1.645],[23.19,35.13,1.667],[38,46,1.548]],
  4:[[12.06,23.91,1.69],[29.31,41.84,1.72]],
  7:[[28.33,44.34,1.72],[69.059,78.891,1.711],[11.86,21.23,1.72],[81.22,88.96,1.656]],
  8:[[17.78,23.634,1.58],[25.54,40.02,1.58],[43.73,51.15,1.58],[56.54,69.438,1.58]],
  9:[[9.74,16.13,1.58],[22.71,36.18,1.58],[43.19,54.6,1.58],[62.56,76.04,1.58],[81.97,90.55,1.58]],
  10:[[7.35,16.31,1.458],[20.12,32.78,1.485],[37,48.41,1.51],[53.04,64.22,1.398]]
}
function staircaseGroup(i,first=0,end=flights[i].length){
  for(let j=first;j<end;j++)stairs(i,...flights[i][j])
}
// Preserve the endpoints of each lane. Distribute the elevation budget
// between the ordinary walk, the bridge, and the stone flights. Flat
// landings take their height from the last tread, not from a separate mesh.
function profile(path){
  const i=path.i,runs=flights[i]||[]
  const start=[5.1,4.95,7.6,5.3,6.6,0,0,8.2,11.8,8.2,5.4,4.93,5.5][i]
  const end=path.length-[5.2,4.8,7,5.3,8,0,0,8,6.65,7.3,5.8,4.93,5.5][i]
  const remainder=[.043,0,0,.048,.064,0,0,.094,.078,.071,.082,0,0][i]
  const total=abs(path.end-path.start),direction=Math.sign(path.end-path.start)
  const inset=i===10?.44:.53
  const stairsLength=runs.reduce((n,[a,b])=>n+b-a-2*inset,0)
  const flat=runs.length?remainder:total/(end-start)
  const rise=stairsLength?(total-flat*(end-start))/stairsLength:0
  return s=>{
    let y=flat*clamp(s-start,0,end-start)
    for(const [a,b] of runs)y+=rise*clamp(s-a-inset,0,b-a-2*inset)
    return path.start+direction*y
  }
}
function walkingGrades(){
  const {y,r,s,dh,sand}=fields
  const curves=routes.map(profile)
  for(let k=0;k<y.length;k++){
    const i=r[k],u=s[k],d=dh[k]
    if(i<0||d>5.62||i===5||i===6)continue
    const middle=curves[i](u),z=floor(k/STRIDE)+ZMIN
    const influence=step(i===4?5.62:4.9,2.64,d)
    const overpass=i===7&&abs(z-TRACK)<9
    if(!overpass)y[k]=lerp(y[k],middle,influence)
    if(i===4)sand[k]*=1-step(3.32,1.98,d)*step(44.8,42,u)
  }
}
