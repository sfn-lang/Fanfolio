const site='https://sfn-lang.github.io'
const headers={'Access-Control-Allow-Origin':site,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'content-type','Access-Control-Max-Age':'86400','Cache-Control':'no-store'}
const answer=(body,status=200)=>Response.json(body,{status,headers})
const norm=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
const clean=s=>typeof s==='string'?s.normalize('NFKC').replace(/[+!^~*?:{}()\[\]"\\/&|\x00-\x1f]/g,' ').trim().replace(/\s+/g,' ').slice(0,120):''
const inFlight=new Map()
const artistAliases=new Map([
 ['周杰倫','Jay Chou'],['周杰伦','Jay Chou'],['鄧紫棋','G.E.M.'],['邓紫棋','G.E.M.'],
 ['林俊傑','JJ Lin'],['林俊杰','JJ Lin'],['孫燕姿','Stefanie Sun'],['孙燕姿','Stefanie Sun'],
 ['盧廣仲','Crowd Lu'],['卢广仲','Crowd Lu'],['周深','Zhou Shen']
])
const artistKey=name=>norm(artistAliases.get(name)||name)
const next={mb:0,deezer:0}
async function json(url,provider){
 const delay=Math.max(0,next[provider]-Date.now())
 if(delay>3200)throw Error('busy')
 next[provider]=Date.now()+delay+(provider==='mb'?1150:600)
 if(delay)await new Promise(resolve=>setTimeout(resolve,delay))
 const r=await fetch(url,{headers:{Accept:'application/json','User-Agent':'Fanfolio/0.5 (https://github.com/sfn-lang/Fanfolio)'},signal:AbortSignal.timeout(3800)})
 if(!r.ok){
  const seconds=Number(r.headers.get('Retry-After'))
  if(seconds>0)next[provider]=Math.max(next[provider],Date.now()+seconds*1000)
  throw Error(String(r.status))
 }
 return r.json()
}
async function musicbrainz({song,title,artist}){
 const field=song?'recording':'releasegroup'
 const query=[title&&field+':"'+title+'"',artist&&'artist:"'+artist+'"'].filter(Boolean).join(' AND ')
 const url='https://musicbrainz.org/ws/2/'+(song?'recording':'release-group')+'?'+new URLSearchParams({query,fmt:'json',limit:'30'})
 const data=await json(url,'mb')
 return data[song?'recordings':'release-groups'].map(d=>({
  id:d.id,title:d.title,score:d.score,disambiguation:d.disambiguation,
  'primary-type':d['primary-type'],'first-release-date':d['first-release-date'],
  'artist-credit':(d['artist-credit']||[]).map(v=>({name:v.name||v.artist?.name,artist:{id:v.artist?.id}})),
  releases:(d.releases||[]).slice(0,6).map(r=>({id:r.id,title:r.title,date:r.date,status:r.status,country:r.country,'release-group':{id:r['release-group']?.id}}))
 }))
}
async function deezer({title,artist,song}){
 const term=[artistAliases.get(artist)||artist,title].filter(Boolean).join(' ')
 const params=new URLSearchParams({q:term,limit:'30'})
 const data=await json('https://api.deezer.com/search'+(song?'':'/album')+'?'+params,'deezer')
 if(!Array.isArray(data.data))throw Error('unavailable')
 return data.data.map((r,i)=>({
  title:r.title,'artist-credit':[{name:r.artist?.name}],score:100-i,source:'deezer',
  releases:[{title:r.album?.title}],link:Number.isSafeInteger(r.id)?'https://www.deezer.com/'+(song?'track':'album')+'/'+r.id:undefined
 })).filter(r=>r.title&&r['artist-credit'][0].name)
}
async function resolve(q){
 let mb=[],alt=[],ok=false,failures={}
 try{mb=await musicbrainz(q);ok=true}catch(e){failures.mb=/^\d+$/.test(e.message)?e.message:e.name}
 const exact=r=>!q.title||norm(r.title)===norm(q.title)
 if(!mb.some(exact)||(!q.artist&&q.title)){
  try{alt=await deezer(q);ok=true}catch(e){failures.deezer=/^\d+$/.test(e.message)?e.message:e.name}
 }
 if(alt.length&&q.artist&&alt.some(r=>artistKey(r['artist-credit'][0].name)===artistKey(q.artist))){
  alt=alt.filter(r=>artistKey(r['artist-credit'][0].name)===artistKey(q.artist)||norm(r['artist-credit'][0].name).includes(artistKey(q.artist)))
 }
 if(!ok||(!mb.length&&!alt.length&&Object.keys(failures).length))throw Object.assign(Error('unavailable'),{failures})
 const seen=new Set(),rows=[]
 for(const r of [...alt,...mb]){
  const key=norm(r.title)+'|'+norm(r['artist-credit'][0]?.name)
  if(seen.has(key)&&!r.source){
   const i=rows.findIndex(v=>v.source&&norm(v.title)+'|'+norm(v['artist-credit'][0]?.name)===key)
   if(i>=0){rows[i]={...r,score:Math.max(+r.score||0,rows[i].score)};continue}
  }
  if(!seen.has(key)||!r.source)rows.push(r)
  seen.add(key)
 }
 return {rows,failures,source:alt.length?(mb.length?'both':'deezer'):'musicbrainz'}
}
export default {async fetch(req,env,ctx){
 const url=new URL(req.url)
 if(url.pathname!='/search'||req.headers.get('Origin')!==site)return new Response(null,{status:403})
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers})
 if(req.method!=='POST'||+(req.headers.get('Content-Length')||0)>2048)return answer({},400)
 let q
 try{
  const raw=await req.text()
  if(raw.length>1200)throw Error()
  const v=JSON.parse(raw)
  q={song:v.song===true,title:clean(v.title),artist:clean(v.artist)}
  if(typeof v.song!=='boolean'||(!q.title&&!q.artist))throw Error()
 }catch{return answer({},400)}
 const bytes=new TextEncoder().encode(JSON.stringify(q).toLowerCase())
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')
 const key=url.origin+'/metadata/v4/'+digest
 const cache=caches.default
 const cached=await cache.match(key).catch(()=>null)
 const previous=cached&&await cached.json()
 if(previous&&Date.now()-previous.at<86400000)return answer({...previous,cache:'hit'})
 try{
  let job=inFlight.get(key)
  if(!job){
   job=resolve(q).finally(()=>inFlight.delete(key))
   inFlight.set(key,job)
  }
  const data=await job
  if(!data.rows.length&&previous)return answer({...previous,cache:'stale'})
  const body={...data,at:Date.now()}
  if(data.rows.length)ctx.waitUntil(cache.put(key,Response.json(body,{headers:{'Cache-Control':'public, max-age=604800'}})).catch(()=>{}))
  return answer({...body,cache:'miss'})
 }catch(error){return previous?answer({...previous,cache:'stale'}):answer({failures:error.failures},503)}
}}
