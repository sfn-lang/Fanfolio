import fs from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
const [input='private/export.sql',date,group]=process.argv.slice(2).filter(v=>v!=='--qa')
const qa=process.argv.includes('--qa')
const db=new DatabaseSync(':memory:')
db.exec(fs.readFileSync(input,'utf8'))
const rows=db.prepare(qa?'SELECT payload FROM qa_events ORDER BY ts,rowid':'SELECT payload FROM events ORDER BY ts,rowid').all().map(r=>JSON.parse(r.payload))
const day=t=>new Date(t+28800000).toISOString().slice(0,10)
const D=86400000,end=Date.parse((date||day(Date.now()-D))+'T00:00:00+08:00')+D
assert(Number.isFinite(end))
const ids=new Set(),bad=[],first=new Map(),exposed=new Map()
const all=rows.filter(e=>{
 if(e.surface&&e.surface!=='editor')return false
 if(e.environment!==(qa?'qa':'production')||ids.has(e.event_id)||!Number.isFinite(e.timestamp)){bad.push(e.event_id);return false}
 ids.add(e.event_id)
 if(e.name==='experiment_exposure'&&e.experiment_group===group&&!exposed.has(e.anonymous_id))exposed.set(e.anonymous_id,e.timestamp)
 if(e.name==='page_view'&&!first.has(e.anonymous_id))first.set(e.anonymous_id,e)
 return e.timestamp<end&&(!group||e.timestamp>=exposed.get(e.anonymous_id))
})
const out={日期:day(end-1),组:group||'全部',拒绝行:bad.length}
const daily=all.filter(e=>e.timestamp>=end-D)
const select=(name,a=daily)=>a.filter(e=>e.name===name)
const users=a=>new Set(a.map(e=>e.anonymous_id))
const count=a=>users(a).size
const rates=(key,a,b)=>{out[key]=b?(100*a/b).toFixed(2)+'% ('+a+'/'+b+')':'— (0/0)'}
const dist=(key,a)=>{const v=a.slice().sort((a,b)=>a-b);for(const q of [50,95])out[key+'_P'+q+'_ms']=v[Math.ceil(q*v.length/100)-1]??'—'}
const split=(key,a,f)=>{for(const v of new Set(a.map(f)))out[key+'_'+v]=a.filter(e=>f(e)===v).length}
const pv=select('page_view'),fresh=pv.filter(e=>first.get(e.anonymous_id)===e)
Object.assign(out,{PV:pv.length,UV:count(pv),观察新增:count(fresh),DAU:count(daily),WAU:count(all.filter(e=>e.timestamp>=end-7*D))})
split('新增渠道',fresh,e=>e.utm_source+'-'+e.utm_campaign)
const starts=select('create_start'),byCreation=new Map()
for(const e of all)if(e.creation_id){
 if(!byCreation.has(e.creation_id))byCreation.set(e.creation_id,[])
 byCreation.get(e.creation_id).push(e)
}
const makers=count(starts)
out.制作人数=makers
split('模板制作次数',starts,e=>e.template)
const cohort=(label,match)=>{
 const durations=[],passed=starts.filter(s=>{
  const event=byCreation.get(s.creation_id).find(e=>e.timestamp>=s.timestamp&&match(e))
  if(event)durations.push(event.timestamp-s.timestamp)
  return !!event
 })
 out[label+'人数']=count(passed)
 rates(label+'率',count(passed),makers)
 if(label!=='导出')dist(label,durations)
}
cohort('首格',e=>e.name==='slot_fill')
cohort('完成',e=>e.name==='template_complete')
cohort('导出',e=>e.name==='export_result'&&e.method!=='demo'&&['requested','copied'].includes(e.status))
const result=select('search_result').filter(e=>e.status!=='abort'),success=result.filter(e=>e.status==='ok')
rates('零结果',success.filter(e=>!e.count).length,success.length)
const chosen=new Set(select('asset_select').map(e=>e.request_id))
rates('搜索后选择',success.filter(e=>chosen.has(e.request_id)).length,success.length)
const searches=select('search_submit'),sessions=new Set(searches.map(e=>e.session_id))
rates('重复搜索',searches.length-sessions.size,searches.length)
rates('API成功',success.length,result.length)
rates('超时',result.filter(e=>e.status==='timeout').length,result.length)
dist('搜索',result.map(e=>e.ms))
const art=select('cover_load')
rates('封面成功',art.filter(e=>e.status==='ok').length,art.length)
rates('封面缓存',art.filter(e=>e.method==='cache'&&e.status==='ok').length,art.length)
const made=users(starts)
rates('分享发起',count(select('share_start').filter(e=>made.has(e.anonymous_id)&&e.method!=='demo')),makers)
out.同款访问=select('referral_visit').length
out.同款新增=count(fresh.filter(e=>e.utm_source==='share'))
for(const d of [1,7]){
 const base=[...new Set(all.filter(e=>e.name==='page_view'&&first.get(e.anonymous_id)===e&&day(e.timestamp)===day(end-1-d*D)).map(e=>e.anonymous_id))]
 const active=users(pv)
 rates('D'+d+'留存',base.filter(u=>active.has(u)).length,base.length)
}
const week=select('create_start',all.filter(e=>e.timestamp>=end-7*D)),times=new Map()
for(const e of week)times.set(e.anonymous_id,(times.get(e.anonymous_id)||0)+1)
rates('七日二次制作',[...times.values()].filter(n=>n>1).length,times.size)
const feedback=select('feedback_submit')
out.反馈人数=count(feedback)
split('反馈',feedback,e=>e.category)
const returned=new Set(select('search_result').map(r=>r.request_id))
out.无结果回报的搜索=searches.filter(e=>!returned.has(e.request_id)).length
const dir=qa?'private/qa/':'private/'
fs.mkdirSync(dir,{recursive:true})
fs.writeFileSync(dir+'events.ndjson',all.map(e=>JSON.stringify(e)).join('\n'))
fs.writeFileSync(dir+'metrics.csv','\ufeff指标,值\n'+Object.entries(out).map(a=>a.join(',')).join('\n'))
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;')
fs.writeFileSync(dir+'dashboard.html','<!doctype html><meta charset=utf-8><title>Fanfolio 日报</title><style>body{background:#eff1f6;color:#14151a;font:16px system-ui;max-width:850px;margin:4vw auto}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px}div{background:white;padding:18px;border-radius:12px}b{display:block;color:#2847fc;font-size:21px}</style><h1>Fanfolio · '+(qa?'验收数据 · ':'')+out.日期+'</h1><p>北京时间 · 自愿参与样本 · 导出仅代表请求下载或复制成功 · — 表示无样本</p><main>'+Object.entries(out).map(([k,v])=>'<div>'+esc(k)+'<b>'+esc(v)+'</b></div>').join('')+'</main>')
console.table(out)
