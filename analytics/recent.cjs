const {chromium}=require('playwright'),fs=require('fs')
const cases=[
 ['love is blind','code kunst','^Love is Blind( \\(Feat|$)','CODE KUNST'],
 ['swim bts','','^SWIM$','^BTS$'],
 ['bts swim','','^SWIM$','^BTS$'],
 ['Love is Blind','','^Love is Blind( \\(Feat|$)','CODE KUNST'],
 ['Love is Blind - CODE KUNST','','^Love is Blind( \\(Feat|$)','CODE KUNST'],
 ['CODE KUNST - Love is Blind','','^Love is Blind( \\(Feat|$)','CODE KUNST'],
 ['Renegade','IVE','^Renegade$','^IVE$'],
 ['Made My Night','LE SSERAFIM','^Made My Night$','LE SSERAFIM'],
 ['Dynamite','BTS','^Dynamite$','^BTS$']]
;(async()=>{
 const b=await chromium.launch({channel:'chrome',...(process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{})})
 fs.mkdirSync('private',{recursive:true})
 const logs=[]
 try{
 for(const [q,by,title,artist] of cases){
  if(process.env.DUAL&&logs.length===3)break
  const p=await b.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844}})
  const cd=await p.context().newCDPSession(p)
  await cd.send('Network.enable')
  await cd.send('Network.emulateNetworkConditions',{offline:false,latency:100,downloadThroughput:500000,uploadThroughput:200000})
  if(process.env.BUILT)await p.route('https://sfn-lang.github.io/Fanfolio/**',r=>{
   const name=new URL(r.request().url()).pathname.slice(10)||'index.html'
   return r.fulfill({path:'public/'+name})
  })
  let source
  p.on('response',async r=>{if(r.url().includes('fanfolio-catalog.')&&r.request().method()==='POST'){const v=await r.json().catch(()=>({}));source=[v.source,v.cache]}})
  await p.goto(process.env.FANFOLIO_URL||'https://sfn-lang.github.io/Fanfolio/?developer=1',{waitUntil:'domcontentloaded'})
  await p.fill('#q',q);await p.fill('#artistFilter',by)
  const start=Date.now()
  await p.tap('#go')
  await p.waitForFunction(()=>!$('msg').textContent.includes('正在搜索'),null,{timeout:40000})
  const ms=Date.now()-start
  const rank=await p.evaluate(([t,a])=>(pool?.rows||[]).findIndex(v=>new RegExp(t,'i').test(v.t)&&new RegExp(a,'i').test(v.a))+1,[title,artist])
  let artMs=null
  if(rank&&rank<=12){
   try{
    await p.waitForFunction(i=>{const r=pool.rows[i];return (r.coverKey||r.featured)&&r.art&&r.preview?.querySelector('img')?.naturalWidth},rank-1,{timeout:12000})
    artMs=Date.now()-start
   }catch{}
  }
  const row={q,by,ms,rank,artMs,source,msg:await p.innerText('#msg')}
  console.log(JSON.stringify(row));logs.push(row)
  fs.writeFileSync('private/'+process.argv[2]+'.json',JSON.stringify(logs,null,2))
  await p.close()
 }
 }finally{await b.close()}
})()
