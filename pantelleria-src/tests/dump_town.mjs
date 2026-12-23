import { chromium } from 'playwright'; import fs from 'fs';
const br=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await br.newPage({viewport:{width:300,height:200}}); p.on('pageerror',e=>console.log(e.message)); await p.route(/fonts\.(googleapis|gstatic)/,r=>r.abort());
await p.goto('http://localhost:8765/test.html'); await p.waitForFunction(()=>window.__ready,null,{timeout:150000});
const d=await p.evaluate(()=>{const P=__pan,D=__dbg,T=P.TOWN.data,z=T.zone;const xs=z.map(p=>p[0]),ys=z.map(p=>p[1]);const bb=[Math.floor(Math.min(...xs))-40,Math.floor(Math.min(...ys))-40,Math.ceil(Math.max(...xs))+40,Math.ceil(Math.max(...ys))+40];
 const inb=(x,y,m=60)=>x>bb[0]-m&&x<bb[2]+m&&y>bb[1]-m&&y<bb[3]+m; const nx=bb[2]-bb[0],ny=bb[3]-bb[1],H=[],C=[];
 for(let i=0;i<ny;i++)for(let j=0;j<nx;j++){const x=bb[0]+j+.5,y=bb[1]+i+.5;H.push(Math.round(D.heightCubicRaw(x,y)*100));}
 for(let i=0;i<ny;i+=2)for(let j=0;j<nx;j+=2)C.push(D.clsAt(bb[0]+j+1,bb[1]+i+1));
 return {bb,nx,ny,H,C,zone:z,roads:P.ROADS2.map((r,i)=>({i,tier:r.tier,surf:r.surf,w:r.w,lift:r.lift,pts:Array.from(r.pts)})).filter(r=>{for(let k=0;k<r.pts.length;k+=3)if(inb(r.pts[k],r.pts[k+1]))return true}),
 bld:P.BLD.filter(b=>inb(b.cx,b.cy)).map(b=>({n:b.num,town:b.town,pts:b.pts,zmin:b.zmin,zmax:b.zmax,h:b.h})),prom:D.PROM.map(p=>p.map?p.map(q=>[q[0],q[1]]):p),platf2:D.PLATF2.map(t=>t.pts),platf:D.PLATF.map(t=>[t.pts,t.z]),side:T.sidewalks,piazzas:T.piazzas,retaining:T.retaining,stairs:T.stairs,field:T.field,terraces:T.terraces,palms:T.palms,lamps:T.lamps,planters:T.planters,harbour:T.harbour,promZ:T.promZ,cafes:T.cafes,bollards:T.bollards,benches:T.benches}});
fs.writeFileSync('../work/town_dump.json',JSON.stringify(d)); console.log(d.bb,d.nx,d.ny,'roads',d.roads.length,'bld',d.bld.length);
await br.close();
