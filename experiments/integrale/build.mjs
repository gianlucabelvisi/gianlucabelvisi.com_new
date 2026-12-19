import sharp from 'sharp'
const src=await sharp('source.jpg').resize(500,500).removeAlpha().raw().toBuffer()
const palette='101123 232137 343b55 506588 7994b0 aab6cb d3dae1 fffaf0 981d32 ef4135 ff993d 214494 4095d1'.split(' ').map(s=>[...Buffer.from(s,'hex')])
function sample(x,y){
 let i=(Math.round(y)*500+Math.round(x))*3
 let [r,g,b]=src.subarray(i,i+3)
 if(g>r+35&&g>b+35)return 0
 let best=Infinity,index=0
 palette.forEach(([R,G,B],j)=>{
  let d=(r-R)**2+(g-G)**2+(b-B)**2
  if(d<best){best=d;index=j}
 })
 return index
}
const w=88,h=42,n=32,buf=Buffer.alloc(w*h*n*4)
for(let z=0;z<n;z++)for(let x=0;x<w;x++)for(let y=0;y<h;y++){
 const d=Math.min(y,41-y),u=Math.min(Math.abs(x-17),Math.abs(x-72)),r=Math.hypot(u,z-7)
 const wheel=r<7.6&&d>=2&&d<8
 const inset=z<21?0:Math.floor((z-19)*.36)
 let edge=2+inset+(u>9&&z<20?1:0)
 const left=z<13?0:z<18?2:z<21?3+(z-18)*5:26+Math.round((z-21)*1.45)
 const right=z<20?87:86-Math.floor((z-20)*.87)
 const end=Math.min(x-left,right-x)
 const side=d-edge
 let c
 if(wheel){
  c=d>2||r>5.6?0:r>4.6?6:r<1.6?2:
    Math.round(Math.atan2(z-7,u)*4/Math.PI*2)%2?3:7
 }else if(z>=4&&end>=0&&side>=0&&end+side>=2){
  const X=94+x*3.55,Y=159-z*3.55
  c=sample(X,185+(y-2)*3.61)
  if(side<2&&z<31)c=sample(X,Y)
  if(end<2&&z<19&&side>0)c=sample((x<44?86:414)+(x<44?1:-1)*(y-2)*3.78,469-z*3.7)
  if(x===2&&z>=13&&z<=17&&side>=1){
   const lamp=Math.hypot(Math.min(Math.abs(d-6),Math.abs(d-11)),z-15)
   if(d<15)c=lamp<1.6?(z===14?5:7):0
  }
  if(z<5)c=0
  if(z>=21&&z<31&&side<2){
   c=side===0&&z===21?0:[51,52,66,67].includes(x)||end<2||z===30?0:z>27?3:2
  }
  if(z>=21&&z<31&&end<2&&side>=2){
   c=sample(x<44?182+(z-21)*4.7:389-(z-21)*2.7,198+(y-6)*3.6)
  }
  if(z===31&&(side===0||end===0))c=1
  if(z>=10&&z<=17&&x>=36&&x<=43&&side<2){
   const digit=['00110','01110','11010','10010','11111','00010','00010']
   c=digit[16-z]?.[x-37]==='1'?0:7
  }
 }else if(z>=21&&z<=22&&x>=30&&x<=32&&d<4)c=z===22?9:0
 else continue
 buf.set([...palette[c],255],4*((z*h+y)*w+x))
}
await sharp(buf,{raw:{width:w,height:h*n,channels:4}}).png().toFile('stack.png')
