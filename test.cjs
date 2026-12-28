const http=require('node:http'),{Readable}=require('node:stream')
http.createServer=fn=>({listen(){global.handle=fn}})
process.env.FF_TEST='1';const db=require('./server.cjs')
function vote(cookie,body){return new Promise(resolve=>{let req=Readable.from([body]);Object.assign(req,{method:'POST',url:'/vote',headers:{cookie,'content-type':'application/json'}})
let token;global.handle(req,{setHeader(k,v){token=v.split(';')[0]},writeHead(){},end(data){resolve({token,data})}})})}
const {chromium}=require('playwright'), assert=require('node:assert/strict'), fs=require('fs')
;(async()=>{
let b=await chromium.launch({channel:'chrome'});try{
let cookies=[];for(let i=0;i<2;i++){
let p=await b.newPage({viewport:i?{width:375,height:800}:{width:1200,height:900}});p.on('pageerror',console.error);p.setDefaultTimeout(30000)
await p.route('http://127.0.0.1:4367/**',async r=>{
if(r.request().url().endsWith('/analytics.js'))return r.fulfill({path:'analytics.js',contentType:'text/javascript'})
if(r.request().method()==='GET')return r.fulfill({contentType:'text/html',path:'index.html'})
let {token,data}=await vote(cookies[i],r.request().postData());cookies[i]=token;return r.fulfill({contentType:'application/json',body:data})
});await p.route('https://coverartarchive.org/**',r=>r.abort());await p.goto('http://127.0.0.1:4367');await p.screenshot({path:'preview'+i+'.png'})
assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
assert.equal(await p.isVisible('#label'),false)
await p.selectOption('#kind',{index:0})
await p.fill('#by','小夏')
assert(!await p.evaluate(()=>template().includes('小夏')))
assert.equal(await p.innerText('#heading'),'我的'+await p.evaluate(()=>reviewYear())+'年度听歌大赏')
await p.screenshot({path:'preview'+i+'.png'})
assert.equal(await p.evaluate(()=>labels[4]),'年度最爱');assert.equal(await p.evaluate(()=>labels[7]),'年度遗珠');await p.click('#slots button');await p.fill('#q','엔하이픈');for(let j=0;j<3;j++)await p.locator('#list button').nth(j).click()
assert.match(await p.innerText('#taste'),/3 格/);await p.click('#club summary');await p.click('#vote');await p.waitForSelector('#report p');assert.equal(await p.locator('.rank').count(),3)
if(i)assert.match(await p.innerText('#report'),/3 \/ 3/)
if(!i){
await p.selectOption('#size','12');let w=p.waitForEvent('download');await p.click('#save');let file=fs.readFileSync(await (await w).path());assert.equal(file.readUInt32BE(20),3840)
await p.setInputFiles('#file','preview0.png')
await p.fill('#q','Test')
let calls=0
await p.route('https://musicbrainz.org/**',r=>++calls===1?r.fulfill({status:503}):r.fulfill({json:{'release-groups':[{title:'Test',id:'48140466-cff6-3222-bd55-63c27e43190d','artist-credit':[{name:'Artist'}]}]}}))
await p.route('https://coverartarchive.org/**',r=>r.request().url().endsWith('500')?r.abort():r.fulfill({path:'preview0.png',contentType:'image/png',headers:{'access-control-allow-origin':'*'}}))
await p.click('#go');await p.locator('#list small').filter({hasText:/· 封面$/}).first().waitFor();assert.equal(calls,2);await p.click('#list button');assert(await p.evaluate(async()=>picks.some(r=>r?.t==="Test"&&r.art)&&!!(await png())))
}
}
for(let token of cookies)await vote(token,'{"remove":true}')
const DB=require('node:sqlite').DatabaseSync;assert.equal(db.prepare('select count(*) as n from ballots').get().n,0)
let offline=await b.newPage({viewport:{width:320,height:640}});await offline.goto(require('url').pathToFileURL(require('path').resolve('index.html')).href);for(const width of [320,360,390,430,768]){
 await offline.setViewportSize({width,height:740})
 assert(await offline.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),String(width))
}
await offline.click('#demo');await offline.click('#list button');assert.match(await offline.innerText('#hint'),/1 \/ 9/);console.log('offline and withdrawal passed')
}finally{await b.close()}
})()
