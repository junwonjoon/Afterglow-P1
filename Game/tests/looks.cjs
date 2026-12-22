'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const l=require('../src/looks.js')

test('Every legal choice survives a round trip in a 12 byte appearance',()=>{
  for(const preset of l.presets)for(let j=0;j<l.fields.length;j++){
    for(let k=0;k<l.fields[j][1].length;k++){
      const a=preset.slice()
      a[j]=k
      const msg=l.encode(a)
      assert.equal(msg.length,12);assert.deepEqual(l.decode(msg),a)
      assert.deepEqual(l.parse(l.code(a)),a)
      assert.deepEqual(l.parse(l.code(a).replaceAll('-','')),a)
    }
  }
})
test('An unknown release, extra field, holes, control text and invalid index do not become an outfit',()=>{
  for(const b of [new Uint8Array(11),new Uint8Array(13),new Uint8Array(12),null,{length:12}])assert.equal(l.decode(b),null)
  const a=l.encode(l.presets[0]);a[0]=2;assert.equal(l.decode(a),null)
  for(const [j,f] of l.fields.entries()){
    const b=l.encode(l.presets[0]);b[j+1]=f[1].length;assert.equal(l.decode(b),null)
    for(const x of [-1,1.5,'1',NaN,false,undefined,300]){
      const c=l.presets[1].slice();c[j]=x;assert.throws(()=>l.encode(c))
    }
  }
  assert(!l.valid(new Array(l.fields.length)))
  for(const s of ['1900-0000-0000',' <b>','/#abcd','000000000000','11000000000','https://example.test/',{},null])assert.equal(l.parse(s),null)
})
test('Lookalikes can walk together. A guest cannot change someone else, rewind or reuse a departed slot',()=>{
  const r=l.roster([0,1,2,3]),v=l.encode(l.presets[2])
  for(const id of [0,1,2,3])assert(r.change(id,id,1,v))
  v.fill(0)
  const snap=r.snapshot()
  for(const peer of snap)assert.deepEqual(peer.look,l.presets[2])
  snap[0].look.pop();assert.deepEqual(r.snapshot()[0].look,l.presets[2])
  assert(!r.change(2,1,2,l.encode(l.presets[1])))
  assert(!r.change(0,2,2,l.encode(l.presets[1])))
  assert(!r.change(1,1,1,l.encode(l.presets[1])))
  assert(!r.change(1,1,3,l.encode(l.presets[1])))
  assert(!r.change(1,1,2,new Uint8Array(12)))
  assert(r.change(1,1,2,l.encode(l.presets[1])))
  r.leave(1)
  assert(!r.change(1,1,3,l.encode(l.presets[0])))
  assert.deepEqual(r.snapshot().map(x=>x.actor),[0,2,3])
})
