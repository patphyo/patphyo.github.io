const fs=require('fs'),es=require('esbuild')
const read=f=>fs.readFileSync(f,'utf8').replace(/^\uFEFF/,'')
const bundle=(file,define={})=>es.buildSync({entryPoints:[file],format:'iife',platform:'browser',bundle:true,target:'es2020',minify:true,write:false,define,external:['node:*','module','fs','path','url'],loader:{'.bin':'binary','.wasm':'binary'}}).outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
const capture=process.argv.includes('--capture')
const root='dist/'
fs.mkdirSync(root,{recursive:true})
fs.cpSync('prints',root+'prints',{recursive:true})
fs.writeFileSync(root+'.nojekyll','')
const projects=require('./projects.json')
const fonts=Object.keys(require('./package.json').dependencies).filter(x=>x.startsWith('@fontsource/'))
const data={}
let css=read('pat.css')+read('extras.css')
for(let p of fonts){
 const path='node_modules/'+p+'/',{family,id}=JSON.parse(read(path+'metadata.json'))
 const b=fs.readFileSync(path+'files/'+id+'-latin-400-normal.woff2').toString('base64')
 data[family]=b
 const font={'lilita-one':'Lilita',nunito:'Nunito',caveat:'Caveat'}[id]
 if(font)css+='@font-face{font-family:'+font+';src:url(data:font/woff2;base64,'+b+') format("woff2");font-display:swap}'
}
fs.writeFileSync(root+'NOTICES.txt',[...fonts,'three','fflate','lucide','manifold-3d','d3-contour','d3-array','internmap'].map(p=>p+'\n'+read('node_modules/'+p+'/LICENSE')).join('\n\n'))
let cards=''
for(const {title,path,model,tone,description,listing} of projects){
 if(!/^[a-zA-Z0-9-]+$/.test(path))throw Error(path)
 const dir=path+'/'
 fs.mkdirSync(root+dir,{recursive:true})
 const worker=bundle(dir+'geometry.js')
 const code=bundle(dir+'app.js',{CAPTURE:String(capture),WORKER_CODE:JSON.stringify(worker),FONT_DATA:JSON.stringify(data)})
 const link=listing?'<a class="listing" target="_blank" rel="noopener noreferrer" href="'+listing+'" aria-label="'+title+' on MakerWorld">View on MakerWorld ↗</a>':''
 const html=read(dir+'page.html').replace('/*STYLE*/',()=>read(dir+'style.css')+' .homeLink{font:700 13px system-ui;text-decoration:none;color:#892a45;padding:6px 9px;background:#ffeaef;border-radius:9px;white-space:nowrap} @media(max-width:1050px){header .tag,.homeLink span{display:none}} @media(max-width:480px){header .brand{font-size:16px;gap:4px}header .logo{display:none}header{gap:3px}}').replace('<header>','<header><a class="homeLink" href="../index.html#factories" aria-label="Back to SuSh11’s Clickery">← <span>Clickery</span></a>').replace('<aside>','<aside>'+(link?'<div style="margin-bottom:14px"><a style="font-weight:bold;color:#993050" href="'+listing+'" target="_blank" rel="noopener noreferrer">View on MakerWorld ↗</a></div>':'' )).replace('/*CODE*/',()=>code)
 fs.writeFileSync(root+dir+'index.html',html)
 if(!capture)fs.writeFileSync(root+'display-'+model+'.js','window.factory'+model+'="'+fs.readFileSync('display-'+model+'.bin').toString('base64')+'";')
 cards+=`<article class="project ${tone}"><div class="info"><h3>${title}</h3><p>${description}</p><a class="card cta" href="./${dir}index.html">Open designer <i data-lucide="arrow-up-right"></i></a>${link}</div><div class="holder"><div class="showcase"><div class="art" data-model="${model}" tabindex="0" role="group" aria-label="${title} 3D preview. Drag or use arrow keys to rotate. Home resets."></div><div class="viewTools"><span class="gesture">Drag to rotate</span><button class="reset">Reset view</button><button class="expand">Enlarge</button></div></div></div></article>`
}
const js=bundle('pat.js',{POSTERS:read('posters.json')})
fs.writeFileSync(root+'index.html',read('pat.html').replace('FACTORIES',()=>cards).replace('STYLEHERE',()=>css).replace('CODEHERE',()=>js))

