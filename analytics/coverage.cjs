const {chromium}=require('playwright'),fs=require('fs')
const cases=[
 ['Mandarin','告白氣球','周杰倫','告白氣球|告白气球|Love Confession','周杰[倫伦]|Jay Chou'],
 ['Mandarin','泡沫','G.E.M.','泡沫|Bubble','鄧紫棋|邓紫棋|G.E.M.'],
 ['Kpop','Dynamite','BTS','Dynamite','BTS'],
 ['Kpop','LOVE DIVE','IVE','LOVE DIVE','IVE'],
 ['names','Hello','','Hello','Adele'],
 ['names','Stay','Rihanna','Stay','Rihanna']]
;(async()=>{
 const b=await chromium.launch({channel:'chrome',...(process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{})})
 const logs=[]
 try{
 const p=await b.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844}})
 if(process.env.BUILT)await p.route('https://sfn-lang.github.io/Fanfolio/**',r=>{
  const name=new URL(r.request().url()).pathname.slice(10)||'index.html'
  return r.fulfill({path:'public/'+name})
 })
 let catalog
 p.on('response',async r=>{
  if(r.url().includes('fanfolio-catalog.')&&r.request().method()==='POST'){
   const v=await r.json().catch(()=>({}))
   catalog=[r.status(),v.source,v.cache]
  }
 })
 const cd=await p.context().newCDPSession(p)
 await cd.send('Network.enable')
 await cd.send('Network.emulateNetworkConditions',{offline:false,latency:100,downloadThroughput:500000,uploadThroughput:200000})
 await p.goto(process.env.FANFOLIO_URL||'https://sfn-lang.github.io/Fanfolio/?developer=1',{waitUntil:'domcontentloaded'})
 for(const [category,title,artist,t,a] of cases){
  await p.waitForTimeout(1350)
  await p.fill('#q','');await p.fill('#artistFilter',artist);await p.fill('#q',title)
  catalog=null
  const start=Date.now()
  await p.tap('#go')
  await p.waitForFunction(()=>!document.querySelector('#msg').textContent.includes('正在搜索'),null,{timeout:52000}).catch(()=>{})
  const ms=Date.now()-start
  const r=await p.evaluate(()=>({msg:$('msg').textContent,rows:pool?.rows.slice(0,12).map(v=>[v.t,v.a])||[]}))
  const rank=r.rows.findIndex(([name,by])=>new RegExp(t,'i').test(name)&&new RegExp(a,'i').test(by))+1
  const log={category,title,artist,ms,rank,catalog,msg:r.msg,first:r.rows[0]}
  logs.push(log);console.log(JSON.stringify(log))
  fs.writeFileSync('private/'+process.argv[2]+'.json',JSON.stringify(logs,null,2))
 }
 }finally{await b.close()}
})()
