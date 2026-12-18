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
const poses = {
  Walk:'M14 4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 1 1 0 3 M5 13l2-4 5-2 3 4 4 1 M12 7l-2 7 5 3 1 5 M10 14l-2 5-4 3',
  Run:'M16 5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 1 1 0 3 M5 10l4-4 5 2 3 4 4-3 M14 8l-5 6 6 2-1 6 M9 14l-3 4-4-1',
  Crawl:'M20 11a1.8 1.8 0 1 1 0-3.6 1.8 1.8 0 1 1 0 3.6 M2 18h6l-2-6 3-2 7 2 1 6h4 M13 12l-2 6'
};
const movementName=()=>crawl.on?'Crawl':running?'Run':'Walk';
function syncTour() {
  if (!started) return;
  const title = mode==='over' ? 'Floor plan' : tourRooms.find(([id])=>id===currentRoom)?.[1] || $('roomEn').textContent;
  if (title!==walkUI.room) {
    walkUI.room=title;
    $('tourName').textContent=title;
    $('miniPlan').innerHTML=PLAN.rooms.filter(r=>r.id!=='stair').map(r=>
      `<polygon points="${r.poly.map(([x,y])=>x+','+(-y)).join(' ')}" fill="${r.id===currentRoom?'#ffd18a':'#ffffff21'}" stroke="white" stroke-width=".115"/>`).join('');
  }
  const movement=$('movementMode'), current=movementName();
  movement.hidden=mode!=='walk';
  if(movement.dataset.pose!==current){
    movement.dataset.pose=current;
    movement.querySelector('span').textContent=current;
    movement.querySelector('path').setAttribute('d',poses[current]);
    movement.setAttribute('aria-label','Movement, '+current);
    if(walkUI.sheet==='movement') for(const b of $('tourContent').querySelectorAll('button')){
      const active=b.textContent===current;
      b.classList.toggle('active',active);pressed(b,active);
    }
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
  closeTopPanel();
  if(walkUI.sheet===name){closeSheet();return;}
  if(document.pointerLockElement) document.exitPointerLock();
  autoTarget=null;
  walkUI.sheet=name;
  $('tourSheet').hidden=false;
  bodyClass('sheetOpen',true);
  for(const b of document.querySelectorAll('[data-sheet]')) b.setAttribute('aria-expanded',String(b.dataset.sheet===name));
  const content=$('tourContent');
  content.replaceChildren();
  content.dataset.page=name;
  $('tourTitle').textContent={rooms:'Rooms',movement:'Movement',views:'Views & tools',furnish:'Furnish'}[name];
  function section(title) {
    const h=document.createElement('h3'); h.textContent=title; content.append(h);
  }
  function action(label,fn,active=false) {
    const b=document.createElement('button'); b.textContent=label;
    b.onclick=()=>{closeSheet();fn();};
    if(active) b.classList.add('active');
    content.append(b); return b;
  }
  const glyphs={
    qView:'M3 3h18v18H3z M3 12h7V3 M15 12h6 M10 17v4',
    tMap:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2z M9 3v16 M15 5v16',
    qRenders:'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2z M3 16l5-5 5 5 3-3 5 5 M15 8a1 1 0 1 0 2 0 1 1 0 1 0-2 0',
    p1View:'M2 21h20 M5 21V4h10v17 M15 10h5v11 M8 8h4 M8 12h4 M8 16h4',
    streetView:'M3 21L8 3 M21 21L16 3 M12 4v3 M12 11v3 M12 18v3',
    turnView:'M6 21V9a6 6 0 1 1 12 0v7 M14 12l4 4 4-4',
    qTape:'M2 8h20v8H2z M6 8v4 M10 8v2 M14 8v4 M18 8v2',
    qDims:'M3 5v14 M21 5v14 M6 12h12 M9 9l-3 3 3 3 M15 9l3 3-3 3',
    qPlugs:'M8 3v5 M16 3v5 M5 8h14v2a7 7 0 0 1-14 0z M12 17v4',
    qPins:'M12 22S4.5 14 4.5 9.5a7.5 7.5 0 1 1 15 0C19.5 14 12 22 12 22Z M9.5 9a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0',
    qPlan:'M9 6h12 M9 12h12 M9 18h12 M3 6h1 M3 12h1 M3 18h1',
    qSite:'M4 20L20 4 M7 4h13v13',
    qMove:'M12 2v20 M2 12h20 M9 5l3-3 3 3 M9 19l3 3 3-3 M5 9l-3 3 3 3 M19 9l3 3-3 3'
  };
  function tool(label,id,fn=()=>$(id).click()){
    const b=action(label,fn,$(id)?.getAttribute('aria-pressed')==='true');
    b.insertAdjacentHTML('afterbegin',`<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${glyphs[id]}"/></svg>`);
  }
  if(name==='rooms') {
    for(const [id,label,shot] of tourRooms){
      const b=action(label,()=>visitRoom(id),currentRoom===id);
      const img=new Image(); img.alt=''; img.src=MEDIA+shot+'_t.jpg'; img.onerror=()=>img.remove(); b.prepend(img);
    }
    tool(mode==='over'?'Pick a spot':'Floor plan','qView');
  } else if(name==='movement') {
    for(const [choice,path] of Object.entries(poses)){
      const b=action(choice,()=>{
        if(choice===movementName())return;
        if(choice==='Crawl'){setCrawl(true);return;}
        if(crawl.on)setCrawl(false);
        if(!crawl.on && running!==(choice==='Run'))setRun(choice==='Run');
      },choice===movementName());
      b.insertAdjacentHTML('afterbegin',`<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`);
      pressed(b,choice===movementName());
    }
  } else if(name==='views') {
    tool(mode==='over'?'Pick a spot':'Floor plan','qView');
    tool('Mini map','tMap'); tool('Room photos','qRenders');
    tool('Face P1','p1View');tool('Street','streetView');tool('Turning area','turnView');
    section('Tools');
    tool('Tape','qTape'); tool('Sizes','qDims'); tool('Sockets','qPlugs');
    tool('Photo pins','qPins');tool('Layouts & list','qPlan');
    if(document.body.classList.contains('covered')) tool('Blog menu','qSite');
    else tool('Blog','qSite',()=>window.open('https://gianlucabelvisi.com/apartment','_blank','noopener'));
    const hint=document.createElement('p');
    hint.textContent=coarse?'Swipe to look around. Tap the floor to walk or tap a piece to edit it.':'Drag to look · WASD to walk or pan from above · Q/E to turn · H for sunlight · V for floor plan · B to hide controls · Esc to return';
    const help=document.createElement('details');
    help.innerHTML='<summary>Navigation tips</summary>';
    help.append(hint);content.append(help);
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
const apartmentLights = {
  name:'Entire apartment', anchor:()=>null, lights:Object.keys(LIGHTS), info:()=>''
};
function closeTopPanel(){
  if(selected===apartmentLights) selectFurniture(null);
  if(studioOpen() && $('timePop').classList.contains('compact')) closeStudio();
}
$('tourLights').onclick=()=>{
  if(selected===apartmentLights){closeTopPanel();return;}
  closeStudio();closeSheet();
  autoTarget=null;
  selectFurniture(apartmentLights);
};
$('tourClock').onclick=()=>{
  if(studioOpen()){closeStudio();return;}
  openStudio();
};
$('studioBtn').onclick=()=>openStudio();
$('clearView').onclick=()=>hideTour();
function hideTour() {
  closeTopPanel();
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
  if(selected===apartmentLights)selectFurniture(null);
  if(!started||camTween||selected||PLAN_UI.open||PHOTO.on)return;
  if(place.on)stopPlacing();
  if(document.pointerLockElement)document.exitPointerLock();
  bodyClass('cleanView',false);closeSheet();autoTarget=null;
  if(mode==='over' && index!=null)visitRoom('bal');
  $('studyArea').value=String(index??({bed:3,vaer:2}[currentRoom]??0));
  $('timePop').hidden=false;
  $('tourClock').setAttribute('aria-expanded','true');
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
  $('tourClock').setAttribute('aria-expanded','false');
  pressed($('qTime'),false);
  bodyClass('studying',false);
  camera.clearViewOffset();
}
function frameStudy(){
  if(!studioOpen())return;
  const r=$('timePop').getBoundingClientRect();
  const compact=$('timePop').classList.contains('compact');
  const below=r.width>innerWidth*0.85;
  const w=compact||below?innerWidth:r.left, h=!compact&&below?r.top:innerHeight;
  // Offset the optical axis into the unobscured region. Three.js uses a top-left view origin.
  if(compact) camera.clearViewOffset();
  else camera.setViewOffset(innerWidth,innerHeight,(innerWidth-w)/2,(innerHeight-h)/2,innerWidth,innerHeight);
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
  if(selected===apartmentLights||document.body.classList.contains('cleanView')||walkUI.sheet){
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
  if(selected===apartmentLights || (studioOpen() && $('timePop').classList.contains('compact'))){
    e.stopImmediatePropagation();swallowTourTap=false;
    if(Math.hypot(e.clientX-clickDown.x,e.clientY-clickDown.y)<8) closeTopPanel();
    return;
  }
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
