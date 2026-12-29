const site='https://sfn-lang.github.io'
const headers={'Access-Control-Allow-Origin':site,'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'content-type','Access-Control-Max-Age':'86400','Cache-Control':'no-store'}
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
const core=s=>norm((s||'').replace(/\s*(?:[（(\[]\s*)?\b(?:feat(?:uring)?|ft)\.?\s+.+$/i,''))
function matches(r,q){
 const a=r['artist-credit']?.[0]?.name
 return (!q.title||core(r.title)===core(q.title))&&(!q.artist||artistKey(a)===artistKey(q.artist))||
  (q.flex&&core(r.title)===core(q.artist)&&artistKey(a)===artistKey(q.title))
}
async function musicbrainz({song,title,artist,flex:qFlex}){
 const field=song?'recording':'releasegroup'
 const query=[title&&field+':"'+title+'"',artist&&'artist:"'+artist+'"'].filter(Boolean).join(' AND ')
 const expr=qFlex?'('+query+') OR ('+field+':"'+artist+'" AND artist:"'+title+'")':query
 const url='https://musicbrainz.org/ws/2/'+(song?'recording':'release-group')+'?'+new URLSearchParams({query:expr,fmt:'json',limit:'30'})
 const data=await json(url,'mb')
 return data[song?'recordings':'release-groups'].map(d=>({
  id:d.id,title:d.title,score:d.score,disambiguation:d.disambiguation,
  'primary-type':d['primary-type'],'first-release-date':d['first-release-date'],
  'artist-credit':(d['artist-credit']||[]).map(v=>({name:v.name||v.artist?.name,artist:{id:v.artist?.id}})),
  releases:(d.releases||[]).slice(0,6).map(r=>({id:r.id,title:r.title,date:r.date,status:r.status,country:r.country,'release-group':{id:r['release-group']?.id}}))
 }))
}
async function deezer(q){
 const {title,artist,song}=q
 const term=[artistAliases.get(artist)||artist,title].filter(Boolean).join(' ')
 const params=new URLSearchParams({q:term,limit:'30'})
 const data=await json('https://api.deezer.com/search'+(song?'':'/album')+'?'+params,'deezer')
 if(!Array.isArray(data.data))throw Error('unavailable')
 const rows=data.data.map((r,i)=>({
  albumId:song?r.album?.id:r.id,trackId:song?r.id:undefined,popularity:r.rank||0,title:r.title,'artist-credit':[{name:r.artist?.name}],score:100-i,source:'deezer',
  releases:[{title:r.album?.title}],link:Number.isSafeInteger(r.id)?'https://www.deezer.com/'+(song?'track':'album')+'/'+r.id:undefined
 })).filter(r=>r.title&&r['artist-credit'][0].name)
 // Only enrich top ambiguous candidates. Don't mistake popularity for a release year.
 if(song&&q.title&&!q.artist&&!q.rescue){
  const best=rows.filter(r=>matches(r,q)&&Number.isSafeInteger(r.trackId)).sort((a,b)=>b.popularity-a.popularity).slice(0,2)
  await Promise.all(best.map(async r=>{
   try{
    const d=await json('https://api.deezer.com/track/'+r.trackId,'deezer')
    if(d.id===r.trackId)r['first-release-date']=d.release_date
   }catch{}
  }))
 }
 return rows
}
async function resolve(q){
 let mb=[],alt=[],ok=false,failures={}
 const backup=async()=>{
  try{alt=await deezer(q);ok=true}catch(e){failures.deezer=/^\d+$/.test(e.message)?e.message:e.name}
 }
 const pending=q.title?backup():null
 try{mb=await musicbrainz(q);ok=true}catch(e){failures.mb=/^\d+$/.test(e.message)?e.message:e.name}
 if(pending)await pending
 else if(!mb.some(r=>matches(r,q)))await backup()
 // An artist's other tracks are not a successful two-field lookup.
 const exact=r=>matches(r,q)
 if(q.song&&q.artist&&q.title&&![...mb,...alt].some(exact)){
  for(const title of q.flex?[q.title,q.artist]:[q.title]){
   try{
    const hits=(await deezer({song:true,title,artist:'',rescue:true})).filter(exact)
    if(hits.length){alt.unshift(...hits);ok=true;break}
   }catch{failures.rescue='unavailable';break}
  }
 }
 if(!q.flex&&alt.length&&q.artist&&alt.some(r=>artistKey(r['artist-credit'][0].name)===artistKey(q.artist))){
  alt=alt.filter(r=>artistKey(r['artist-credit'][0].name)===artistKey(q.artist)||norm(r['artist-credit'][0].name).includes(artistKey(q.artist)))
 }
 if(!ok||(!mb.length&&!alt.length&&Object.keys(failures).length))throw Object.assign(Error('unavailable'),{failures})
 const seen=new Set(),rows=[]
 for(const r of [...alt,...mb]){
  const key=norm(r.title)+'|'+norm(r['artist-credit'][0]?.name)
  if(seen.has(key)&&!r.source){
   const i=rows.findIndex(v=>v.source&&norm(v.title)+'|'+norm(v['artist-credit'][0]?.name)===key)
   if(i>=0){rows[i]={...rows[i],...r,source:'musicbrainz',score:Math.max(+r.score||0,rows[i].score)};continue}
  }
  if(!seen.has(key)||!r.source)rows.push(r)
  seen.add(key)
 }
 return {rows,failures,source:alt.length?(mb.length?'both':'deezer'):'musicbrainz'}
}
export default {async fetch(req,env,ctx){
 const url=new URL(req.url)
 if(req.headers.get('Origin')!==site)return new Response(null,{status:403})
 const art=url.pathname.match(/^\/cover\/([1-9]\d{0,12})$/)
 if(art&&req.method==='GET')return cover(art[1],url.origin,ctx)
 if(url.pathname!='/search')return new Response(null,{status:403})
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers})
 if(req.method!=='POST'||+(req.headers.get('Content-Length')||0)>2048)return answer({},400)
 let q
 try{
  const raw=await req.text()
  if(raw.length>1200)throw Error()
  const v=JSON.parse(raw)
  q={song:v.song===true,title:clean(v.title),artist:clean(v.artist),flex:!!(v.flex&&v.title&&v.artist)}
  if(typeof v.song!=='boolean'||(!q.title&&!q.artist))throw Error()
 }catch{return answer({},400)}
 const bytes=new TextEncoder().encode(JSON.stringify(q).toLowerCase())
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')
 const key=url.origin+'/metadata/v7/'+digest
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
  const partial=q.song&&q.artist&&q.title&&!data.rows.some(r=>matches(r,q))
  if(partial&&previous?.rows.some(r=>matches(r,q)))return answer({...previous,cache:'stale'})
  if(data.rows.length&&!partial)ctx.waitUntil(cache.put(key,Response.json(body,{headers:{'Cache-Control':'public, max-age=604800'}})).catch(()=>{}))
  return answer({...body,cache:'miss'})
 }catch(error){return previous?answer({...previous,cache:'stale'}):answer({failures:error.failures},503)}
}}

