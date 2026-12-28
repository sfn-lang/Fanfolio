const fs=require('node:fs')
fs.mkdirSync('public',{recursive:true})
if(fs.readdirSync('public').some(name=>!['index.html','analytics.js','pf25'].includes(name))){
 throw Error('Unexpected files in public/. Review before publishing.')
}
fs.mkdirSync('public/pf25',{recursive:true})
for(let i=1;i<=9;i++){
 const asset='pf25/'+i+(i===8?'.png':'.jpg')
 fs.copyFileSync(asset,'public/'+asset)
}
fs.copyFileSync('index.html','public/index.html')

const endpoint=process.env.FF_ENDPOINT||''
if(endpoint&&!/^https:\/\/fanfolio-events\.[a-z0-9-]+\.workers\.dev$/.test(endpoint))throw Error('Invalid endpoint')
fs.writeFileSync('public/analytics.js',fs.readFileSync('analytics.js','utf8').replace('__FF_ENDPOINT__',endpoint))
