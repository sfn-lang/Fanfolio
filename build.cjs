const fs=require('node:fs')
fs.mkdirSync('public',{recursive:true})
if(fs.readdirSync('public').some(name=>!['index.html','analytics.js','hits','pf25','pf26'].includes(name))){
 throw Error('Unexpected files in public/. Review before publishing.')
}
for(const chart of ['hits','pf25','pf26']){
fs.mkdirSync('public/'+chart,{recursive:true})
for(let i=chart==='hits'?0:1;i<=(chart==='hits'?10:9);i++){
 const asset=chart+'/'+i+'.webp'
 fs.copyFileSync(asset,'public/'+asset)
}
}
fs.writeFileSync('public/index.html',fs.readFileSync('index.html','utf8').replace('__CATALOG_HOST__','https://fanfolio-catalog.startfromnlp.workers.dev'))

const endpoint=process.env.FF_ENDPOINT||''
if(endpoint&&!/^https:\/\/fanfolio-events\.[a-z0-9-]+\.workers\.dev$/.test(endpoint))throw Error('Invalid endpoint')
fs.writeFileSync('public/analytics.js',fs.readFileSync('analytics.js','utf8').replace('__FF_ENDPOINT__',endpoint))
