// Use the same sky, static envelope and transformed P1 meshes in both scenarios.
// Cast even against hidden upper floors in plan mode. Skip glass and movable objects.
const DAYLIGHT = { res:null, busy:false };
const seasons = ['03-21','06-21','09-21','12-21'];
const seasonLabels = ['21 Mar','21 Jun','21 Sep','21 Dec'];
const sunRay = new THREE.Raycaster();
sunRay.firstHitOnly = true;
sunRay.near = 0.005;
function sunEnvelope() {
  const list = [...oppositeBlocks];
  modelRoot.traverse(o => {
    if (!o.isMesh || o.material === MATS.glass || o.material === MATS.railglass || o.name.toLowerCase().includes('glass')) return;
    if (!o.geometry.boundsTree) o.geometry.computeBoundsTree();
    list.push(o);
  });
  scene.updateMatrixWorld(true);
  return list;
}
function sampleAreas() {
  const areas = [];
  // Opening centres from geom.json. Sample just inside the outer face, away from mullions.
  for (const [label,x,y,width,canal] of [
    ['Balcony door',2.45,8.84,3.24,false],['Study',5.89,8.6,1.54,false],
    ['Bedroom',8.4,8.42,1.54,false],['Canal · near',0,6.2,1.54,true],['Canal · far',0,2.8,1.54,true]
  ]) {
    const points=[];
    for (const dx of [-0.34,-0.12,0.12,0.34]) for (const z of [0.7,1.35,2.05]) {
      const t=dx*width;
      points.push(canal ? b2t(0.08,y+t,z) : b2t(x+t,y-0.09-0.072*t,z));
    }
    areas.push({label,points,normal:canal?b2t(-1,0):b2t(0.072,1)});
  }
  for (const r of PLAN.rooms.filter(r=>!['stair','tek'].includes(r.id))) {
    const balcony=r.id==='bal', points=[], step=balcony?0.36:0.55;
    const xs=r.poly.map(p=>p[0]), ys=r.poly.map(p=>p[1]);
    for (let x=Math.min(...xs)+0.25;x<Math.max(...xs);x+=step)
      for (let y=Math.min(...ys)+0.25;y<Math.max(...ys);y+=step)
        if ([[0,0],[0.15,0],[-0.15,0],[0,0.15],[0,-0.15]].every(([a,b])=>inPoly(x+a,y+b,r.poly)))
          points.push(b2t(x,y,balcony?0.9:0.8));
    const area={label:balcony?'Balcony':r.en||r.da,points};
    if (balcony) areas.unshift(area); else areas.push(area);
  }
  return areas;
}
const sunAreas=sampleAreas();
function sunCounts(area,v,base,firstOnly=false) {
  let before=0,after=0;
  if (v.y>0 && (!area.normal || area.normal.dot(v)>0)) for (const p of area.points) {
    sunRay.set(p,v);
    if (sunRay.intersectObjects(base,false).length) continue;
    before++;
    if (!sunRay.intersectObjects(p1Block.children,false).length) after++;
    if (firstOnly && after) break;
  }
  return [before,after];
}
function showExposure() {
  if (!modelRoot || !p1Block.children.length) return;
  const base=sunEnvelope();
  const lines=sunAreas.slice(0,6).map(area=>{
    const n=sunCounts(area,SUN_REAL,base)[Number(p1Block.visible)];
    return '<span>'+area.label+'</span><b>'+(n?Math.round(100*n/area.points.length)+'%':'—')+'</b>';
  });
  $('exposure').innerHTML='<small>Sunlit samples · clear sky</small>'+lines.join('');
}
function studyDays() {
  const day=$('skyDate').value;
  return [...new Set([day,...seasons.map(md=>day.slice(0,4)+'-'+md)])];
}
async function computeDaylight(onProgress, days=studyDays(), areas=sunAreas) {
  const base=sunEnvelope(), result=[];
  let start=performance.now();
  for (const day of days) {
    const rows=areas.map(a=>({label:a.label,spans:[[],[]]}));
    for (let minute=0;minute<1440;minute+=10) {
      const {alt,az}=ephSky(cphUTC((minute+5)/60,day)).sun;
      if (alt<=0) continue;
      const v=altAzVec(alt,az);
      areas.forEach((area,i)=>{
        sunCounts(area,v,base,true).forEach((n,j)=>{
          if (!n) return;
          const spans=rows[i].spans[j], last=spans.at(-1);
          if (last && last[1]===minute) last[1]+=10;
          else spans.push([minute,minute+10]);
        });
      });
      if (performance.now()-start>22) {
        onProgress?.((result.length+minute/1440)/days.length);
        await new Promise(resolve=>setTimeout(resolve,0));
        start=performance.now();
      }
    }
    result.push({day,rows});
  }
  return result;
}
function renderSun(box) {
  if (!DAYLIGHT.res) {
    box.innerHTML='<p class="pl-note" data-prog>Tracing sunlight…</p>';
    if (!DAYLIGHT.busy) {
      DAYLIGHT.busy=true;
      const key=()=>[$('skyDate').value,$('p1Gap').value,$('p1Height').value].join('/');
      const initial=key();
      computeDaylight(f=>{
        const el=box.querySelector('[data-prog]');
        if (el) el.textContent='Tracing sunlight… '+Math.round(100*f)+'%';
      }).then(result=>{
        if (key()===initial) DAYLIGHT.res=result;
        DAYLIGHT.busy=false;
        if (PLAN_UI.open && PLAN_UI.tab==='sun') renderSun(box);
      });
    }
    return;
  }
  const time=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
  const cell=spans=>{
    const total=spans.reduce((sum,[a,b])=>sum+b-a,0);
    return total?'<td><b>'+Math.floor(total/60)+'h '+total%60+'m</b>'+spans.map(([a,b])=>'<small>'+time(a)+'–'+time(b)+'</small>').join('')+'</td>':'<td>—</td>';
  };
  box.innerHTML=`<p class="pl-note">Clear sky · Copenhagen · ${$('p1Gap').value} m gap · ${$('p1Height').value} m building. Counts each 10-minute interval if any sample gets direct sun at its midpoint. Balcony at 90 cm, rooms at 80 cm, glazing at three heights. A small patch counts. Furniture and curtains excluded.</p>
    <div class="pl-sun"><table><thead><tr><th>Balcony</th><th>Before</th><th>With P1</th></tr></thead><tbody>`+
    DAYLIGHT.res.map(({day,rows})=>'<tr><th>'+day+'</th>'+rows[0].spans.map(cell).join('')+'</tr>').join('')+
    '</tbody></table></div>'+DAYLIGHT.res.map(({day,rows},i)=>`<details ${i?'':'open'}><summary>${day} · Windows & rooms</summary>
    <div class="pl-sun"><table><thead><tr><th>Area</th><th>Before</th><th>With P1</th></tr></thead><tbody>`+
    rows.slice(1).map(r=>'<tr><th>'+r.label+'</th>'+r.spans.map(cell).join('')+'</tr>').join('')+'</tbody></table></div></details>').join('')+
    '<p class="pl-note">Estimates from plan 621 and the model. Surrounding heights and P1 geometry are approximate. Change the date and dimensions with H.</p>';
}
function changeSkyDate() {
  pauseClock();
  if (!$('skyDate').value || !$('skyDate').validity.valid) $('skyDate').value=cphDay.format(new Date());
  DAYLIGHT.res=null;
  refreshStudy();
  updateSun(+$('sunrange').value,true);
}
$('skyDate').onchange=changeSkyDate;
seasons.forEach((md,i)=>{
  const button=document.createElement('button');
  button.textContent=seasonLabels[i];
  button.onclick=()=>{ $('skyDate').value=$('skyDate').value.slice(0,4)+'-'+md; changeSkyDate(); };
  $('seasons').append(button);
});
for (const id of ['p1Gap','p1Height','p1Show']) $(id).onchange=()=>{
  if (!$(id).validity.valid || !$(id).value) $(id).value=$(id).defaultValue;
  applyP1(); showExposure(); refreshStudy();
};
$('blogProject').hidden = location.protocol !== 'file:';
$('compareSun').onclick=()=>{closeMenu(); PLAN_UI.tab='sun'; setPlan(true);};
for (const [id,target,pitch] of [['p1View',[6,27],-0.16],['streetView',[-14,20],-0.29],['turnView',[5,19],-0.84]]) {
  $(id).onclick=()=>{
    PLAN.spawns[id]={p:[0.3,9.85],t:target,pitch};
    closeMenu(); autoTarget=null; spawn(id); setMode('walk');
  };
}