// A fixed album endpoint only. No caller-supplied URL, credentials or audio.
async function cover(id,origin,ctx){
 const key=origin+'/cover/'+id
 const old=await caches.default.match(key).catch(()=>null)
 if(old)return old
 const fail=status=>new Response(null,{status,headers})
 try{
  const signal=AbortSignal.timeout(9500)
  const meta=await fetch('https://api.deezer.com/album/'+id,{signal})
  if(!meta.ok)return fail(503)
  const album=await meta.json()
  if(String(album.id)!==id||!album.cover_big)return fail(404)
  const next=new URL(album.cover_big)
  if(next.protocol!=='https:'||!/^([a-z0-9-]+\.)*dzcdn\.net$/.test(next.hostname)||!next.pathname.startsWith('/images/cover/'))return fail(502)
  const res=await fetch(next.href,{redirect:'manual',signal})
  if(!res.ok)return fail(res.status===404?404:502)
  const type=res.headers.get('content-type')?.split(';')[0]
  if(!['image/jpeg','image/png','image/webp'].includes(type)||Number(res.headers.get('content-length'))>1500000)return fail(502)
  const buf=await res.arrayBuffer()
  if(!buf.byteLength||buf.byteLength>1500000)return fail(502)
  const out=new Response(buf,{headers:{...headers,'Content-Type':type,'Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff'}})
  ctx.waitUntil(caches.default.put(key,out.clone()).catch(()=>{}))
  return out
 }catch{return fail(502)}
}
