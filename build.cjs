const fs=require('node:fs')
fs.mkdirSync('public',{recursive:true})
if(fs.readdirSync('public').some(name=>name!=='index.html')){
 throw Error('Unexpected files in public/. Review before publishing.')
}
fs.copyFileSync('index.html','public/index.html')
