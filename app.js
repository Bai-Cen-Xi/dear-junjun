const $ = s => document.querySelector(s)
const all = s => [...document.querySelectorAll(s)]
const path = n => 'photos/'+n+'.jpg'
const thumb = n => 'thumbs/'+n+'.jpg'
const pad = n => String(n).padStart(2,'0')
const covers = [52,27,1,29,36,48]
const groups = {
  '去旅行':[27,1,29,34,6,36,28,30,7,9,10,11,19,23,25,26,31,33,4,5],
  '小日常':[46,3,69,2,8,12,13,14,15,16,17,18,20,21,22,24,32,35,38,39,40,44,45,47,72,73,77,78,79,80,81,82],
  '圣诞节':[52,41,48,37,42,43,49,50,51,53,54,55,68,70,71],
  '合影':[0,60,62,56,57,58,59,61,63,64,65,66,67,74,75,76]
}
const first = [27,46,48,36,1,29,52,81,34,72,6,41]
const photos = [...new Set([...first,...Object.values(groups).flat()])]
const observer = 'IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches
  ? new IntersectionObserver(entries=>{
      for(const entry of entries) if(entry.isIntersecting){
        entry.target.classList.remove('waiting')
        observer.unobserve(entry.target)
      }
    },{threshold:0.03}) : null
function reveal(el, order=0){
  if(!observer)return
  el.style.setProperty('--delay',order*65+'ms')
  el.classList.add('rise','waiting')
  observer.observe(el)
}
all('.intro,.stage,#album>small,#album>h2,#tabs,#letter,footer').forEach((el,i)=>reveal(el,i===1?2:0))
const viewer = $('#viewer'), grid = $('#grid')
let current = photos, visible = 0
function turnPage(forward){
  const card=$('#cover')
  const stack=card.parentElement
  stack.querySelector('.turning')?.remove()
  if(!card.animate || matchMedia('(prefers-reduced-motion: reduce)').matches)return
  const leaf=card.cloneNode(true)
  leaf.removeAttribute('id')
  leaf.className='turning'
  leaf.setAttribute('aria-hidden','true')
  leaf.tabIndex=-1
  stack.append(leaf)
  const side=forward?-1:1
  const pose=(x,y,angle,scale=1)=>
    'rotate(-5deg) translate('+side*x+'%,'+y+'%) rotate('+(5+side*angle)+'deg) scale('+scale+')'
  const duration=920
  const flip=leaf.animate([
    {transform:pose(0,0,0),zIndex:2,easing:'cubic-bezier(.36,0,.24,1)'},
    {transform:pose(114,-4,12,1.025),zIndex:2,offset:.49},
    {transform:pose(114,-4,12,1.025),zIndex:0,offset:.5,easing:'cubic-bezier(.45,0,.18,1)'},
    {transform:pose(0,0,0,.96),zIndex:0}
  ],{duration,fill:'forwards'})
  flip.onfinish=()=>leaf.remove()
  card.getAnimations().forEach(a=>a.cancel())
  card.animate([
    {transform:'rotate(-7deg) scale(.96)',filter:'brightness(.84)'},
    {transform:'rotate(1deg) scale(1.005)',filter:'brightness(1)',offset:.75},
    {transform:'none',filter:'brightness(1)'}
  ],{duration,easing:'ease-in-out'})
}
function changePreview(image,src,direction){
  viewer.querySelector('.outgoing')?.remove()
  image.getAnimations?.().forEach(a=>a.cancel())
  if(!viewer.open || !image.animate || matchMedia('(prefers-reduced-motion: reduce)').matches){
    image.src=src
    return
  }
  const old=image.cloneNode()
  old.className='outgoing'
  old.setAttribute('aria-hidden','true')
  image.after(old)
  image.src=src
  const offset=direction*Math.min(90,image.clientWidth*.14)
  const timing={duration:390,easing:'cubic-bezier(.22,.7,.25,1)',fill:'both'}
  const incoming=image.animate([
    {opacity:0,transform:'translateX('+offset+'px)'},
    {opacity:1,transform:'none'}
  ],timing)
  incoming.pause()
  image.decode().catch(()=>{}).then(()=>{
    if(!old.isConnected)return
    incoming.play()
    incoming.onfinish=()=>incoming.cancel()
    const outgoing=old.animate([
      {opacity:1,transform:'none'},
      {opacity:0,transform:'translateX('+(-offset)+'px)'}
    ],timing)
    outgoing.onfinish=()=>old.remove()
  })
}
function carousel(root, image, items) {
  let index = 0, start
  function show(n){
    const list = items()
    if(root==='.stage' && n!==index)turnPage(n>index)
    const direction=n>index?1:-1
    index = (n+list.length)%list.length
    const box=root==='#viewer'?viewer:$('#cover')
    box.classList.remove('failed')
    box.classList.add('pending')
    image.onload=image.onerror=()=>{
      box.classList.remove('pending')
      box.classList.toggle('failed',!image.naturalWidth)
      if(!image.naturalWidth || navigator.connection?.saveData || location.protocol==='file:')return
      const next=new Image()
      next.fetchPriority='low'
      next.src=thumb(list[(index+1)%list.length])
    }
    if(root==='#viewer')changePreview(image,path(list[index]),direction)
    else {
      image.dataset.photo=list[index]
      image.src=thumb(list[index])
    }
    if(image.complete && image.naturalWidth)image.onload()
    image.alt = '君君的相册 · '+(index+1)
    $(root+' output').textContent = pad(index+1)+' / '+pad(list.length)
  }
  all(root+' .controls button').forEach((btn,i)=>btn.onclick=()=>show(index+(i?1:-1)))
  image.addEventListener('touchstart',e=>start=e.touches[0].clientX,{passive:true})
  image.addEventListener('touchend',e=>{
    const dx=e.changedTouches[0].clientX-start
    if(Math.abs(dx)>45){ e.preventDefault(); show(index-Math.sign(dx)) }
  },{passive:false})
  return show
}
const cover = carousel('.stage',$('#cover img'),()=>covers)
const preview = carousel('#viewer',$('#viewer img'),()=>current)
cover(0)
function openPhoto(n){preview(n);viewer.showModal()}
$('#cover').onclick=()=>{
  current=photos
  openPhoto(photos.indexOf(+document.querySelector("#cover img").dataset.photo))
}
let selected = photos
const more=$('#more button')
more.onclick=appendPhotos
let noticeTimer
function notifyUser(text){
  const el=$('#notice')
  el.textContent=text
  el.hidden=false
  clearTimeout(noticeTimer)
  noticeTimer=setTimeout(()=>el.hidden=true,4000)
}
function watchImage(img,box){
  function done(){
    box.classList.remove('pending')
    box.classList.toggle('failed',!img.naturalWidth)
  }
  img.onload=img.onerror=done
  box.classList.add('pending')
  if(img.hasAttribute('src') && img.complete)done()
}
const lazy='IntersectionObserver' in window ? new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting){
    const img=entry.target
    lazy.unobserve(img)
    img.src=thumb(+img.dataset.photo)
  }
},{rootMargin:'220px 0px'}) : null
function appendPhotos(){
  selected.slice(visible,visible+12).forEach(n=>{
    const btn=document.createElement('button'), img=new Image()
    const pos=visible++
    img.decoding='async'
    img.dataset.photo=n
    watchImage(img,btn)
    if(lazy)lazy.observe(img)
    else img.src=thumb(n)
    img.alt='查看照片 '+(pos+1)
    btn.append(img)
    btn.onclick=()=>{current=selected;openPhoto(pos)}
    grid.append(btn)
    reveal(btn,pos%4)
  })
  more.hidden=visible>=selected.length
  more.textContent='再翻一页　·　还有 '+(selected.length-visible)+' 张'
}

