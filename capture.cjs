// Run manually with Chrome installed to refresh the homepage mesh snapshots.
const fs=require('fs'),{chromium}=require('playwright-core'),path=require('path')
async function capture(){
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
for(const {path:dir,model} of require('./projects.json')){
 const page=await b.newPage()
 page.on('pageerror',e=>console.error(e.message))
 await page.goto(require('url').pathToFileURL(path.resolve('dist',dir,'index.html')).href)
 await page.waitForSelector('#download:enabled')
 const [file]=await Promise.all([page.waitForEvent('download'),page.evaluate(()=>window.savePreview())])
 await file.saveAs('display-'+model+'.bin')
 console.log(dir,fs.statSync('display-'+model+'.bin').size)
 await page.close()
}
}finally{await b.close()}
}
capture().catch(e=>{console.error(e);process.exitCode=1})
