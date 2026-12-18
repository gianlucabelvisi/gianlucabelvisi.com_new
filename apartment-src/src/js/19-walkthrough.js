// The dock uses the existing mover, plan, light and measurement actions. Keep a single source
// of truth for keyboard shortcuts, the floor plan and the touch controls.
const tourRooms = [
  ['living','Living room','shot_living_day'], ['bal','Balcony','render_balcony'],
  ['bed','Bedroom','shot_bedroom_day'], ['vaer','Study','shot_vaerelse_day'],
  ['hall','Entrance','shot_entrance_day'], ['bath','Bathroom','shot_bathroom_day'],
  ['kitchen','Kitchen','shot_kitchen_table_day'], ['stair','Stairwell','render_entrance']
];
const walkUI = { sheet:'', room:null, split:false, capture:'', studyKey:'', drag:null };
const pressed = (el,on) => el.setAttribute('aria-pressed',String(on));
const studioOpen = () => !$('timePop').hidden;
const bodyClass = (name,on) => document.body.classList.toggle(name,on);
function syncTour() {
  if (!started) return;
  const title = mode==='over' ? 'Floor plan' : tourRooms.find(([id])=>id===currentRoom)?.[1] || $('roomEn').textContent;
  if (title!==walkUI.room) {
    walkUI.room=title;
    $('tourName').textContent=title;
    $('miniPlan').innerHTML=PLAN.rooms.filter(r=>r.id!=='stair').map(r=>
      `<polygon points="${r.poly.map(([x,y])=>x+','+(-y)).join(' ')}" fill="${r.id===currentRoom?'#ffd18a':'#ffffff21'}" stroke="white" stroke-width=".115"/>`).join('');
  }
  const time=$('tourClock').querySelector('span');
  if(time.textContent!==$('sunout').value) time.textContent=$('sunout').value;
}
function visitRoom(id) {
  closeSheet(); closeStudio();
  if (place.on) stopPlacing();
  autoTarget=null;
  if(id==='bal') $('p1View').click();
  else { spawn(id); setMode('walk'); }
  updateRoom();
}
function roomStep(step) {
  const idx=Math.max(0,tourRooms.findIndex(([id])=>id===currentRoom));
  visitRoom(tourRooms[(idx+step+tourRooms.length)%tourRooms.length][0]);
}
function closeSheet() {
  walkUI.sheet='';
  $('tourSheet').hidden=true;
  bodyClass('sheetOpen',false);
  for(const b of document.querySelectorAll('[data-sheet]')) b.setAttribute('aria-expanded','false');
}
function openSheet(name) {
  if(walkUI.sheet===name){closeSheet();return;}
  if(document.pointerLockElement) document.exitPointerLock();
  autoTarget=null;
  walkUI.sheet=name;
  $('tourSheet').hidden=false;
  bodyClass('sheetOpen',true);
  for(const b of document.querySelectorAll('[data-sheet]')) b.setAttribute('aria-expanded',String(b.dataset.sheet===name));
  const content=$('tourContent');
  content.replaceChildren();
  $('tourTitle').textContent={rooms:'Go to a room',views:'Views & tools',furnish:'Furnish'}[name];
  function section(title) {
    const h=document.createElement('h3'); h.textContent=title; content.append(h);
  }
  function action(label,fn,active=false) {
    const b=document.createElement('button'); b.textContent=label;
    b.onclick=()=>{closeSheet();fn();};
    if(active) b.classList.add('active');
    content.append(b); return b;
  }
  const tool=(label,id)=>action(label,()=>$(id).click(),$(id).getAttribute('aria-pressed')==='true');
  if(name==='rooms') {
    for(const [id,label,shot] of tourRooms){
      const b=action(label,()=>visitRoom(id),currentRoom===id);
      const img=new Image(); img.alt=''; img.src=MEDIA+shot+'_t.jpg'; img.onerror=()=>img.remove(); b.prepend(img);
    }
    tool(mode==='over'?'Pick a spot':'Floor plan','qView');
  } else if(name==='views') {
    tool(mode==='over'?'Pick a spot':'Floor plan','qView');
    tool('Mini map','tMap'); tool('Room photos','qRenders');
    tool('Face P1','p1View');tool('Street','streetView');tool('Turning area','turnView');
    section('Walk & explore');
    tool('Lights','qLights'); tool('Run','qRun'); tool('Crawl','qCrawl');
    section('Tools');
    tool('Tape','qTape'); tool('Sizes','qDims'); tool('Sockets','qPlugs');
    tool('Photo pins','qPins');tool('Layouts & list','qPlan');
    if(document.body.classList.contains('covered')) tool('Blog menu','qSite');
    else action('Blog ↗',()=>window.open('https://gianlucabelvisi.com/apartment','_blank','noopener'));
    const hint=document.createElement('p');
    hint.textContent=coarse?'Swipe to look around. Tap the floor to walk or tap a piece to edit it.':'Drag to look · WASD to walk or pan from above · Q/E to turn · H for sunlight · V for floor plan · B to hide controls · Esc to return';
    content.append(hint);
  } else {
    tool('Move mode','qMove');tool('Sizes','qDims');tool('Layouts & list','qPlan');
    section('Choose a piece');
    const seen=new Set();
    for(const d of doors.filter(d=>isFurn(d)&&d.parts.length)){
      const mover=doorMover(d), key=mover||d.label;
      if(seen.has(key))continue;
      seen.add(key);
      action(mover?.name||d.label,()=>focusFurniture(d));
    }
  }
  $('tourSheet').scrollTop=0;
}
for(const b of document.querySelectorAll('[data-sheet]')) b.onclick=()=>openSheet(b.dataset.sheet);
$('tourClose').onclick=closeSheet;
document.querySelector('.roomStep.prev').onclick=()=>roomStep(-1);
document.querySelector('.roomStep.next').onclick=()=>roomStep(1);
$('tourClock').onclick=()=>openStudio();
$('studioBtn').onclick=()=>openStudio();
$('clearView').onclick=()=>hideTour();
function hideTour() {
  if(!started||selected||place.on||PLAN_UI.open||PHOTO.on)return;
  closeSheet();closeStudio();
  const hide=!document.body.classList.contains('cleanView');
  bodyClass('cleanView',hide);
  if(hide) $('toast').hidden=true;
}
function toggleStudySize() {
  $('timePop').scrollTop=0;
  const compact=$('timePop').classList.toggle('compact');
  $('studioFold').textContent=compact?'Details':'Minimize';
  $('studioFold').setAttribute('aria-expanded',String(!compact));
  frameStudy();
}
$('studioFold').onclick=toggleStudySize;
$('studioClose').onclick=()=>closeStudio();
function openStudio(index) {
  if(!started||camTween||selected||PLAN_UI.open||PHOTO.on)return;
  if(place.on)stopPlacing();
  if(document.pointerLockElement)document.exitPointerLock();
  bodyClass('cleanView',false);closeSheet();autoTarget=null;
  if(mode==='over')visitRoom('bal');
  $('studyArea').value=String(index??({bed:3,vaer:2}[currentRoom]??0));
  $('timePop').hidden=false;
  if($('timePop').classList.contains('compact') !== (index == null))toggleStudySize();
  $('timePop').scrollTop=0;
  pressed($('qTime'),true);
  bodyClass('studying',true);
  frameStudy();showExposure();refreshStudy();
}
function closeStudio(){
  if(!studioOpen())return;
  setSplit(false);
  $('timePop').hidden=true;
  pressed($('qTime'),false);
  bodyClass('studying',false);
  camera.clearViewOffset();
}
function frameStudy(){
  if(!studioOpen())return;
  const r=$('timePop').getBoundingClientRect();
  const below=$('timePop').classList.contains('compact') || r.width>innerWidth*0.85;
  const w=below?innerWidth:r.left, h=below?r.top:innerHeight;
  // Offset the optical axis into the unobscured region. Three.js uses a top-left view origin.
  camera.setViewOffset(innerWidth,innerHeight,(innerWidth-w)/2,(innerHeight-h)/2,innerWidth,innerHeight);
  $('wipe').style.width=w+'px';$('wipe').style.height=h+'px';
  walkUI.capture='';shadowDirty=true;moveSplit();
}
new ResizeObserver(frameStudy).observe($('timePop'));
addEventListener('resize',frameStudy);
function moveSplit(){
  const x=$('wipeRange').value/100*parseFloat($('wipe').style.width);
  $('wipeLine').style.left=x+'px';
  $('beforeScene').style.clipPath='inset(0 '+Math.max(0,innerWidth-x)+'px 0 0)';
}
$('wipeRange').oninput=moveSplit;
function setSplit(on){
  walkUI.split=on;walkUI.capture='';
  $('wipe').hidden=!on;$('beforeScene').hidden=true;
  if(on){frameStudy();shadowDirty=true;}
  else $('beforeScene').width=0;
}
function setScenario(which){
  // The split is a view from the balcony. Before/after alone keep your current viewpoint.
  if(which==='split' && currentRoom!=='bal'){
    $('p1View').click();openStudio(0);
  }
  $('p1Show').checked=which!=='before';
  setSplit(which==='split');
  $('p1Show').onchange();
}
$('tourBefore').onclick=()=>setScenario('before');
$('tourAfter').onclick=()=>setScenario('after');
$('tourSplit').onclick=()=>setScenario(walkUI.split?'after':'split');
function drawScene(){if(composer)composer.render();else renderer.render(scene,camera);}
function renderComparison(){
  if(!walkUI.split)return;
  const key=[frame.sig,skyNow.sig,lightingRevision,canvas.width,canvas.height,dayLevel].join('/');
  if(key===walkUI.capture)return;
  // Cache a single aligned frame. Moving the wipe costs no extra WebGL draw calls.
  const before=$('beforeScene');
  try {
    p1Block.visible=approach.visible=false;
    renderer.shadowMap.needsUpdate=true;
    drawScene();
    before.width=canvas.width;before.height=canvas.height;
    before.getContext('2d').drawImage(canvas,0,0);
    before.hidden=false;walkUI.capture=key;
  } finally {
    p1Block.visible=approach.visible=true;
    renderer.shadowMap.needsUpdate=true;
  }
}
for(const label of ['Balcony','Balcony door','Study window','Bedroom window','Canal · near','Canal · far']){
  const select=$('studyArea');select.add(new Option(label,String(select.length)));
}
$('studyArea').onchange=refreshStudy;
for(const b of $('studyPresets').children)b.onclick=()=>{
  $('p1Gap').value=b.dataset.gap;$('p1Height').value=b.dataset.height;
  $('p1Height').onchange();
};
async function refreshStudy(){
  if(!studioOpen())return;
  const day=$('skyDate').value, idx=+$('studyArea').value;
  for(const [i,b] of Array.from($('seasons').children).entries())pressed(b,day.endsWith(seasons[i]));
  for(const b of $('studyPresets').children)pressed(b,+b.dataset.gap===+$('p1Gap').value&&+b.dataset.height===+$('p1Height').value);
  pressed($('tourBefore'),!p1Block.visible);pressed($('tourAfter'),p1Block.visible&&!walkUI.split);pressed($('tourSplit'),walkUI.split);
  const key=[day,idx,$('p1Gap').value,$('p1Height').value].join('/');
  if(key===walkUI.studyKey||!day)return;
  walkUI.studyKey=key;
  const output=$('studyBars');
  output.textContent='Tracing direct sunlight…';
  const [result]=await computeDaylight(null,[day],[sunAreas[idx]]);
  if(key!==walkUI.studyKey)return;
  const spans=result.rows[0].spans;
  const [pre,post]=spans.map(list=>list.reduce((sum,[a,b])=>sum+b-a,0));
  const duration=m=>(m>=60?Math.floor(m/60)+' h ':'')+(m%60||!m?m%60+' min':'');
  const time=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
  output.innerHTML=`<small>Direct sun with P1</small><div class="tourRow"><strong>${duration(post)}</strong><em>${pre===post?'No time lost':duration(pre-post)+' less'}</em></div>`+
    spans.map((list,i)=>`<div class="tourRow"><span>${i?'With P1':'Before'}</span><span>${list.map(([a,b])=>time(a)+'–'+time(b)).join(' · ')||'No direct sun'}</span></div>
    <div class="track">${list.map(([a,b])=>`<i style="left:${a/14.4}%;width:${(b-a)/14.4}%"></i>`).join('')}</div>`).join('');
}

