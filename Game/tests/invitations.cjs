'use strict'
const invites=require('../src/invitations.js')
const test=require('node:test'),assert=require('node:assert/strict')
const pause=ms=>new Promise(r=>setTimeout(r,ms))
const noop=()=>{}
test('Invitations are ephemeral. Broken links never start a room.',async t=>{
  const a=await invites.open('device',null,noop,noop),b=await invites.open('device',null,noop,noop)
  t.after(()=>{a.close();b.close()})
  const parsed=invites.parse(a.fragment)
  assert.equal(parsed.mode,'device');assert.equal(parsed.owner,a.here)
  assert.notEqual(a.fragment,b.fragment)
  for(const v of ['','#studio',null,{},a.fragment+'x',a.fragment.slice(0,-1),a.fragment.replace('walk-1','walk-2')])
    assert.equal(invites.parse(v),null)
})
test('Only the requesting guest receives the reply. Closing an invite retires its mailbox.',{timeout:5000},async t=>{
  const knocks=[],visits=[[],[]],all=[]
  t.after(()=>all.forEach(c=>c.close()))
  const a=await invites.open('device',null,(p,msg)=>knocks.push([p,msg]),noop);all.push(a)
  for(const v of visits)all.push(await invites.open('device',invites.parse(a.fragment),(p,msg)=>v.push(msg),noop))
  const [,b,c]=all
  const wait=async confirm=>{for(let i=0;i<60&&!confirm();i++)await pause(10);assert(confirm())}
  await b.send(b.here,['knock','test'])
  await wait(()=>knocks.length===1)
  assert.deepEqual(knocks,[[b.here,['knock','test']]])
  await a.send(b.here,['yes'])
  await wait(()=>visits[0].length===1)
  a.close()
  await c.send(c.here,['knock','new'])
  await pause(75)
  assert.deepEqual(visits,[[['yes']],[]])
  assert.equal(knocks.length,1)
})
