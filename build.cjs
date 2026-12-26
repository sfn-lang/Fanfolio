const fs=require('node:fs')
fs.mkdirSync('public',{recursive:true})
if(fs.readdirSync('public').some(name=>!['index.html','analytics.js'].includes(name))){
 throw Error('Unexpected files in public/. Review before publishing.')
}
fs.copyFileSync('index.html','public/index.html')

const endpoint=process.env.FF_ENDPOINT||''
if(endpoint&&!/^https:\/\/fanfolio-events\.[a-z0-9-]+\.workers\.dev$/.test(endpoint))throw Error('Invalid endpoint')
fs.writeFileSync('public/analytics.js',fs.readFileSync('analytics.js','utf8').replace('__FF_ENDPOINT__',endpoint))