// Eye-level sky search is distinct from the waist-height balcony coverage table.
function aimAtSky(moonTarget,first) {
  if (!modelRoot) return;
  if (mode!=='walk') { player.pos.copy(b2t(0.3,9.85,EYE)); setFeet(0); }
  setMode('walk');
  autoTarget=null;
  const eye=player.pos.clone();
  eye.y-=crawl.k*(EYE-CRAWL_EYE);
  const blockers=sunEnvelope();
  if(p1Block.visible) blockers.push(...p1Block.children);
  const visible=v=>{
    sunRay.set(eye,v);
    return !sunRay.intersectObjects(blockers,false).length;
  };
  if(first){
    let found=false;
    for(let m=0;m<1440;m+=2){
      const {alt,az}=ephSky(cphUTC(m/60)).sun;
      if(alt<=0 || !visible(altAzVec(alt,az))) continue;
      pauseClock();
      $('sunrange').value=m/60;
      updateSun(m/60,true);
      found=true;
      break;
    }
    if(!found){showToast('No direct sun at eye level here on this date');return;}
  }
  const v=moonTarget ? altAzVec(skyNow.moonAlt,skyNow.moonAz) : SUN_REAL;
  const name=moonTarget?'Moon':'Sun';
  player.yaw=Math.atan2(-v.x,-v.z);
  player.pitch=Math.max(0,Math.asin(v.y));
  closeMenu();
  const status=v.y<=0?'below horizon':visible(v)?'straight ahead':'behind the buildings or balcony';
  showToast($('sunout').value+' · '+name+' '+status);
}
$('findSun').onclick=()=>aimAtSky(false,false);
$('firstSun').onclick=()=>aimAtSky(false,true);
$('findMoon').onclick=()=>aimAtSky(true,false);
