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
  // TRUST disposition illustration, 17 April 2024. The visible elevation has paired
  // window bays, brick pilasters and an open colonnade below the projecting gable.
  // Detail dimensions and the continuation on the far face are inferred.
  const brick = ['#e4d7c6','#c9ad93','#b28b70','#985f46'].map((color,i)=>
    std({map:facadeTex({brick:color,mortar:['#e3dbcf','#cfbfb0','#c3a995','#bb9681'][i],vary:0.11,windows:false,seed:81+i}),roughness:0.9}));
  const metal=std({color:0x44332d,roughness:0.53}), stone=std({color:0xd9cdbf});
  const cap=std({color:0xf2eee6}), reveal=std({color:0x72594d}), recess=std({color:0x59483f});
  const panes=[0x899597,0x69787e,0x8e8276,0xb7b2a5].map(color=>std({color,roughness:0.25}));
  const occupancy=rng(62125);
  function roomGlass(unlit){
    const n=occupancy();
    return n<0.06?p1Lights[2]:n<0.19?p1Lights[1]:n<0.47?p1Lights[0]:unlit;
  }
  const box=(m,x,y,z,w,h,d)=>put(p1Block,boxUV(w,h,d),m,x,y,z);
  // One continuous backing wall. Build the reveals out to z=0, keeping the
  // street-facing brick piers on the original building line.
  box(brick[0],40,4.4,-8.5,80,14,16.46);
  const bay=80/24;
  const palette=[0,0,1,1,2,2,3,2,1,1,2,2,3,3,2,2,1,1,2,2,3,3,0,0];
  const windowUnit=(x,y,z,side,j,i)=>{
    const glass=roomGlass(panes[(i*3+j*j+j*i)%4]);
    const front=(mat,dx,dy,w,h,depth,t)=>box(mat,x+dx,y+dy,z+side*depth,w,h,t);
    front(metal,0,0,2.18,2.27,0,0.12);
    front(glass,0,0.075,2.03,2.12,0.069,0.025);
    // Narrow opening light with a lower crossbar and a fixed picture pane.
    const hand=i%2===0?1:-1;
    front(metal,hand*0.36,0.06,0.055,2.15,0.093,0.048);
    front(metal,hand*0.7,0.59,0.67,0.055,0.093,0.048);
    front(stone,0,-0.075,2.27,0.08,0.122,0.28);
    front(reveal,0,2.27,2.25,0.068,0.115,0.25);
  };
  for(let i=0;i<24;i++){
    const x=(i+0.5)*bay, m=brick[palette[i]];
    for(const side of [1,-1]){
      const z=side===1?0:-17;
      const wall=(mat,dx,y,w,h,depth)=>box(mat,x+dx,y,z-side*depth/2,w,h,depth);
      const cheek=(bay-2.22)/2;
      for(const sign of [-1,1]) wall(m,sign*(bay-cheek)/2,4.4,cheek,13.68,0.29);
      for(let j=0;j<4;j++){
        const base=4.4+j*3.42;
        wall(m,0,base,2.22,0.52,0.29);
        wall(m,0,base+2.86,2.22,0.56,0.29);
        windowUnit(x,base+0.58,z-side*0.205,side,j,i);
        wall(brick[Math.min(3,palette[i]+1)],0,base+3.36,bay,0.06,0.31);
      }
      // Full-height vertical shadow gaps separate pairs of residential windows.
      if(i%2===0 && i>0){
        box(reveal,x-bay/2,4.4,z+side*0.045,0.2,13.68,0.12);
        box(m,x-bay/2+0.16,4.4,z+side*0.115,0.22,13.68,0.25);
      }
      wall(brick[Math.min(3,palette[i]+1)],0,18.08,bay,0.33,0.36);
    }
  }
  // Light parapet over a recessed shadow line, wrapping around both ends.
  box(reveal,40,18.41,-8.5,80,0.08,17);
  box(cap,40,18.49,-8.5,80,0.36,17);
  for(const z of [-0.14,-16.86])box(cap,40,18.85,z,80,0.15,0.28);
  for(const x of [0.14,79.86])box(cap,x,18.85,-8.5,0.28,0.15,17);
  // Glazed street level, deep corner recesses and the centre cycle passage.
  box(stone,40,4.13,-8.5,80,0.27,17);
  for(let k=0;k<12;k++){
    const x=(k+0.5)*2*bay, m=brick[palette[2*k]];
    const left=Math.max(k*2*bay,k>=6?44:0),right=Math.min((k+1)*2*bay,k<6?36:80);
    const corner=k===0||k===11;
    const cx=(left+right)/2;
    if(right>left){
      const inset=corner?3.2:0.55;
      const end=corner?(k===0?2:-2):0;
      box(recess,cx+end/2,0,-8.5,right-left-Math.abs(end),4.13,17-2*inset);
      for(const side of [1,-1]){
        const z=side===1?0:-17;
        const w=right-left-Math.abs(end)-0.58;
        const centre=cx+end/2;
        box(metal,centre,0.04,z-side*(inset-0.045),w,3.54,0.11);
        const glass=roomGlass(panes[k%3]);
        for(let l=0;l<4;l++){
          const xx=centre+w*(l-1.5)/4;
          box(glass,xx,0.12,z-side*(inset-0.112),w/4-0.07,2.48,0.035);
          box(glass,xx,2.68,z-side*(inset-0.112),w/4-0.07,0.82,0.035);
        }
        box(m,centre,3.58,z-side*inset/2,w+0.12,0.55,inset);
        if(!corner)for(const edge of [left+0.15,right-0.15])
          box(m,edge,0,z-side*0.24,0.3,4.13,0.52);
      }
    }
    if(corner)for(const z of [-0.48,-5.7,-11.3,-16.52])
      for(const dx of [-2.84,2.84])box(metal,x+dx,0,z,0.26,4.13,0.26);
  }
  for(const x of [35.8,44.2])box(brick[2],x,0,-8.5,0.4,4.13,17);
  // Projecting box windows at the street corner. The other two gable bays are inset.
  for(const end of [-1,1]){
    const x=end===-1?0:80;
    for(let j=0;j<4;j++){
      const y=4.98+j*3.42;
      box(reveal,x,4.4+j*3.42,-8.5,0.065,0.06,17);
      for(const z of [-2.15,-8.5,-14.85]){
        const projection=z===-2.15?0.86:0.12, glass=roomGlass(panes[(j+1)%4]);
        box(metal,x+end*(projection/2-0.01),y,z,projection+0.03,2.3,2.32);
        box(glass,x+end*(projection+0.02),y+0.1,z,0.04,2.1,2.12);
        box(metal,x+end*(projection+0.05),y+0.08,z+0.29,0.04,2.14,0.065);
        if(projection>0.5)for(const face of [-1,1])
          box(glass,x+end*0.43,y+0.1,z+face*1.17,0.67,2.1,0.03);
      }
    }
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
