const {chromium}=require('playwright')
;(async()=>{
const b=await chromium.launch({channel:'chrome'})
try{
for(const mode of ['showcase','preset','blank','showcase','preset']){
 const chart=process.env.FANFOLIO_CHART==='pf25'?'pf25':'pf26'
 const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
 p.setDefaultTimeout(25000)
 const cd=await p.context().newCDPSession(p)
 await cd.send('Network.enable')
 await cd.send('Network.setCacheDisabled',{cacheDisabled:true})
 await cd.send('Network.emulateNetworkConditions',{offline:false,latency:100,downloadThroughput:500000,uploadThroughput:200000})
 await p.goto('https://sfn-lang.github.io/Fanfolio/?'+mode+'='+chart+'&developer=1',{waitUntil:'domcontentloaded'})
 console.log(mode,'interactive',await p.evaluate(()=>Math.round(performance.now())))
 if(mode!=='blank')await p.waitForFunction(()=>picks.filter(v=>v?.art).length===9)
 else {await p.locator('#list button').first().tap()}
 console.log('ready',await p.evaluate(async()=>{let now=Math.round(performance.now()),entries=performance.getEntriesByType('resource').filter(e=>/\/pf2[56]\//.test(e.name));let blob=await png();return [now,entries.length,Math.round(Math.max(0,...entries.map(e=>e.duration))),Math.round(performance.now()-now),blob.size]}))
 await p.close()
}
}finally{await b.close()}
})()
