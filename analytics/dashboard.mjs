import {channels,devices} from './funnel.mjs'
const css=`
*{box-sizing:border-box}body{margin:0;color:#151827;background:#f4f5f9;font:15px/1.55 system-ui,"Microsoft YaHei",sans-serif}
main{max-width:1080px;margin:auto;padding:24px}header,.row,form{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
strong{font:bold italic 29px Arial;letter-spacing:-1.5px}strong:before{content:"";display:inline-block;background:radial-gradient(circle,#fff 9%,#2847fc 10% 33%,#12131c 34%);width:24px;height:24px;border-radius:50%;vertical-align:-1px;margin-right:7px}
h1{font-size:28px;margin:28px 0 12px}h2{font-size:18px;margin:0 0 14px}p,label,small,th{color:#5a637b;font-weight:400}p{margin:8px 0;font-size:14px}
button,input,select{font:inherit;min-width:0;min-height:44px;border-radius:8px;border:1px solid #d5d9e6;background:white;color:inherit;padding:8px 12px}
button{cursor:pointer}button.primary{background:#2847fc;color:white;border-color:transparent;font-weight:600}
form{align-items:end;justify-content:flex-start}label{flex:1;display:grid;gap:5px;font-size:14px}input,select{font-size:16px;color:#151827;width:100%}
section{background:white;border-radius:14px;padding:24px;margin-top:18px}b,td{font-variant-numeric:tabular-nums}
.stage{display:grid;grid-template-columns:90px 1fr 55px 75px;align-items:center;gap:12px;padding:10px 0;text-align:right}
.stage span{text-align:left}.track{height:22px;background:#f2f4fa;border-radius:3px;overflow:hidden}.track i{display:block;height:100%;background:#2847fc}
table{border-collapse:collapse;width:100%;white-space:nowrap;text-align:right;font-size:14px}th,td{padding:12px 10px;border-bottom:1px solid #e8eaf1}th:first-child,td:first-child{text-align:left;padding-left:0;position:sticky;left:0;background:white}
nav{display:flex;gap:4px}nav button{background:none;border:0;color:#5a637b}button[aria-pressed=true]{color:#2847fc;background:#eef1ff;font-weight:bold}
#login{max-width:440px;margin:10vh auto}#login form{display:grid;grid-template-columns:1fr}.danger{color:#b22b26}
@media(max-width:680px){main{padding:15px}section{padding:16px}form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}form button{grid-column:1/-1}.stage{grid-template-columns:76px 1fr 32px 55px;font-size:13px;gap:6px}.track{height:18px}h1{font-size:24px}h2{margin:0}input,select{padding:7px}th,td{padding:11px 8px}}
`
const page=(title,body,nonce)=>'<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+' · Fanfolio</title><style nonce="'+nonce+'">'+css+'</style><main>'+body+'</main></html>'
export function login(nonce,failed=false){
 return page('私人看板','<div id="login"><strong>Fanfolio</strong><section><h2>登录私人看板</h2><p>仅供项目所有者查看。制作海报无需登录。</p>'+(failed?'<p class="danger">密码不正确，请重试。</p>':'')+'<form method="post" action="/admin/login"><input type="hidden" name="username" value="owner" autocomplete="username"><label>看板密码<input type="password" required name="password" autocomplete="current-password"></label><button class="primary">登录</button></form></section></div>',nonce)
}
const labels={direct:'直接或其他',share:'同款链接',wechat:'微信',weibo:'微博',xiaohongshu:'小红书',github:'GitHub',douyin:'抖音',bilibili:'哔哩哔哩',threads:'Threads',mobile:'手机宽度',desktop:'桌面宽度'}
const opts=list=>list.map(k=>'<option value="'+k+'">'+labels[k]+'</option>').join('')
export function dashboard(nonce){
 return page('制作漏斗',`<header><strong>Fanfolio</strong><form method="post" action="/admin/logout"><button>退出登录</button></form></header>
 <h1>制作漏斗</h1>
 <form id="filter"><label>开始日期<input required type="date" name="from"></label><label>结束日期<input required type="date" name="to"></label>
 <label>渠道<select name="channel"><option value="">全部渠道</option>${opts(channels)}</select></label>
 <label>设备<select name="device"><option value="">全部设备</option>${opts(devices)}</select></label><button class="primary">更新数据</button></form>
 <p id="status" role="status">正在读取数据…</p>
 <div id="content" hidden><section><div class="row"><h2>从制作到导出</h2><small id="visits"></small></div>
 <div id="stages"></div><p id="extra"></p><p>同一作品依次到达各步，按浏览器去重。比例以开始制作为分母。导出指请求下载或复制成功。</p></section>
 <section><div class="row"><h2>分组对比</h2><nav><button data-dim="channel">渠道</button><button data-dim="device">设备</button><button data-dim="day">日期</button></nav></div>
 <div id="scroll"><table><thead><tr><th id="group"></th><th>访客</th><th>开始</th><th>首格</th><th>完成</th><th>完成后导出</th><th>导出率</th></tr></thead><tbody id="rows"></tbody></table></div>
 <p>按制作开始日归属，跨分组可能重复。手机宽度指不超过 760 像素。</p></section>
 <section><h2>素材操作人数</h2><p id="art"></p><p id="album"></p><p id="views"></p><p id="promo"></p></section></div>
 <p>北京时间 · 仅含已同意分析的生产数据 · 本页在前台每 5 分钟更新</p>
 <script nonce="${nonce}">(${client.toString()})(${JSON.stringify(labels)})</script>`,nonce)
}
function client(labels){
 const $=id=>document.getElementById(id),form=$('filter'),day=t=>new Date(t+28800000).toISOString().slice(0,10)
 const ratio=(v,n)=>n?(v*100/n).toFixed(1)+'%':'—'
 let data=[],dim='channel',run=0,today=day(Date.now())
 form.elements.to.value=today;form.elements.from.value=day(Date.now()-6*86400000)
 $('scroll').style.overflow='auto'
 function group(){
  $('rows').replaceChildren()
  for(const b of document.querySelectorAll('nav button')){
   b.setAttribute('aria-pressed',b.dataset.dim===dim)
   if(b.dataset.dim===dim)$('group').textContent=b.textContent
   b.onclick=()=>{dim=b.dataset.dim;group()}
  }
  for(const r of data.filter(r=>r.dim===dim)){
   const tr=$('rows').insertRow()
   for(const v of [labels[r.label]||r.label,r.page_view,r.start,r.fill,r.complete,r.export,ratio(r.export,r.start)])tr.insertCell().textContent=v
  }
 }
 function show(){
  const t=data.find(r=>r.dim==='total')
  $('content').hidden=!t
  if(!t)return
  $('visits').textContent=t.pv+' 次访问 · '+t.page_view+' 位访客'
  $('stages').replaceChildren()
  for(const [label,n] of [['开始制作',t.start],['填入首格',t.fill],['完成模板',t.complete],['完成后导出',t.export]]){
   const div=document.createElement('div')
   div.className='stage'
   div.innerHTML='<span></span><div class="track"><i></i></div><b></b><small></small>'
   div.firstChild.textContent=label;div.querySelector('i').style.width=t.start?n*100/t.start+'%':'0'
   div.querySelector('b').textContent=n;div.lastChild.textContent=ratio(n,t.start)
   $('stages').append(div)
  }
  $('extra').textContent='含未填满作品的导出人数为 '+t.any_export
  $('art').textContent='换封面　打开 '+t.cover_change_open+' 人，应用 '+t.cover_change_result+' 人'
  $('album').textContent='相册选图　打开 '+t.album_pick_open+' 人，读取成功 '+t.album_pick_result+' 人'
  $('views').textContent='切换视图 '+t.view_switch+' 人，自动选用发行版封面 '+t.cover_rank_result+' 人'
  $('promo').textContent='浏览样例 '+t.showcase_view+' 人，载入预填 '+t.preset_apply+' 人（不计入空白制作漏斗）'
  group()
 }
 async function update(){
  const id=++run
  $('status').textContent='正在更新…'
  try{
   const res=await fetch('/admin/data?'+new URLSearchParams(new FormData(form)),{cache:'no-store',signal:AbortSignal.timeout(20000)})
   if(res.status===401)return location.replace('/admin')
   if(!res.ok)throw Error(res.status===400?'请检查日期，最多选择 90 天。':'读取失败，请重试。')
   const result=await res.json()
   if(id!==run)return
   data=result;show()
   $('status').textContent=(data.length?'已更新':'当前筛选没有数据')+' · '+new Date().toLocaleTimeString('zh-CN',{timeZone:'Asia/Shanghai'})
  }catch(e){if(id===run){$('content').hidden=true;$('status').textContent=e.message}}
 }
 form.onsubmit=e=>{e.preventDefault();update()}
 form.onchange=()=>{$('content').hidden=true;run++;$('status').textContent='筛选已更改，请点更新数据'}
 function auto(){
  if(document.hidden)return
  const now=day(Date.now())
  if(today!==now&&form.elements.to.value===today){form.elements.to.value=now;form.elements.from.value=day(Date.parse(form.elements.from.value)+86400000)}
  today=now;update()
 }
 document.addEventListener('visibilitychange',auto)
 window.addEventListener('pageshow',e=>{if(e.persisted)auto()})
 setInterval(auto,300000);update()
}