// Route taps before the floor walker. Always leave the existing door handles and tape
// tool available. In overview, preserve the double-tap placement gesture on empty floors.
const tourRay=new THREE.Raycaster();
tourRay.firstHitOnly=true;
function pickTourItem(e){
  tourRay.setFromCamera(new THREE.Vector2(2*e.clientX/innerWidth-1,1-2*e.clientY/innerHeight),camera);
  tourRay.far=mode==='walk'?8:60;
  const hit=tourRay.intersectObjects(collidables,false)[0];
  return hit?.object.userData.door;
}
let swallowTourTap=false;
canvas.addEventListener('pointerdown',e=>{
  if(!started||locked||PHOTO.on||place.on||camTween||e.button!==0)return;
  swallowTourTap=false;
  if(document.body.classList.contains('cleanView')||walkUI.sheet){
    swallowTourTap=true;
    return;
  }
  if(measuring||studioOpen()||!e.isPrimary||!focus||!selected?.anchor||(!selected.axis&&!selected.axis2))return;
  const d=pickTourItem(e);
  if(!d||!isFurn(d)||(d!==focus.door&&doorMover(d)!==selected))return;
  // Only a focused piece owns the gesture. Dragging elsewhere still rotates the camera.
  e.stopImmediatePropagation();
  walkUI.drag={id:e.pointerId,x:e.clientX,y:e.clientY,m:selected};
  canvas.setPointerCapture(e.pointerId);
},true);
canvas.addEventListener('pointermove',e=>{
  const g=walkUI.drag;
  if(!g||e.pointerId!==g.id||g.m!==selected)return;
  e.stopImmediatePropagation();
  const dx=e.clientX-g.x,dy=g.y-e.clientY;
  const axis=moverMap(g.m);
  const h=axis.h&&(!axis.v||Math.abs(dx)>Math.abs(dy));
  const dist=h?dx:dy;
  const step=e.pointerType==='touch'?12:8;
  if(Math.abs(dist)<step)return;
  // Dispatch the same checked five-centimetre moves as the precision arrows.
  moveSel(h?'h':'v',Math.sign(dist));
  g.x=e.clientX;g.y=e.clientY;
  hudRefreshSoon();
},true);
function releaseTourDrag(e){
  if(e.pointerId!==walkUI.drag?.id)return;
  walkUI.drag=null;swallowTourTap=true;tapDown.delete(e.pointerId);
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,releaseTourDrag,true);
canvas.addEventListener('click',e=>{
  if(!started||locked||PHOTO.on||place.on||measuring)return;
  if(swallowTourTap||studioOpen()){
    e.stopImmediatePropagation();swallowTourTap=false;
    if(Math.hypot(e.clientX-clickDown.x,e.clientY-clickDown.y)<8){
      bodyClass('cleanView',false);closeSheet();
    }
    return;
  }
  if(focus||camTween||Math.hypot(e.clientX-clickDown.x,e.clientY-clickDown.y)>6||performance.now()-clickDown.t>450)return;
  const d=pickTourItem(e);
  if(!d)return;
  if(isFurn(d)){e.stopImmediatePropagation();autoTarget=null;focusFurniture(d);}
  else if(d.shape==='sash'&&mode==='walk'){
    e.stopImmediatePropagation();
    const prefix=['','balcony','win_vaer','win_bed','win_w1','win_w2'].findIndex(v=>v&&d.id.startsWith(v));
    openStudio(prefix<0?1:prefix);
  }
},true);
canvas.addEventListener('dblclick',e=>{
  if(mode==='walk'&&!studioOpen()&&!measuring&&!locked&&!PHOTO.on&&!selected&&!pickTourItem(e)){
    autoTarget=null; hideTour();
  }
});
addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    if(walkUI.sheet||studioOpen()||document.body.classList.contains('cleanView')){
      closeSheet();closeStudio();bodyClass('cleanView',false);e.stopImmediatePropagation();
    }
    return;
  }
  if(e.target.closest?.('select,input,textarea')||e.metaKey||e.ctrlKey||e.altKey)return;
  if(e.code==='KeyB'&&!e.repeat){hideTour();e.stopImmediatePropagation();}
  if(['KeyV','KeyO','KeyF','KeyG','KeyT'].includes(e.code)){closeSheet();closeStudio();bodyClass('cleanView',false);}
},true);
for(const el of [$('studyArea'),$('timePop')])el.addEventListener('keydown',e=>{
  if(e.target.matches('input,select')) e.stopPropagation();
});
