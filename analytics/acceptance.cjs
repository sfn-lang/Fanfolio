// Run against the real Pages + Worker with a fresh browser context.
// WRANGLER_JS points at the authenticated Wrangler CLI entry point.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
function query(sql){
 const response=execFileSync(process.execPath,[process.env.WRANGLER_JS,'d1','execute','fanfolio-events','--remote','--command',sql,'--json'],{encoding:'utf8',timeout:60000})
 return JSON.parse(response)[0].results
}
function check(uid,date,expect){
 const rows=query("SELECT payload FROM qa_events WHERE uid='"+uid+"' ORDER BY ts")
 assert(rows.every(r=>JSON.parse(r.payload).environment==='qa'))
 if(expect){
  const names=rows.map(r=>JSON.parse(r.payload)).filter(e=>e.status==='ok').map(e=>e.name)
  assert(rows.some(r=>JSON.parse(r.payload).name==='view_switch'))
  assert(names.includes('album_pick_result')&&names.includes('cover_change_result'))
 }
 const [{leaks}]=query("SELECT count(*) leaks FROM events WHERE uid='"+uid+"' OR json_extract(payload,'$.environment')!='production'")
 assert.equal(leaks,0)
 fs.mkdirSync('private/qa',{recursive:true})
 const tmp='private/qa/acceptance.sql'
 fs.writeFileSync(tmp,'CREATE TABLE qa_events(ts INTEGER,payload TEXT);\n'+rows.map(({payload})=>"INSERT INTO qa_events VALUES("+JSON.parse(payload).timestamp+",'"+payload.replaceAll("'","''")+"');").join('\n'))
 try{execFileSync(process.execPath,['analytics/report.mjs',tmp,date,'--qa'])}finally{fs.unlinkSync(tmp)}
 const csv=fs.readFileSync('private/qa/metrics.csv','utf8')
 for(const field of ['PV','UV','制作人数','首格人数','同款访问'])assert(csv.includes(field+','+expect+'\n'),field)
 assert(fs.readFileSync('private/qa/dashboard.html','utf8').includes('PV<b>'+expect+'</b>'))
 console.log('QA rows:',rows.length,'PV, UV, referral, creator, first fill:',expect,'production leaks:',leaks)
}
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 const calls=[]
 p.on('request',r=>{if(r.url().includes('workers.dev'))calls.push(r.url())})
 p.on('response',r=>{if(r.url().includes('workers.dev'))console.log(r.status(),new URL(r.url()).pathname)})
 const open=()=>p.locator('summary').filter({hasText:'匿名分析'}).click()
 let uid,date
 try{
  await p.goto('https://sfn-lang.github.io/Fanfolio/?acceptance=1&utm_source=share&utm_campaign=template')
  await open()
  await p.waitForTimeout(900)
  assert.equal(calls.length,0)
  assert(await p.isEnabled('#allow'),'QA build unavailable')
  await p.click('#allow')
  uid=await p.evaluate(()=>localStorage.getItem('ffQA.uid'))
  assert.match(uid,/^[0-9a-f-]{36}$/)
  date=new Date(Date.now()+28800000).toISOString().slice(0,10)
  await p.click('#demo');await p.click('[data-view=gallery]');await p.locator('#list button').first().click()
  await p.locator('#slots button').first().tap()
  await p.tap('#changeArt')
  const [picker]=await Promise.all([p.waitForEvent('filechooser'),p.tap('#artLocal')])
  await picker.setFiles({name:'synthetic.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64')})
  await p.waitForFunction(()=>picks[0].coverKey==='local')
  await p.waitForFunction(()=>!Object.keys(localStorage).some(k=>k.startsWith('ffQA.q.')))
  assert(calls.length&&calls.every(url=>url.endsWith('/qa/events')))
  check(uid,date,1)
 }finally{
  try{
   if(uid){
    await p.click('#forget')
    await p.waitForFunction(()=>!localStorage.getItem('ffQA.uid'))
    assert(calls.at(-1).endsWith('/qa/delete'))
    check(uid,date,0)
    const n=calls.length
    await p.click('#custom');await p.fill('#manualTitle','QA');await p.click('#addText');await p.waitForTimeout(900);assert.equal(calls.length,n)
   }
  }finally{await browser.close()}
 }
})()
