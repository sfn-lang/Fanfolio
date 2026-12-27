const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict')
const cases=[
 ['中文','周杰伦','周杰倫|Jay Chou|周杰伦'],
 ['英文','Radiohead','Radiohead'],
 ['韩文','엔하이픈','ENHYPEN'],
 ['日文','宇多田ヒカル','宇多田ヒカル|Hikaru Utada'],
 ['别名','符','ENHYPEN'],
 ['作品','OK Computer','OK Computer.*Radiohead'],
 ['同名','Hello','Hello.*Adele',true],
 ['重复版本','Thriller','Thriller.*Michael Jackson'],
 ['无结果','ffnoresult92746291',null]
]
;(async()=>{
 const live=process.argv.includes('--live'),mode=live?'live':'mock'
 const browser=await chromium.launch({channel:'chrome'})
 try{
 const page=await browser.newPage()
 let http=[];page.on('response',r=>{if(r.url().startsWith('https://musicbrainz.org/'))http.push(r.status())})
 await page.goto(require('url').pathToFileURL(require('path').resolve('index.html')).href)
 await page.click('#demo')
 let fixture
 if(!live){
  await page.route('https://musicbrainz.org/**',r=>r.fulfill({json:{recordings:fixture,'release-groups':fixture}}))
  await page.route('https://coverartarchive.org/**',r=>r.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64')}))
 }
 const data=[]
 for(const [label,q,expected,song] of cases){
  const title=song?'Hello':label==='重复版本'||label==='作品'?q:'Album'
  const name=song?'Adele':label==='重复版本'?'Michael Jackson':label==='作品'?'Radiohead':expected?.split('|')[0]
  const id='48140466-cff6-3222-bd55-63c27e43190d'
  const item={title,id,'artist-credit':[{name}],releases:[{'release-group':{id}}]}
  fixture=expected?[item,item]:[]
  await page.selectOption('#kind',{index:song?1:0})
  await page.fill('#q',q)
  if(!live)await page.evaluate(()=>last=0)
  else await page.waitForTimeout(1300)
  http=[];await page.click('#go')
  await page.waitForFunction(()=>!document.querySelector('#msg').textContent.includes('正在搜索'),null,{timeout:50000})
  const result=await page.evaluate(()=>analytics.debug.filter(e=>e.name==='search_result').at(-1))
  const list=result?.status==='ok'&&result.count?await page.locator('#list button').allInnerTexts():[]
  const rank=expected?list.findIndex(t=>new RegExp(expected,'is').test(t))+1:0
  const hit=result?.status==='ok'&&(expected?rank>0:list.length===0)
  let art=null
  if(rank){
   const row=page.locator('#list button').nth(rank-1)
   await row.locator('small').filter({hasText:/· 封面$/}).waitFor({timeout:live?21000:2000}).catch(()=>{})
   art=await row.locator('small').filter({hasText:/· 封面$/}).count()>0
  }
  if(!live){assert(hit);assert.equal(list.length,expected?1:0);if(expected)assert(art)}
  const record={label,http:http.join('/'),hit,rank,top3:expected?rank>0&&rank<=3:null,art,ms:result?.ms,reason:result?.status!=='ok'?result?.status:!hit?'miss':art===false?'cover':''}
  data.push(record);console.log(record)
 }
 fs.mkdirSync('private',{recursive:true})
 const file='private/'+mode+'.json',previous=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):null
 const score=k=>{const v=data.filter(r=>r[k]!=null);return v.length?v.filter(r=>r[k]).length/v.length:null}
 const summary={mode,version:require('../package.json').version,time:new Date(),hit:score('hit'),top3:score('top3'),art:score('art'),data}
 fs.writeFileSync(file,JSON.stringify(summary,null,2))
 fs.writeFileSync('private/'+mode+'-'+Date.now()+'.json',JSON.stringify(summary,null,2))
 console.table(data.map(r=>{const before=previous?.data.find(t=>t.label===r.label);return {...r,deltaMs:before?r.ms-before.ms:null,previousHit:before?.hit}}))
 console.log(mode,summary.hit,summary.top3,summary.art)
 }finally{await browser.close()}
})()
