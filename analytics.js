'use strict'
const analytics=(()=>{
 const base='__FF_ENDPOINT__'
 const params=new URLSearchParams(location.search)
 const qa=navigator.webdriver&&params.get('acceptance')==='1'&&location.origin==='https://sfn-lang.github.io'&&location.pathname.startsWith('/Fanfolio/')
 const endpoint=base+(qa?'/qa':'')
 const prefix=qa?'ffQA.':'ff4.'
 const get=k=>{try{return localStorage.getItem(prefix+k)}catch{return null}}
 function set(k,v){try{if(v==null)localStorage.removeItem(prefix+k);else localStorage.setItem(prefix+k,v)}catch{}}
 if(params.get('developer')==='1')set('dev','1')
 const environment=qa?'qa':navigator.webdriver?'test':location.origin==='https://sfn-lang.github.io'&&location.pathname.startsWith('/Fanfolio/')&&!get('dev')?'production':'development'
 const upload=qa||environment==='production'
 const enabled=upload&&endpoint.startsWith('https://')
 const uuid=()=>crypto.randomUUID()
 const allowed=(k,list)=>list.includes(params.get(k))?params.get(k):'direct'
 const source=allowed('utm_source',['share','wechat','weibo','xiaohongshu','github','douyin','bilibili','threads'])
 const campaign=allowed('utm_campaign',['template','launch','beta','portfolio','showcase'])
 const sid=uuid(), activeExperiment='' // enable one reviewed experiment at a time
 let initialized=false,uid=get('uid'),creation=null,completed=false,group='off',seen=new Set()
 let timer,attempt=0,busy=false,queue=[]
 const debug=[]
 const consent=()=>enabled&&(qa||!get('dev'))&&uid&&get('uid')===uid&&get('consent')==='yes'
 function persist(){if(consent())set('q.'+sid,queue.length?JSON.stringify(queue):null)}
 async function flush(){
  if(!consent()||busy||!queue.length)return
  busy=true
  queue=queue.filter(e=>e.timestamp>Date.now()-86400000)
  if(!queue.length){persist();busy=false;return}
  const batch=queue.slice(0,15)
  try{
   const res=await fetch(endpoint+'/events',{method:'POST',body:JSON.stringify(batch),referrerPolicy:'no-referrer',credentials:'omit',keepalive:true,signal:AbortSignal.timeout(9000)})
   if(!res.ok&&res.status!==400)throw Error()
   queue=queue.filter(e=>!batch.includes(e));persist();attempt=0
  }catch{attempt++}finally{
   busy=false
   if(queue.length&&attempt<6)timer=setTimeout(flush,1000*2**attempt)
  }
 }
 function track(name,fields={}){
  if(!initialized||upload&&!consent())return
  const surface=typeof showing!=='undefined'&&showing?'showcase':typeof preset!=='undefined'&&preset?'preset':'editor'
  const e={name,surface,view_mode:typeof mode==='string'?mode:'list',event_id:uuid(),anonymous_id:uid||sid,session_id:sid,creation_id:creation,request_id:null,
   timestamp:Date.now(),app_version:'0.5.0',environment,experiment_group:group,
   device_type:innerWidth<=760?'mobile':'desktop',language:navigator.language.slice(0,2).toLowerCase(),
   utm_source:source,utm_campaign:campaign,template:[k,n,$('look').selectedIndex].join('-'),...fields}
  if(!upload){debug.push(e);if(debug.length>500)debug.shift();return}
  if(queue.length<300)queue.push(e);if(attempt>=6)attempt=0
  persist();clearTimeout(timer);timer=setTimeout(flush,600)
 }
 function view(){
  if(activeExperiment&&uid)group=activeExperiment+(parseInt(uid[0],16)<8?'0':'1')
  track('page_view');track('template_view')
  if(typeof showing!=='undefined'&&showing)track('showcase_view')
  if(typeof preset!=='undefined'&&preset)track('preset_apply')
  if(source==='share')track('referral_visit')
 }
 function variant(key){
  if(!group.startsWith(key))return false
  if(!seen.has(key)){track('experiment_exposure');seen.add(key)}
  return group.endsWith('1')
 }
 function start(){if(!creation){creation=uuid();track('create_start')}}
 function reset(){creation=null;completed=false;track('template_view')}
 function fill(replace,request_id,method){
  start();track('asset_select',{request_id,method})
  track(replace?'slot_replace':'slot_fill')
  if(!completed&&picks.slice(0,n).every(Boolean)){completed=true;track('template_complete')}
 }
 function begin(name,method){
  const request_id=uuid(),time=performance.now()
  const context={request_id,creation_id:creation,method}
  if(name!=='cover')track(name==='search'?'search_submit':name==='export'?'export_click':'share_start',context)
  return {request_id,end:(status,count=0,source=method)=>track(name==='cover'?'cover_load':name+'_result',{...context,method:source,status,count,ms:Math.round(performance.now()-time)})}
 }
 function action(name,method){
  const request_id=uuid()
  const context={request_id,method,creation_id:creation}
  track(name+'_open',context)
  let finished=false
  return (status,count=0,source=method)=>{
   if(finished)return
   finished=true
   track(name+'_result',{...context,status,count,method:source})
  }
 }
 function init(){
  initialized=true
  const note=$('privacyNote')
  function update(){
   note.textContent=!enabled?'本次访问不上传分析数据。':consent()?'已允许匿名分析。':get('consent')==='delete'?'已停止采集，删除未确认，请重试。':'未开启匿名分析。'
   $('allow').disabled=!enabled||!!consent()||get('consent')==='delete'
   $('forget').disabled=!uid
   $('feedback').disabled=upload&&!consent()
  }
  $('allow').onclick=()=>{
   uid=uuid();set('uid',uid);set('consent','yes')
   if(consent()){creation=null;completed=false;view()}
   update()
  }
  $('forget').onclick=async()=>{
   set('consent','delete');queue=[];clearTimeout(timer)
   for(const key of Object.keys(localStorage))if(key.startsWith(prefix+'q.'))localStorage.removeItem(key)
   update()
   try{
    const res=await fetch(endpoint+'/delete',{method:'POST',body:uid,credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(10000)})
    if(res.ok){uid=null;set('uid',null);set('consent',null)}
   }catch{}
   update()
  }
  $('feedback').onclick=()=>{
   track('feedback_submit',{category:$('category').value})
   $('feedback').disabled=true;toast(enabled?'已加入匿名发送队列':'本地测试，未上传')
  }
  if(consent()){
   for(const key of Object.keys(localStorage).filter(k=>k.startsWith(prefix+'q.'))){
    try{queue.push(...JSON.parse(localStorage.getItem(key)).filter(e=>e.anonymous_id===uid&&e.timestamp>Date.now()-86400000))}catch{}
    localStorage.removeItem(key)
   }
   queue=queue.slice(-250)
  }
  update();view()
  addEventListener('online',flush);addEventListener('pagehide',flush)
  addEventListener('storage',e=>{if((e.key===prefix+'consent'||e.key===prefix+'dev')&&!consent()){queue=[];update()}})
 }
 return {init,track,begin,action,start,reset,fill,variant,debug}
})()
