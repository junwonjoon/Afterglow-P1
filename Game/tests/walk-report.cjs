// Shared by the Chrome endurance run and the offline field check. A partial
// run can be useful for diagnosis, but cannot qualify as a 50-minute sample.
module.exports=function walkReport(report){
  const {result:r,minutes,limit}=report,goal=limit===30?36:20
  const fullHD=report.viewport[0]===1920&&report.viewport[1]===1080&&!report.resized
  const failures=[]
  if(!r?.last||r.failure||report.glError||report.outcome&&report.outcome!=='complete'){
    return {goal,fullHD,failures:['interrupted']}
  }
  const rows=minutes.concat(r.last)
  if(!(r.last.seconds>=3000&&r.last.real>=3000&&minutes.length>=49))failures.push('duration')
  if(!(r.lapsAt.length>=5&&Math.abs(r.lapsAt[0]-600)<12&&r.last.metres>=4100))failures.push('laps')
  if(!(r.last.seen>0&&r.byTime.clear?.frames>0&&r.byTime.nightRain?.frames>1000))failures.push('scene')
  if(rows.some(v=>v.err!==0)||['buffers','textures','programs'].some(k=>r.last[k]!==rows[0][k]))failures.push('gpu')
  // Cross-check minute buckets against the independent per-scene counters.
  const sum=(a,k)=>a.reduce((n,row)=>n+row[k],0)
  for(const k of ['frames','over100']){
    if(r[k]!==sum(rows,k)||r[k]!==sum(Object.values(r.byTime),k))failures.push(k)
  }
  if(!(r.p95>0&&r.p95<=goal))failures.push('p95')
  return {goal,fullHD,failures}
}
