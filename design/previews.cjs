// Export standalone editor previews with telemetry disabled.
const fs=require('node:fs')
fs.mkdirSync('private',{recursive:true})
for(const mode of ['list','gallery']){
 const source=fs.readFileSync('index.html','utf8')
 .replace('<script src="analytics.js"></script>',()=>'<script>'+fs.readFileSync('analytics.js','utf8').replace("const base='__FF_ENDPOINT__'","const base=''")+'</script>')
 .replace('setMode(mode)',"setMode('"+mode+"')")
 fs.writeFileSync('private/'+(mode==='list'?'A-list':'B-gallery')+'.html',source)
}
