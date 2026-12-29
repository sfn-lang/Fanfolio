import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import worker from './worker.mjs'
import {chromium} from 'playwright'
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('analytics/schema.sql','utf8'))
const env={ADMIN_KEY:crypto.randomUUID()+crypto.randomUUID(),DB:{prepare:sql=>({bind:(...args)=>({all:()=>({results:db.prepare(sql).all(...args)})})})}}
const root='https://admin.example.test'
function request(path,session='',password){
 const body=password?new URLSearchParams({password}).toString():undefined
 return worker.fetch(new Request(root+path,{method:body?'POST':'GET',headers:{cookie:session,...(body?{origin:root,'Content-Type':'application/x-www-form-urlencoded','Content-Length':String(body.length)}:{})},body}),env)
}
assert.equal((await request('/admin/data')).status,401)
assert.equal((await request('/admin/login','','X'.repeat(env.ADMIN_KEY.length))).status,401)
const login=await request('/admin/login','',env.ADMIN_KEY)
assert.equal(login.status,303)
const cookie=login.headers.get('Set-Cookie').split(';')[0]
assert.equal((await request('/admin/data',cookie+'1')).status,401)
assert.equal((await request('/admin/data?device=unknown',cookie)).status,400)
assert.equal((await request('/admin/data?from=2020-01-01',cookie)).status,400)
const now=Date.now()-3000
function insert(uid,utm_source,device_type,names,environment='production',time=now){
 names.forEach((name,i)=>db.prepare('INSERT INTO events VALUES(?,?,?,?)').run(crypto.randomUUID(),uid,time+i,JSON.stringify({environment,utm_source,device_type,name,session_id:uid,creation_id:uid,status:name==='export_result'?'requested':'ok',method:'download'})))
}
const full=['page_view','create_start','slot_fill','template_complete','export_result']
insert('a','weibo','mobile',[...full,'cover_change_open','cover_change_result'])
insert('b','direct','desktop',['page_view','create_start','slot_fill','export_result'])
insert('c','direct','desktop',full,'test')
insert('d','weibo','mobile',full,'development')
insert('e','weibo','mobile',full,'qa')
insert('f','weibo','mobile',full,'production',now-9*86400000)
for(const surface of ['showcase','preset']){
 for(const name of [...full,surface==='showcase'?'showcase_view':'preset_apply']){
  db.prepare('INSERT INTO events VALUES(?,?,?,?)').run(crypto.randomUUID(),surface,now,JSON.stringify({name,surface,environment:'production',device_type:'mobile',utm_source:'weibo',session_id:surface,creation_id:surface}))
 }
}
const result=async q=>(await (await request('/admin/data'+q,cookie)).json()).find(r=>r.dim==='total')
const all=await result('')
assert.equal(all.preset_apply,1);assert.equal(all.showcase_view,1)
assert.deepEqual([all.page_view,all.start,all.complete,all.export,all.any_export,all.cover_change_result],[2,2,1,1,2,1])
assert.equal((await result('?channel=weibo&device=mobile')).export,1)
assert.equal(await result('?channel=weibo&device=desktop'),undefined)
const browser=await chromium.launch({channel:'chrome'})
try{
 const p=await browser.newPage({viewport:{width:375,height:800}})
 await p.route(root+'/**',async r=>{
  const u=new URL(r.request().url())
  const res=await request(u.pathname+u.search,cookie)
  await r.fulfill({status:res.status,headers:Object.fromEntries(res.headers),body:await res.text()})
 })
 await p.goto(root+'/admin')
 await p.waitForSelector('#stages .stage')
 assert.equal(await p.locator('#stages b').first().innerText(),'2')
 await p.selectOption('select[name=channel]','weibo')
 await p.click('#filter button')
 await p.waitForSelector('#stages .stage')
 assert.equal(await p.locator('#stages b').first().innerText(),'1')
 insert('threads-real','threads','mobile',full)
 insert('threads-test','threads','mobile',full,'test')
 assert.equal((await result('?channel=threads&device=mobile')).export,1)
 assert.equal(await result('?channel=threads&device=desktop'),undefined)
 assert.equal(await p.locator('option[value=threads]').innerText(),'Threads')
 db.exec('DELETE FROM events')
 await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')))
 await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('没有数据'))
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 console.log('PASS dashboard auth, session tamper, filtering, cohort order, data isolation, refresh, mobile')
}finally{await browser.close()}
