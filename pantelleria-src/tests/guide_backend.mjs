// Exercise the real Convex handlers against an in-memory stand-in. No network or deployment.
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'
const result = await build({
  entryPoints:[fileURLToPath(new URL('../../convex/pantelleria.ts',import.meta.url))],
  write:false,bundle:true,platform:'node',format:'esm'
})
const api = await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))
const tables={
  panPlayers:[{player:'visitor1',publicId:'a'},{player:'visitor2',publicId:'b'},{player:'islandowner',publicId:'c',owner:true}],
  panHouseholds:[],
  panReports:[
    {_id:'story',kind:'memory',status:'open',note:'a story',target:'Porto',name:'private',publicId:'a'},
    {_id:'issue',kind:'house',status:'open',note:'private',publicId:'a'}
  ]
}
const db={
  query(table){return {withIndex(index,fn){
    const rows=fn({eq:(key,v)=>tables[table].filter(r=>r[key]===v)})
    return {unique:()=>rows[0],order:()=>({take:n=>rows.slice(0,n)})}
  }}},
  insert(table,row){tables[table].push({...row,_id:table+tables[table].length})},
  get(id){return Object.values(tables).flat().find(r=>r._id===id)},
  patch(id,values){Object.assign(this.get(id),values)},
}
const call=(name,args)=>api[name]._handler({db},args)
const player='visitor1', state={garage:{vespa:{x:1,y:2,h:3}}}
await call('saveHousehold',{player,state})
assert.deepEqual(await call('myHousehold',{player}),state)
assert.equal(await call('myHousehold',{player:'visitor2'}),null)
await assert.rejects(call('saveHousehold',{player,state:{garage:{},home:{x:Infinity,y:0,h:0}}}))
await assert.rejects(call('saveHousehold',{player:'stranger',state}))
const publish=(player,id,publish=true)=>call('publishMemory',{player,id,publish})
await assert.rejects(publish(player,'story'))
await assert.rejects(publish('islandowner','issue'))
assert.deepEqual(await call('memories',{}),[])
await publish('islandowner','story')
assert.deepEqual(await call('memories',{}),[{id:'story',place:'Porto',text:'a story'}])
await publish('islandowner','story',false)
assert.deepEqual(await call('memories',{}),[])
console.log('Household isolation, invalid positions and memory moderation passed')