Object.entries({'全部':photos,...groups}).forEach(([name,list])=>{
  const btn=document.createElement('button')
  btn.textContent=name
  btn.onclick=()=>{
    selected=list
    all('#tabs button').forEach(t=>t.setAttribute('aria-selected',t===btn))
    lazy?.disconnect()
    grid.replaceChildren()
    visible=0
    appendPhotos()
  }
  $('#tabs').append(btn)
})
$('#tabs button').click()
all('.read').forEach(btn=>btn.onclick=()=>$('#note').showModal())
all('dialog').forEach(d=>{
  d.querySelector('.close').onclick=()=>d.close()
  d.onclick=e=>{
    if(d!==viewer){
      if(e.target===d && !d.matches(':hover'))d.close()
      return
    }
    if(e.target.closest('button'))return
    const img=d.querySelector('img')
    if(e.target===img && img.naturalWidth){
      // object-fit: contain leaves clickable margins inside the image element.
      const r=img.getBoundingClientRect()
      const scale=Math.min(r.width/img.naturalWidth,r.height/img.naturalHeight)
      const dx=Math.abs(e.clientX-r.left-r.width/2)
      const dy=Math.abs(e.clientY-r.top-r.height/2)
      if(dx<=img.naturalWidth*scale/2 && dy<=img.naturalHeight*scale/2)return
    }
    d.close()
  }
})
document.addEventListener('keydown',e=>{
  if(viewer.open && ['ArrowLeft','ArrowRight'].includes(e.key))
    all('#viewer .controls button')[Number(e.key==='ArrowRight')].click()
})
function updateNav(){
  const section=window.innerHeight+scrollY>=document.documentElement.scrollHeight-4?2:$('#album').getBoundingClientRect().top<150?1:0
  all('nav a').forEach((a,i)=>a.classList.toggle('active',i===section))
}
addEventListener('scroll',updateNav,{passive:true})
updateNav()


