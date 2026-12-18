// Plan 621, sheets 3a and 5a. Scale bar 200 m ≈ 324 px at 850 px page width.
// P2 corner (586,459), P1 (610,479)–(540,585). Local +X follows P2 at 209°.
// Preliminary TRUST illustration and 2026 dispensation S2025-3185. Rear elevation inferred.
const p1Block = new THREE.Group(), approach = new THREE.Group(), oppositeBlocks = [];
// Both panes of each room share a schedule. Keep the pattern stable when scrubbing time.
const p1Lights = [0xffc482,0xffdfb6,0xffb76b].map((emissive,i)=>
  std({color:[0x526372,0x80919a,0x504e49][i],roughness:0.24,emissive,emissiveIntensity:0}));
function buildP1(put) {
  scene.add(p1Block);
  p1Block.rotation.y = -5 * D2R;
  const brick = ['#d3b798','#b78d70','#966044','#b77a55'].map((color, i) =>
    std({map:facadeTex({brick:color, mortar:'#d1beb0', vary:0.14, windows:false, seed:81+i}), roughness:0.88}));
  const metal = std({color:0x493a33}), stone = std({color:0xc2ad97});
  const panes = [0x526372,0x80919a,0x504e49,0x9c9081].map(color=>std({color,roughness:0.24}));
  const occupancy = rng(62125);
  function roomGlass(unlit) {
    const n = occupancy();
    return n < 0.06 ? p1Lights[2] : n < 0.19 ? p1Lights[1] : n < 0.47 ? p1Lights[0] : unlit;
  }
  const box = (m,x,y,z,w,h,d) => put(p1Block,boxUV(w,h,d),m,x,y,z);
  // 20 bays, a taller ground floor and four residential levels. Local z=0 faces P2.
  for (let i=0;i<20;i++) {
    const x=2+4*i, m=brick[[0,1,1,2,2,3,3,2,1,0][i%10]];
    box(m,x,4.4,-8.5,4,14,17);
    box(stone,x,18.4,-8.5,4,0.45,17);
    if (i!==9 && i!==10 && i!==19) {
      box(m,x,0,-8.5,4,4.4,17);
      box(metal,x,0.12,0.04,3,3.55,0.12);
      const groundGlass = roomGlass(panes[0]);
      for (const dx of [-0.7,0.7]) box(groundGlass,x+dx,0.2,0.11,1.31,3.3,0.04);
    }
    for (let j=0;j<4;j++) {
      const y=5.1+j*3.5;
      for (const side of [-1,1]) {
        const z=side===1?0:-17;
        box(metal,x,y,z+side*0.04,2.1,2.15,0.12);
        const glass = roomGlass(panes[(i*7+j*j+j*i)%4]);
        for (const dx of [-0.49,0.49]) box(glass,x+dx,y+0.08,z+side*0.11,0.91,1.98,0.04);
        box(stone,x,y-0.09,z+side*0.12,2.24,0.1,0.3);
      }
    }
    box(m,x-1.86,4.4,0.1,0.28,14,0.24);
  }
  for (const x of [36,44,77,79]) box(metal,x,0,-1,0.32,4.4,0.32);
  for (let j=0;j<4;j++) for (const z of [-3,-8.5,-14]) {
    box(metal,-0.36,5+j*3.5,z,0.75,2.3,2.3);
    box(roomGlass(panes[j]),-0.75,5.1+j*3.5,z,0.05,2.1,2.1);
  }
  // Plan 621 pp. 34, 41, 48, 56–58, 65. Keep the 19 m parapet as the shadow envelope.
  const sedum = std({map:canvasTex(512,512,(g,w)=>{
    const random=rng(621);
    g.fillStyle='#748049'; g.fillRect(0,0,w,w);
    for(let i=0;i<8000;i++){
      g.fillStyle=['#a3a955','#7c693d','#5f7c42','#9b6b46'][i%4];
      g.fillRect(random()*w,random()*w,random()*8,random()*6);
    }
  },[3,3]),roughness:1});
  box(sedum,40,18.85,-8.5,78.6,0.12,15.6);
  for(const x of [0.14,79.86]) box(metal,x,18.85,-8.5,0.28,0.15,17);
  for(const z of [-0.14,-16.86]) box(metal,40,18.85,z,80,0.15,0.28);
  // Separate at-grade objects from the vertical roof adjustment.
  scene.add(approach);
  const road = std({color:0x736e67}), cycle = std({color:0x875e4c}), line = std({color:0xe6dfcd});
  const paving = (x,z,w,d,y,m) => put(approach,new THREE.BoxGeometry(w,0.02,d),m,x,y,z);
  put(approach,new THREE.CylinderGeometry(5.5,5.5,0.04,48),road,-1,0.065,8);
  paving(-6,8,10,5.5,0.066,road);
  // 4 m two-way cycle path curves into the portal alongside a 2.5 m footway.
  const path = new THREE.CurvePath();
  const point = (x,z)=>new THREE.Vector3(x,0,z);
  path.add(new THREE.LineCurve3(point(-5,8),point(30,8)));
  path.add(new THREE.QuadraticBezierCurve3(point(30,8),point(39,8),point(39,0)));
  path.add(new THREE.LineCurve3(point(39,0),point(39,-17)));
  const count=Math.ceil(path.getLength()/0.6);
  for(let i=0;i<count;i++){
    const a=path.getPointAt(i/count), b=path.getPointAt((i+1)/count);
    const mid=a.clone().lerp(b,0.5), angle=Math.atan2(a.z-b.z,b.x-a.x);
    const strip=(offset,width,y,m,extra=0.01)=>{
      const part=paving(mid.x+Math.sin(angle)*offset,mid.z+Math.cos(angle)*offset,a.distanceTo(b)+extra,width,y,m);
      part.rotation.y=angle;
    };
    strip(0,4,0.09,cycle,0.19);
    strip(3.25,2.5,0.093,stone,0.45);
    if(i%4<2) strip(0,0.07,0.105,line);
  }
  // Young plantings. The designated strip must support nine trees capable of exceeding 15 m.
  const trunk=std({color:0x574636}), greens=[0x54723c,0x799049,0x93a356].map(color=>std({color}));
  for(const x of [6,13,20,27,46,53,60,67,74]){
    paving(x,3.8,4,2.2,0.08,greens[0]);
    put(approach,new THREE.CylinderGeometry(0.08,0.14,3.8,9),trunk,x,1.96,3.8);
    for(let j=0;j<6;j++){
      const a=j*2.4+x;
      const crown=put(approach,new THREE.IcosahedronGeometry(1.05,1),greens[j%3],x+0.74*Math.cos(a),3.3+j*0.36,3.8+0.62*Math.sin(a));
      crown.scale.y=1.28;
    }
  }
  // Sheffield stands between planting beds.
  for(const x of [8.6,15.6,22.6,48.6,55.6,62.6,69.6]) for(let j=0;j<3;j++){
    const xx=x+j*0.82;
    for(const z of [3.3,4.2]) put(approach,new THREE.CylinderGeometry(0.026,0.026,0.78,8),metal,xx,0.45,z);
    paving(xx,3.75,0.055,0.95,0.84,metal);
  }
  mergeByMaterial(approach);
  mergeByMaterial(p1Block);
  applyP1();
}
function applyP1() {
  p1Block.position.copy(b2t(3.5,9 + Number($('p1Gap').value),ZG));
  p1Block.scale.y = Number($('p1Height').value)/19;
  p1Block.visible = $('p1Show').checked;

  approach.position.copy(p1Block.position);
  approach.rotation.copy(p1Block.rotation);
  approach.visible = p1Block.visible;
  p1Block.updateMatrixWorld(true);
  for (const group of [p1Block,approach]) for (const mesh of group.children) mesh.visible = group.visible;
  _outdoor = null;
  shadowDirty = true;
  DAYLIGHT.res = null;
}
