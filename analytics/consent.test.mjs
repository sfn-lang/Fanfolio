import vm from 'node:vm'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {valid} from './worker.mjs'

for(const [channel,campaign] of [['share','template'],['threads','beta']]){
const ui={},storage={},sent=[],listeners={}
const localStorage={getItem:k=>storage[k],setItem:(k,v)=>storage[k]=v,removeItem:k=>delete storage[k]}
const context={
 crypto,URLSearchParams,AbortSignal,performance,innerWidth:390,k:0,n:9,
 navigator:{language:'zh-CN'},location:new URL('https://sfn-lang.github.io/Fanfolio/?utm_source='+channel+'&utm_campaign='+campaign+'&by=private'),
 localStorage,addEventListener:(key,fn)=>listeners[key]=fn,
 $:key=>ui[key]??={selectedIndex:0},setTimeout:()=>1,clearTimeout(){},
 fetch:async(url,{body})=>{sent.push({url,body});return {ok:sent.length>1,status:sent.length>1?204:503}}
}
const source=fs.readFileSync('analytics.js','utf8').replace('__FF_ENDPOINT__','https://example.invalid')
const api=vm.runInNewContext(source+'\nanalytics',context)
api.init();api.start()
await listeners.pagehide()
assert.equal(sent.length,0)
assert.deepEqual(storage,{})
ui.allow.onclick()
api.start();api.begin('search','album').end('ok',0)
await listeners.pagehide();await listeners.online()
assert.equal(sent.length,2)
assert.equal(sent[0].body,sent[1].body)
assert(!sent[1].body.includes('private'))
const rows=JSON.parse(sent[1].body)
assert(rows.every(e=>valid(e)))
assert.equal(rows.filter(e=>e.name==='referral_visit').length,channel==='share'?1:0)
assert(rows.length&&rows.every(e=>e.utm_source===channel&&e.utm_campaign===campaign))
await ui.forget.onclick()
assert(sent[2].url.endsWith('/delete'))
assert.equal(sent[2].body,rows[0].anonymous_id)
api.track('page_view')
await listeners.online()
assert.equal(sent.length,3)
context.location.search='?developer=1'
vm.runInNewContext(source+'\nanalytics',{...context}).init()
assert(ui.allow.disabled)
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'fanfolio-report-'))
try{
 const date='2026-12-26',day=86400000
 const fixture=[['page_view',-7],['page_view',-1],['page_view',0],['create_start',0],['slot_fill',0],['template_complete',0],['export_result',0],['create_start',0]]
 const sql=fixture.map(([name,offset],i)=>{
  const timestamp=Date.parse(date)+offset*day+i
  const e={...rows[0],timestamp,name,event_id:crypto.randomUUID(),creation_id:i===7?'second':'first',method:'download',status:'requested'}
  return "INSERT INTO events VALUES("+timestamp+",'"+JSON.stringify(e)+"');"
 })
 fs.writeFileSync(path.join(dir,'test.sql'),'CREATE TABLE events(ts INTEGER,payload TEXT);'+sql.join(''))
 execFileSync(process.execPath,[path.resolve('analytics/report.mjs'),'test.sql',date],{cwd:dir})
 const csv=fs.readFileSync(path.join(dir,'private/metrics.csv'),'utf8')
 for(const key of ['首格率','完成率','导出率','D7留存','七日二次制作'])assert(csv.includes(key+',100.00% (1/1)'),key)
 assert(csv.includes('D1留存,—'))
}finally{
 for(const file of ['private/metrics.csv','private/dashboard.html','private/events.ndjson','test.sql'])fs.rmSync(path.join(dir,file),{force:true})
 fs.rmdirSync(path.join(dir,'private'));fs.rmdirSync(dir)
}
console.log('PASS simulated production: opt-in, idempotent retry, deletion, developer exclusion, report fixtures')

}