const song=$('#song'), music=$('#music')
song.volume=.45
function musicState(playing,failed=false){
  const label=failed?'重新播放':playing?'暂停《致爱》':'播放《致爱》'
  music.setAttribute('aria-pressed',String(playing))
  music.setAttribute('aria-label',label)
  music.querySelector('span').textContent=label
  music.title='鹿晗 · 致爱 (Your Song)'
}
function resumeOnFirstClick(event){
  if(music.contains(event.target) || event.target.closest('.songLink'))return
  if(song.paused)playSong(false)
}
function stopFirstClick(){
  document.removeEventListener('click',resumeOnFirstClick,true)
}
song.onplaying=()=>{stopFirstClick();musicState(true)}
song.onpause=()=>musicState(false)
song.onerror=()=>musicState(false,true)
async function playSong(manual){
  try{
    if(song.error)song.load()
    await song.play()
  }catch(error){
    if(error.name==='AbortError')return
    if(!manual && error.name==='NotAllowedError')document.addEventListener('click',resumeOnFirstClick,true)
    musicState(false,error.name!=='NotAllowedError')
    if(manual)notifyUser('暂时无法播放，可通过页底的 Apple Music 链接收听。')
  }
}
music.onclick=()=>{stopFirstClick();song.paused?playSong(true):song.pause()}
musicState(false)
playSong(false)









const gift=$('#giftPage'), mosaic=$('#mosaic'), statusLine=$('#giftStatus')
const sheet=$('#sheet').content.querySelector('img')
let ready=false, loading=false, fromAlbum=false
function buildHeart(){
  const heartPhotos=photos.map((_,i)=>photos[(i*23+6)%photos.length])
  const rows=[6,10,12,11,11,11,8,6,4,3,1]
  const target=rows.slice(6).reduce((sum,n)=>sum+n,0)+3
  const source=heartPhotos.indexOf(44)
  heartPhotos[source]=heartPhotos[target]
  heartPhotos[target]=heartPhotos[49]
  heartPhotos[49]=44
  const tiles=document.createDocumentFragment()
  let pos=0
  for(let row=rows.length-1;row>=0;row--){
    const count=rows[row], gap=row===0?3:row===1?1:0
    for(let col=0;col<count;col++){
      const index=pos++, id=heartPhotos[index], tile=document.createElement('button')
      const x=(12-count-gap)/2+col+(col>=count/2?gap:0)
      tile.style.left=x*100/12+'%'
      tile.style.top=row*100/11+'%'
      tile.style.backgroundPosition=(id%10)*100/9+'% '+Math.floor(id/10)*100/8+'%'
      tile.style.setProperty('--at',(index*43+(10-row)*90)+'ms')
      tile.setAttribute('aria-label','查看照片 '+(index+1))
      tile.onclick=()=>{current=heartPhotos;openPhoto(index)}
      tiles.append(tile)
    }
  }
  mosaic.replaceChildren(tiles)
  statusLine.textContent='83 张照片，都是我喜欢的你。'
  statusLine.classList.remove('finished')
  void statusLine.offsetWidth
  statusLine.classList.add('finished')
  $('#replay').disabled=false
}
async function loadGift(){
  if(ready)return buildHeart()
  if(loading)return
  loading=true
  $('#retryGift').hidden=true
  statusLine.textContent='正在拼好这颗心…'
  const img=new Image()
  img.src=sheet.getAttribute('src')
  try{
    await img.decode()
    mosaic.style.setProperty('--sheet','url("'+img.src+'")')
    ready=true
    if(!gift.hidden)buildHeart()
  }catch{
    statusLine.textContent='照片没加载出来，再试一次吧。'
    $('#retryGift').hidden=false
  }finally{loading=false}
}
function routeGift(){
  const open=location.hash==='#surprise'
  if(!open && gift.hidden)return
  if(viewer.open)viewer.close()
  gift.hidden=!open
  for(const el of all('header,main,footer'))el.inert=open
  if(open){
    gift.scrollTop=0
    $('#leaveGift').focus({preventScroll:true})
    loadGift()
  }else{
    mosaic.replaceChildren()
    $('#giftLink').focus({preventScroll:true})
    fromAlbum=false
  }
}
$('#giftLink').onclick=()=>{fromAlbum=true}
$('#leaveGift').onclick=()=>{if(fromAlbum)history.back();else location.replace('#album')}
$('#replay').onclick=buildHeart
$('#retryGift').onclick=loadGift
addEventListener('hashchange',routeGift)
routeGift()






