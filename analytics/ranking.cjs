const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage({viewport:{width:390,height:844}})
  const group='a1111111-1111-4111-8111-111111111111'
  const ids=[1,2,3,4,5].map(n=>n+group.slice(1))
  let calls=0
  await p.route('https://musicbrainz.org/**',async r=>{
   calls++
   const releases=ids.map((id,i)=>({id,status:'Official',country:i===1?'JP':'XW',media:[{format:'Digital Media'}],disambiguation:i===0?'member special edition':'','cover-art-archive':{front:i!==2}}))
   releases[3].status='Bootleg'
   await r.fulfill({json:{releases}})
  })
  await p.route('https://coverartarchive.org/**',r=>r.fulfill({path:'preview0.png',contentType:'image/png',headers:{'access-control-allow-origin':'*'}}))
  await p.goto(require('node:url').pathToFileURL(require('node:path').resolve('index.html')).href)
  assert.deepEqual(await p.evaluate(()=>{
   const row=(title,score)=>({title,score,'artist-credit':[{name:'Code Kunst'}]})
   const target='Love is Blind (Feat. Jung Kook of BTS)'
   const rows=[row('Lounge',100),row(target,1)]
   return [rankMusic(rows,'love is blind',true,'code kunst')[0].title,
    ...['swim bts','bts swim','love is blind code kunst','code kunst love is blind','love is blind'].map(q=>parseMusic(q,'').title)]
  }),['Love is Blind (Feat. Jung Kook of BTS)','swim','swim','love is blind','love is blind','love is blind'])
  const checks=await p.evaluate(async()=>{
   const sample=(artist,year)=>({title:'Example (Feat. Guest)', 'artist-credit':[{name:artist}], 'first-release-date':year})
   const rows=[sample('A','2025'),sample('B','2026')]
   const first=q=>rankMusic(rows,q,true)[0].a
   const prior=$('year').value
   $('year').value='2026'
   const result=[first('Example'),first('Example - A'),first('A - Example'),mainTitle('Example ft. Guest')]
   $('year').value='2025';result.push(first('Example'));$('year').value=prior
   const empty={a:'Artist',t:'Song'}
   item(empty);result.push(empty.preview.dataset.cover)
   const failed={...empty,featured:'data:image/png;base64,AA=='}
   item(failed);result.push(failed.preview.dataset.cover);await failed.initialArt;result.push(failed.preview.dataset.cover)
   return result
  })
  assert.deepEqual(checks,['B','A','A','Example','A','暂无封面','加载中','加载失败'])
  await p.evaluate(id=>put(entry('Artist','Album',0,id)),group)
  await p.waitForFunction(()=>picks[0]?.autoKey)
  assert.equal(await p.evaluate(()=>picks[0].autoKey),'release/'+ids[4])
  assert.equal(await p.evaluate(()=>analytics.debug.filter(e=>e.name==='cover_rank_result'&&e.status==='ok').length),1)
  await p.evaluate(async id=>{await editions(id)},group)
  assert.equal(calls,1)
  await p.evaluate(async id=>{
   const r=entry('Artist','Other',1,id)
   put(r);artSlot=1;$('artDialog').showModal();swapArt(card('Local','Cover',3),'local')
   await editions(id)
  },'b'+group.slice(1))
  assert.equal(await p.evaluate(()=>picks[1].coverKey),'local')
  assert.equal(await p.evaluate(()=>fronts([{id:'x',status:'Official'}]).length),0)
  console.log('PASS verified front, edition ranking, cache and manual override')
 }finally{await browser.close()}
})()
