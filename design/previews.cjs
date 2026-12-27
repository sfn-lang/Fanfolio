// Build two fully interactive standalone local studies using the real editor.
const fs=require('node:fs')
const shared=`
:root{--ink:#141622;--blue:#2847fc;--paper:#fff;--mist:#f1f3f9;--rule:#dce0ec}
body{color:var(--ink);background:var(--mist);font:15px/1.5 "Segoe UI","PingFang SC","Microsoft YaHei",sans-serif}
header,main{max-width:1200px}
header{border:none;padding-top:20px;padding-bottom:12px}
main{padding-top:8px;gap:4%;grid-template-columns:1.08fr 1fr}
aside{background:var(--paper);padding:26px 28px;border-radius:18px}
section{position:sticky;top:12px}
button,input,select{border-color:var(--rule);padding:10px;border-radius:10px}
button,select{min-height:44px}
#slots button{min-height:0}
#heading{font-size:23px;letter-spacing:-.5px;margin:0}
#by{border:0;background:var(--mist)}
#strip{display:grid;grid-template-columns:repeat(9,minmax(0,1fr));gap:4px;margin:16px 0 8px}
#strip button{padding:0;overflow:hidden;position:relative;min-height:0;aspect-ratio:1;border:none;background:#eceff7;font-weight:650;color:#5d647d;border-radius:6px;font-size:12px}
#strip canvas{width:100%;height:100%;object-fit:cover}
#strip button[aria-current=true]{background:var(--blue);color:white;outline:2px solid var(--blue);outline-offset:1px}
#progress{padding:7px 0;background:white;gap:8px;margin:2px 0}
#current{font-size:20px;font-weight:750;flex:1;letter-spacing:-.5px}
#num{color:var(--blue);font-variant-numeric:tabular-nums;flex:none}
#del,#changeArt{border:0;color:var(--blue);padding:6px;background:transparent}
#del:disabled{display:none}
#form{margin:0;border:1px solid var(--rule);border-radius:13px;padding:4px 4px 4px 10px;background:var(--mist)}
#q{background:none;border:none;font-size:16px;padding:6px 0}
#form:focus-within{outline:2px solid var(--blue)}
#q:focus{outline:none}
#go{padding:9px 14px}
#msg{font-size:12px;color:#586181;min-height:16px;margin:11px 0}
#list{max-height:min(39dvh,365px);border-radius:0;scrollbar-width:thin}
#list span{font-weight:650}
#list small{font-weight:400;margin-top:3px}
#list button{padding:9px 4px;font-size:15px;line-height:1.25}
#list img{border-radius:4px;width:52px;height:52px}
#list button:hover{background:#f6f7fd}
#list button:after{font-size:19px;border-radius:50%;background:#eef1ff;text-align:center;min-width:28px;line-height:28px}
#list+.line{display:grid;grid-template-columns:auto 1fr auto}
#list+.line button{font-size:14px;padding:8px}
#quick button:last-child{background:var(--blue);color:white}
#paper{box-shadow:0 5px 25px #182d6412}
@media(max-width:760px){
 main{display:flex;flex-direction:column;padding:0;gap:12px}
 header{padding:8px 16px}
 aside,section{width:100%;max-width:100%}
 section{order:2;position:static;padding:16px}
 aside{order:1;padding:16px 16px 32px;border-radius:20px 20px 0 0}
 #heading{font-size:20px}
 #progress{top:0}
 #quick{position:sticky;bottom:0;z-index:1;background:white;padding:8px 0 calc(8px + env(safe-area-inset-bottom))}
 #strip{margin-top:13px}
 #list{max-height:clamp(180px,calc(100dvh - 555px),350px)}
 #list+.line{scroll-margin-bottom:90px}
 #quick{border-top:1px solid #edf0f6}
 aside{scroll-margin-top:0}
 select{padding:8px 4px}
 #paper{scroll-margin-top:12px}
}
@media(max-width:365px){aside{padding:12px}#current{font-size:17px}#list+.line button{font-size:12px}#progress{gap:4px}}
`
const gallery=`
:root{--mist:#edf0f9}
aside{background:#fcfcff}
#progress{background:#fcfcff}
#list:not([hidden]){display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px 11px;max-height:min(47dvh,450px);background:none}
#list button{display:block;align-self:start;border:0;padding:0;min-height:0;position:relative}
#list img{width:100%;height:auto;aspect-ratio:1;border-radius:8px;display:block;margin-bottom:6px}
#list span{font-size:13px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#list small{font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#list button:after{display:none}
#list button:hover img{outline:3px solid var(--blue);outline-offset:-3px}
#list button:active{opacity:.74}
#strip button{border-radius:50%}
#strip button[aria-current=true]{outline-offset:2px}
#strip{gap:6px}
@media(max-width:760px){#list:not([hidden]){max-height:clamp(185px,calc(100dvh - 552px),380px)}}
@media(max-width:350px){#list:not([hidden]){grid-template-columns:repeat(2,minmax(0,1fr))}}
`
const script=`
function renderStrip(){
 const strip=$('strip')
 strip.style.gridTemplateColumns='repeat('+(n===12?6:9)+',minmax(0,1fr))'
 strip.replaceChildren()
 for(let i=0;i<n;i++){
  const button=el('button'),r=picks[i]
  if(r&&!example){
   const pic=el('canvas');pic.width=pic.height=110
   pic.getContext('2d').drawImage(r.img,0,0,110,110)
   button.append(pic)
  }else button.textContent=i+1
  button.setAttribute('aria-current',i===pos?'true':'false')
  button.setAttribute('aria-label',labels[i]);button.title=labels[i]
  button.onclick=()=>{exitDemo();pos=i;render()}
  strip.append(button)
 }
}
`
fs.mkdirSync('private',{recursive:true})
for(const [name,style] of [['A-list',''],['B-gallery',gallery]]){
 const source=fs.readFileSync('index.html','utf8')
 .replace('</style>',shared+style+'</style>')
 .replace('<script src="analytics.js"></script>',()=>'<script>'+fs.readFileSync('analytics.js','utf8').replace("const base='__FF_ENDPOINT__'","const base=''")+'</script>')
 .replace('<div id="progress"', '<div id="strip" aria-label="选择题目"></div><div id="progress"')
 .replace('function render(){',script+'\nfunction render(){renderStrip();')
 .replace("if(picks.includes(r))draw()","if(picks.includes(r)){draw();renderStrip()}")
 .replace("document.querySelector('header').scrollIntoView()","$('paper').scrollIntoView()")
 .replace("else $('demo').click()","else render()")
 .replace('<p id="hint">','<button onclick="document.querySelector(\'aside\').scrollIntoView()">返回编辑</button><p id="hint">')
 .replace('填表人：','填表人').replace('用输入文字填入','填入文字')
 fs.writeFileSync('private/'+name+'.html',source)
}
