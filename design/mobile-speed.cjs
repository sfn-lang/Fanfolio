const {chromium}=require('playwright')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',...(process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{})})
 try{
 for(let i=0;i<3;i++){
  const p=await b.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844}})
  const cd=await p.context().newCDPSession(p)
  await cd.send('Network.enable')
  await cd.send('Network.emulateNetworkConditions',{offline:false,latency:100,downloadThroughput:500000,uploadThroughput:200000})
  await p.goto('https://sfn-lang.github.io/Fanfolio/?developer=1',{waitUntil:'domcontentloaded'})
  const measure=async()=>{
   await p.waitForFunction(()=>document.querySelector('#list button img')?.src.startsWith('https:')&&document.querySelector('#list button img').naturalWidth)
   return Math.round(await p.evaluate(()=>performance.now()))
  }
  const cold=await measure()
  await p.reload({waitUntil:'domcontentloaded'})
  const warm=await measure()
  await p.fill('#q','BTS - SWIM')
  const local=await p.locator('#list button').count()
  const t=Date.now()
  if(!local)await p.click('#go')
  try{
   await p.waitForFunction(()=>Array.from(document.querySelectorAll('#list button')).some(b=>/swim/i.test(b.textContent)&&/BTS/i.test(b.textContent)&&b.querySelector('img').src.startsWith('https:')&&b.querySelector('img').naturalWidth),null,{timeout:25000})
   console.log({cold,warm,local,swim:Date.now()-t})
  }catch{console.log({cold,warm,local,error:await p.innerText('#msg')})}
  await p.close()
 }
 }finally{await b.close()}
})()
