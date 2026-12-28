import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import worker from './worker.mjs'
import {chromium} from 'playwright'
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('analytics/schema.sql','utf8'))
const env={DB:{prepare:q=>({bind:(...a)=>({run:()=>db.prepare(q).run(...a)})}),batch:rows=>rows.map(r=>r.run())}}
const post=(path,data)=>worker.fetch(new Request('https://example.test/'+path,{method:'POST',headers:{Origin:'https://sfn-lang.github.io'},body:data}),env)
const browser=await chromium.launch({channel:'chrome'})
try{
 const p=await browser.newPage()
 await p.route('**/*',r=>r.request().url().endsWith('analytics.js')?r.fulfill({path:'analytics.js',contentType:'application/javascript'}):r.request().isNavigationRequest()?r.fulfill({path:'index.html',contentType:'text/html'}):r.abort())
 await p.goto('https://sfn-lang.github.io/Fanfolio/?utm_source=share&utm_campaign=template')
 await p.click('#demo')
 await p.fill('#q','private-phrase')
 for(let i=0;i<10;i++){await p.click('#custom');await p.click('#addText')}
 await p.click('summary:has-text(\"匿名分析\")')
 await p.click('#feedback')
 await p.click('#save')
 await p.waitForFunction(()=>analytics.debug.some(e=>e.name==='export_result'))
 const rows=await p.evaluate(()=>analytics.debug)
 for(const name of ['referral_visit','template_complete','slot_replace','feedback_submit','export_result','create_start'])assert.equal(rows.filter(e=>e.name===name).length,1,name)
 assert(!JSON.stringify(rows).includes('private-phrase'))
 assert.equal((await post('events',JSON.stringify(rows.slice(0,1)))).status,400)
 const events=rows.map(e=>({...e,environment:'production'}))
 const send=async data=>(await post('events',JSON.stringify(data))).status
 assert.equal(await send([{...events[0],nickname:'x'}]),400)
 for(let i=0;i<events.length;i+=15)for(let j=0;j<2;j++)assert.equal(await send(events.slice(i,i+15)),204)
 const count=()=>db.prepare('SELECT count(*) AS n FROM events').get().n
 assert.equal(count(),events.length)
 await post('delete',events[0].anonymous_id)
 await send(events.slice(0,1))
 assert.equal(count(),0)
 console.log('PASS analytics: automation excluded, private input omitted, funnel, dedupe and erasure')
}finally{await browser.close()}
