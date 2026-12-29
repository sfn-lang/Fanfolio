import assert from 'node:assert/strict'
import worker from './worker.mjs'
const memory=new Map()
globalThis.caches={default:{match:async k=>memory.get(k)?.clone(),put:async(k,r)=>memory.set(k,r)}}
const origin='https://sfn-lang.github.io'
function call(title='Test',from=origin){
 return worker.fetch(new Request('https://catalog.example/search',{method:'POST',headers:{origin:from},body:JSON.stringify({song:true,title,artist:'demo'})}),{}, {waitUntil:p=>p})
}
let calls=0
globalThis.fetch=async url=>{
 calls++
 if(url.includes('musicbrainz'))return new Response(null,{status:503})
 assert(url.startsWith('https://api.deezer.com/search?'))
 return Response.json({data:[{title:'Test',artist:{name:'demo'},preview:'private-audio-url',album:{title:'Album'}}]})
}
assert.equal((await call('Test','https://elsewhere.example')).status,403)
const first=await (await call()).json()
assert.equal(first.source,'deezer')
assert(!JSON.stringify(first).includes('private-audio-url'))
assert.equal((await (await call('test')).json()).cache,'hit')
assert.equal(calls,2)
const key=[...memory.keys()][0]
assert.match(key,/\/[a-f0-9]{64}$/)
memory.set(key,Response.json({...first,at:Date.now()-86400002}))
globalThis.fetch=async()=>new Response(null,{status:503})
assert.equal((await (await call()).json()).cache,'stale')
assert.equal((await call('other')).status,503)
assert.equal(memory.size,1)
console.log('PASS music fallback, public cache, stale-on-error, failure exclusion and origin checks')

const dual=()=>worker.fetch(new Request('https://catalog.example/search',{method:'POST',headers:{origin},body:JSON.stringify({song:true,title:'love is blind',artist:'code kunst'})}),{}, {waitUntil:p=>p})
let recover=false
globalThis.fetch=async url=>{
 if(url.includes('musicbrainz'))return new Response(null,{status:503})
 const rescue=new URL(url).searchParams.get('q')==='love is blind'
 return Response.json({data:[{title:rescue&&recover?'Love is Blind (Feat. Jung Kook of BTS)':'Lounge',artist:{name:'Code Kunst'}}]})
}
assert.equal((await (await dual()).json()).rows[0].title,'Lounge')
assert.equal(memory.size,1)
recover=true
assert.match((await (await dual()).json()).rows[0].title,/^Love is Blind/)
assert.equal((await (await dual()).json()).cache,'hit')
console.log('PASS partial artist result is not cached, title rescue and featured credit')
