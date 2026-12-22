// A version and eleven small indices comprise the appearance payload. The
// protocol envelope, member identity and sequence number are separate.
const walkLooks=(()=>{
  const fields=[
    ['피부 톤',['우윳빛','복숭아','살구','꿀빛','구리빛','밤빛','흑단'],[0xffdec6,0xffc7a4,0xecab84,0xce895f,0xa56750,0x7f4b3e,0x543339]],
    ['머리',['짧은 머리','단발','포니테일','올림머리','곱슬머리']],
    ['머리색',['먹빛','밤색','적갈색','꿀밤','잿빛','백은','남보라'],[0x2d2836,0x543942,0x8c493d,0xb97944,0x706573,0xdacdc1,0x4a4962]],
    ['안경',['없음','둥근 안경','금테 안경']],
    ['머리 소품',['없음','밀짚모자','베레모','우편 모자','헤드폰']],
    ['윗옷',['가디건','선원복','반팔 셔츠','후드']],
    ['윗옷 색',['바다','동백','귤','제비꽃','말차','물빛','크림','먹청'],[0x267478,0xbc534c,0xe49949,0x80669d,0x657854,0x75acba,0xf8e6c2,0x2e4969]],
    ['아랫옷',['긴바지','반바지','긴치마','접은 바지']],
    ['아랫옷 색',['잉크','밤색','청바지','크림','자두','잎사귀'],[0x38384c,0x745246,0x416588,0xeddab5,0x794455,0x3d6760]],
    ['신발',['밤색 구두','흰 운동화','붉은 운동화','장화']],
    ['소지품',['없음','가죽 가방','사진기','작은 배낭']]
  ]
  const names=['물빛 산책','동백 우체국','저녁 파도','여름 소풍']
  const presets=[
    [1,2,1,0,1,1,0,2,3,0,1],
    [3,0,0,1,3,0,1,3,0,1,3],
    [5,4,1,0,4,3,3,1,0,2,0],
    [2,1,2,2,2,2,6,0,5,0,2]
  ]
  const valid=row=>Array.isArray(row)&&row.length===fields.length&&fields.every(([,choices],j)=>
    Object.hasOwn(row,j)&&Number.isInteger(row[j])&&row[j]>=0&&row[j]<choices.length)
  function encode(row){
    if(!valid(row))throw new TypeError('Invalid outfit')
    return Uint8Array.from([1,...row])
  }
  function decode(bytes){
    if(!(bytes instanceof Uint8Array)||bytes.length!==12||bytes[0]!==1)return null
    const row=Array.from(bytes.subarray(1))
    return valid(row)?row:null
  }
  const code=row=>Array.from(encode(row)).join('').match(/.{4}/g).join('-')
  function parse(s){
    if(typeof s!=='string'||s.length>32||!/^1\d{3}(-?\d{4}){2}$/.test(s.trim()))return null
    return decode(Uint8Array.from(s.replaceAll('-','').trim(),Number))
  }
  // Loopback model of authenticated actor slots. The caller binds sender to
  // the peer connection. The costume never contains a name or an authority.
  function roster(ids){
    const known=new Map(ids.map(i=>[i,{version:0,look:[...presets[0]]}]))
    return {
      change(sender,actor,version,bytes){
        const item=known.get(sender)
        if(!item||sender!==actor||!Number.isSafeInteger(version)||version!==item.version+1)return false
        const look=decode(bytes)
        if(!look)return false
        item.version=version;item.look=look
        return true
      },
      snapshot:()=>Array.from(known,([actor,v])=>({actor,version:v.version,look:[...v.look]})),
      leave:actor=>known.delete(actor)
    }
  }
  return {fields,names,presets,valid,encode,decode,code,parse,roster}
})()
if(typeof module==='object'&&module.exports)module.exports=walkLooks
