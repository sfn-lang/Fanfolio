const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
 for(const name of ['A-list','B-gallery']){
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(require('node:url').pathToFileURL(require('node:path').resolve('private/'+name+'.html')).href)
 assert.equal(await p.locator('#strip button').count(),9)
 await p.screenshot({path:'private/'+name+'.png'})
 await p.locator('#list button').first().tap()
 await p.locator('#strip button').nth(3).tap()
 await p.locator('#list button').nth(1).tap()
 assert(await p.evaluate(async()=>picks[0]&&picks[3]&&(await png()).size>0))
 await p.tap('#quick button:first-child')
 assert(await p.evaluate(()=>document.querySelector('#paper').getBoundingClientRect().top<innerHeight))
 for(const width of [320,375,430,900,1200]){
  await p.setViewportSize({width,height:800})
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),String(width))
 }
 assert.deepEqual(errors,[])
 await p.close();console.log(name,'PASS')
 }
 }finally{await browser.close()}
})()
