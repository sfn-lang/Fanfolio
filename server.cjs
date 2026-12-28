const http=require('node:http'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path')
const {DatabaseSync}=require('node:sqlite')
const db=new DatabaseSync(process.env.FF_TEST==='1'?':memory:':path.join(__dirname,'votes-v2.sqlite'))
db.exec('CREATE TABLE IF NOT EXISTS ballots (id TEXT, k INTEGER, a TEXT, PRIMARY KEY(id,k))')
if(process.env.FF_TEST==='1')module.exports=db;
http.createServer((req,res)=>{
 function send(s,body){res.writeHead(s,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(body))}
 if(/^\/pf25\/(?:[1-79]\.jpg|8\.png)$/.test(req.url)){
  res.setHeader('Content-Type',req.url.endsWith('png')?'image/png':'image/jpeg')
  return res.end(fs.readFileSync(path.join(__dirname,req.url)))
 }
 if(req.url==='/analytics.js'){res.setHeader('Content-Type','text/javascript');return res.end(fs.readFileSync(path.join(__dirname,'analytics.js')))}
 if(req.url==='/'&&req.method==='GET'){res.setHeader('Content-Type','text/html;charset=utf-8');return res.end(fs.readFileSync(path.join(__dirname,'index.html')))}
 if(req.url!=='/vote'||req.method!=='POST'||req.headers['content-type']!=='application/json'||req.headers['sec-fetch-site']==='cross-site')return send(404,{})
 let buf='';req.setEncoding('utf8');req.on('data',d=>{if(buf.length<10000)buf+=d})
 req.on('end',()=>{try{
 if(buf.length>=10000)throw Error()
 const id=req.headers.cookie?.match(/(?:^|; )ff=([a-f0-9]{64})(?:;|$)/)?.[1]||crypto.randomBytes(32).toString('hex')
 res.setHeader('Set-Cookie','ff='+id+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000')
 const {a,k,remove,version}=JSON.parse(buf)
 if(remove){db.prepare('DELETE FROM ballots WHERE id=?').run(id);return send(200,{})}
 if(version!==2||!Array.isArray(a)||![0,1].includes(k)||![9,12].includes(a.length)||!a.some(Boolean)||!a.every(o=>o===null||Array.isArray(o)&&o.length===2&&o.every(v=>typeof v==='string'&&v.length>0&&v.length<=300)))throw Error()
 db.prepare('INSERT OR REPLACE INTO ballots VALUES(?,?,?)').run(id,k,JSON.stringify(a))
 const rows=db.prepare('SELECT * FROM ballots WHERE k=?').all(k),key=o=>JSON.stringify(o).normalize('NFKC').toLowerCase()
 const tally=Array.from({length:12},()=>new Map());let match=null
 for(let row of rows){let idx=[],shared=0
 JSON.parse(row.a).forEach((o,i)=>{if(!o)return;let m=tally[i],v=m.get(key(o))||{name:o.join(' / '),count:0};v.count++;m.set(key(o),v)
 if(a[i]){shared++;if(key(a[i])===key(o))idx.push(i)}})
 let same=idx.length,score=same/(shared+2)
 if(row.id!==id&&shared>=3&&same&&score>(match?.score||0))match={idx,same,shared,score}}
 const top=tally.map((m,i)=>{let vals=[...m.values()].sort((a,b)=>b.count-a.count);return vals.length?{ranks:vals.slice(0,3),mine:m.get(key(a[i]))?.count||0,all:vals.reduce((s,v)=>s+v.count,0)}:null})
 send(200,{total:rows.length,top,match})
 }catch{send(400,{})}})
}).listen(4367,'127.0.0.1',()=>console.log('http://127.0.0.1:4367'))
