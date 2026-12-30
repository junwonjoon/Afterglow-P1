const bayLabel=(en,ko)=>prefs.language==='ko'?ko:en
const closet=(()=>{
  const key='afterglow.p1.outfit.v1'
  const fields=[
    ['Skin',['Porcelain','Peach','Apricot','Honey','Copper','Chestnut','Ebony']],
    ['Hair',['Cropped','Bob','Ponytail','Top knot','Curls']],
    ['Hair colour',['Ink','Chestnut','Auburn','Amber','Ash','Silver','Indigo']],
    ['Glasses',['None','Round','Gold frames']],
    ['Headwear',['None','Straw hat','Beret','Postal cap','Headphones']],
    ['Top',['Cardigan','Sailor shirt','Tee','Hoodie']],
    ['Top colour',['Sea','Camellia','Tangerine','Violet','Matcha','Sky','Cream','Midnight']],
    ['Bottoms',['Trousers','Shorts','Long skirt','Cuffed jeans']],
    ['Fabric',['Ink','Chestnut','Denim','Cream','Plum','Leaves']],
    ['Shoes',['Brogues','White sneakers','Red sneakers','Rain boots']],
    ['Carry',['Nothing','Satchel','Camera','Backpack']]
  ]
  const outfits=['Seaside stroll','Post on the hill','Evening tide','Summer picnic']
  const box=$('wardrobe'),stage=$('doll')
  let active,original,draft,angle,face,draw,drag,onSave,temporary=false
  const set=(v,txt)=>new Option(txt,v)
  function paint(){
    if(!box.open||!draw)return
    const view=draw([draft],angle,face?'face':'full',0)
    if(view&&!face)stage.parentElement.style.setProperty('--ground',view.ground*100+'%')
  }
  function update(){
    $('preset').value=String(walkLooks.presets.findIndex(p=>p.every((v,j)=>v===draft[j])))
    $('swatches').querySelectorAll('select').forEach((select,j)=>{
      select.value=String(draft[j])
      const color=walkLooks.fields[j][2]?.[draft[j]]
      if(color!==undefined)select.nextElementSibling.style.backgroundColor='#'+color.toString(16).padStart(6,'0')
    })
    $('lookCode').value=walkLooks.code(draft)
    stage.parentElement.classList.toggle('portrait',face)
    $('zoomLook').textContent=face?bayLabel('Full body','전신'):bayLabel('Portrait','얼굴')
    $('lookStatus').textContent=!draw?bayLabel('Preview unavailable. You can still choose an outfit.','미리 보기를 열 수 없어도 차림은 고를 수 있어요.'):temporary?bayLabel('Only for this walk. Your saved outfit stays at home.','이번 산책에서만 입어요. 원래 차림은 그대로예요.'):''
    paint()
  }
  function open(inRoom,save){
    if(box.open)return
    onSave=save;temporary=inRoom;draft=active.slice()
    face=false;angle=10
    $('keepLook').textContent=temporary?bayLabel('Wear for this walk','이번 산책에서 입기'):bayLabel('Save outfit','차림 저장')
    $('lookDetails').open=false
    $('preset').replaceChildren(set(-1,bayLabel('My combination','나만의 차림')),...outfits.map((x,j)=>set(j,bayLabel(x,walkLooks.names[j]))))
    $('preset').options[0].disabled=true
    $('swatches').replaceChildren(...walkLooks.fields.map(([field,list,colors],j)=>{
      const row=document.createElement('label'),select=document.createElement('select')
      row.className='line'
      select.id='look-'+j
      row.append(bayLabel(fields[j][0],field),select)
      list.forEach((label,i)=>select.add(set(i,bayLabel(fields[j][1][i],label))))
      if(colors)row.append(document.createElement('i'))
      select.onchange=()=>{draft[j]=Number(select.value);update()}
      return row
    }))
    box.showModal()
    if(!draw)try{draw=createViewer(stage)}catch{}
    update()
    $('preset').focus({preventScroll:true})
    box.querySelector('.fittings').scrollTop=box.scrollTop=0
  }
  function bind(){
    try{original=walkLooks.parse(localStorage.getItem(key))}catch{}
    active=original||walkLooks.presets[0].slice();game.outfit=active
    $('outfit').onclick=()=>open(false)
    $('chooseLook').onclick=()=>open(false)
    $('preset').onchange=()=>{draft=walkLooks.presets[Number($('preset').value)].slice();update()}
    $('shuffleLook').onclick=()=>{draft=walkLooks.fields.map(f=>floor(Math.random()*f[1].length));update()}
    $('lookDetails').ontoggle=()=>{
      if($('lookDetails').open)$('lookCode').scrollIntoView({block:'nearest'})
    }
    $('restoreLook').onclick=()=>{
      const row=walkLooks.parse($('lookCode').value)
      if(!row){
        $('lookStatus').textContent=bayLabel('Check the twelve digits in your outfit code.','차림 번호 열두 자리를 확인해 주세요.')
        $('lookCode').focus()
        $('lookCode').scrollIntoView({block:'nearest'})
        return
      }
      draft=row;update()
    }
    $('zoomLook').onclick=()=>{face=!face;update()}
    $('turnLeft').onclick=()=>{angle-=30;paint()}
    $('turnRight').onclick=()=>{angle+=30;paint()}
    stage.onpointerdown=e=>{drag=e.clientX;stage.setPointerCapture(e.pointerId)}
    stage.onpointermove=e=>{
      if(drag===null||!stage.hasPointerCapture(e.pointerId))return
      angle+=(e.clientX-drag)*.86;drag=e.clientX;paint()
    }
    stage.onlostpointercapture=()=>{drag=null}
    stage.onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight','Home'].includes(e.code))return
      e.preventDefault();angle=e.code==='Home'?0:angle+(e.code==='ArrowLeft'?-12:12);paint()
    }
    box.onclose=()=>{drag=null}
    $('cancelLook').onclick=()=>box.close()
    $('keepLook').onclick=()=>{
      if(!walkLooks.valid(draft))return
      active=draft.slice();game.outfit=active
      if(!temporary){
        try{localStorage.setItem(key,walkLooks.code(active))}
        catch{bayNotice(bayLabel('Outfit kept until you close this page.','이 화면을 닫을 때까지 차림이 유지돼요.'))}
      }
      onSave?.(active.slice());box.close()
    }
    new ResizeObserver(paint).observe(stage)
  }
  return {open,bind,get look(){return active.slice()}}
})()
