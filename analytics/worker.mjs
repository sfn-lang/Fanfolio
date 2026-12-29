import {admin} from './admin.mjs'
const site='https://sfn-lang.github.io'
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(v)
const names='page_view template_view create_start search_submit search_result asset_select cover_load slot_fill slot_replace template_complete export_click export_result share_start share_result referral_visit vote_submit match_result feedback_submit experiment_exposure cover_change_open cover_change_result album_pick_open album_pick_result view_switch cover_rank_result showcase_view preset_apply'.split(' ')
const fields='name event_id anonymous_id session_id creation_id request_id timestamp app_version environment experiment_group device_type language utm_source utm_campaign template method status count ms category surface view_mode'.split(' ')
const options={
 surface:'showcase preset editor',view_mode:'list gallery',
 method:'song album local global text photo cache network demo download copy native fallback link picker group edition slot cover memory batch list gallery',
 status:'ok error abort timeout empty requested copied resolved manual unchanged',
 category:'cover search export layout positive',
 utm_source:'direct share wechat weibo xiaohongshu github douyin bilibili threads',
 utm_campaign:'direct template launch beta portfolio showcase',device_type:'mobile desktop'
}
export function valid(e,now=Date.now(),environment='production'){
 if(!e||!names.includes(e.name)||Object.keys(e).some(k=>!fields.includes(k)))return false
 if(![e.anonymous_id,e.event_id,e.session_id].every(uuid)||![e.request_id,e.creation_id].every(v=>v===null||uuid(v)))return false
 if(e.environment!==environment||!['0.4.1','0.4.2','0.4.3','0.5.0'].includes(e.app_version)||!Number.isSafeInteger(e.timestamp)||e.timestamp<now-86400000||e.timestamp>now+300000)return false
 if(![e.language,e.template,e.experiment_group].every(v=>typeof v==='string')||!/^([a-z]{2})$/.test(e.language)||!/^([0-2])-(9|12)-[01]$/.test(e.template)||! /^(off|[A-E][01])$/.test(e.experiment_group))return false
 for(const [k,list] of Object.entries(options))if((k in e||['utm_source','utm_campaign','device_type'].includes(k))&&!list.split(' ').includes(e[k]))return false
 for(const k of ['count','ms'])if(k in e&&(!Number.isSafeInteger(e[k])||e[k]<0||e[k]>(k==='ms'?86400000:12)))return false
 if(/^(search_|export_|share_|cover_load)/.test(e.name)&&(!e.request_id||!e.method))return false
 if(/^(search_result|export_result|share_result|cover_load)$/.test(e.name)&&(!e.status||e.ms==null||e.count==null))return false
 if(/^(slot_|template_complete|create_start|asset_select)/.test(e.name)&&!e.creation_id)return false
 if(e.name==='view_switch'&&(!['list','gallery'].includes(e.method)||e.method!==e.view_mode))return false
 if(e.name==='cover_rank_result'&&(e.method!=='edition'||!['ok','unchanged','error'].includes(e.status)))return false
 if(e.name==='showcase_view'&&e.surface!=='showcase'||e.name==='preset_apply'&&e.surface!=='preset')return false
 if(/^(cover_change|album_pick)_/.test(e.name)){
  const cover=e.name.startsWith('cover_change')
  const open=e.name.endsWith('_open')
  if(!e.request_id)return false
  if(cover?(open||e.status!=='ok'?e.method!=='picker':!['local','group','edition'].includes(e.method)):!['slot','memory','batch','cover'].includes(e.method))return false
  if(open)return e.count===undefined&&e.status===undefined
  return e.status==='ok'?e.count>=1&&(!cover||e.count===1):['abort','error'].includes(e.status)&&e.count===0
 }
 return e.name!=='feedback_submit'||!!e.category
}
export default {
 async fetch(req,env){
  if(new URL(req.url).pathname.startsWith('/admin'))return admin(req,env)
  const {DB}=env
  const headers={'Access-Control-Allow-Origin':site,'Cache-Control':'no-store'}
  const reply=status=>new Response(null,{status,headers})
  if(req.method!=='POST'||req.headers.get('Origin')!==site)return reply(403)
  if(+req.headers.get('content-length')>24000)return reply(413)
  const route=new URL(req.url).pathname,qa=route.startsWith('/qa/')
  const path=qa?route.slice(3):route,body=await req.text(),now=Date.now()
  if(body.length>24000)return reply(413)
  const sql=(q,...p)=>DB.prepare(qa?q.replace(/\b(events|erased)\b/g,"qa_$1"):q).bind(...p)
  if(path==='/delete'&&uuid(body)){
   await DB.batch([sql('INSERT OR REPLACE INTO erased VALUES(?,?)',body,now),sql('DELETE FROM events WHERE uid=?',body)])
   return reply(204)
  }
  let batch
  try{batch=JSON.parse(body)}catch{return reply(400)}
  if(path!=='/events'||!Array.isArray(batch)||!batch.length||batch.length>15||!batch.every(e=>valid(e,now,qa?'qa':'production')&&e.anonymous_id===batch[0].anonymous_id))return reply(400)
  await DB.batch(batch.map(e=>sql('INSERT OR IGNORE INTO events SELECT ?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM erased WHERE uid=?)',e.event_id,e.anonymous_id,e.timestamp,JSON.stringify(e),e.anonymous_id)))
  return reply(204)
 },
 async scheduled(_,env){
  for(const [table,days] of [['events',90],['erased',2],['qa_events',1],['qa_erased',2]])await env.DB.prepare('DELETE FROM '+table+' WHERE ts<?').bind(Date.now()-days*86400000).run()
 }
}
