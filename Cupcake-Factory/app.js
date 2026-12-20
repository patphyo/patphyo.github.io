import {preview,home,zoom,files,thumbnails,recipeAt} from './preview.js'
import {zipSync,strToU8,unzipSync} from 'fflate'
import {createIcons,Dessert,Layers,Package,Scan,Move3d,RotateCcw,BookOpen,Download} from 'lucide'
createIcons({icons:{Dessert,Layers,Package,Scan,Move3d,RotateCcw,BookOpen,Download}})
const $=id=>document.getElementById(id)
const initial=()=>({box:false,count:2,slots:[5,3,3,2],foot:true,rows:2,cols:3,windowed:true,colors:{main:'#f0a8bb',trim:'#dea553',lid:'#f9d6d3'}})
let s=initial(),mode='full',worker,data
function choice(id,label,active){return '<button data-key="'+id+'" class="'+(active?'active':'')+'" aria-pressed="'+active+'">'+label+'</button>'}
function step(id,label,n,max,sub=''){
return '<div class="row"><div>'+label+(sub?'<small>'+sub+'</small>':'')+'</div><div class="step"><button data-key="'+id+'-" aria-label="Decrease '+label+'" '+(n<=1?'disabled':'')+'>−</button><strong>'+n+'</strong><button data-key="'+id+'+" aria-label="Increase '+label+'" '+(n>=max?'disabled':'')+'>+</button></div></div>'
}
function ui(){
 s.tiers=s.slots.slice(0,s.count)
 s.radii=[]
 for(let i=s.count-1;i>=0;i--){
 const n=s.tiers[i],r=Math.max(i===s.count-1&&!(i===0&&s.foot)?52:62,Math.ceil(21.5+(n===1?0:20/Math.sin(Math.PI/n))))
 s.radii[i]=Math.max(r,(s.radii[i+1]||0)+4)
 }
 for(const name of ['box','stand','full','bare','split']){
 const active=name==='box'?s.box:name==='stand'?!s.box:name===mode
 $(name).classList.toggle('active',active);$(name).setAttribute('aria-pressed',active)
 }
 $('config').innerHTML=s.box?'<section><h2>Box layout</h2>'+step('rows','Rows',s.rows,5)+step('cols','Columns',s.cols,5)+'</section><section><h2>Lid style</h2><div class="choices">'+choice('window','Window',s.windowed)+choice('solid','Solid',!s.windowed)+'</div><small>'+(s.windowed?'Open centre with a border for optional clear film.':'A closed top to cover the cupcakes.')+'</small></section>':
 '<section><h2>Number of tiers</h2><div class="choices">'+[1,2,3,4].map(i=>choice('n'+i,i,i===s.count)).join('')+'</div></section><section><h2>Cupcakes per tier</h2>'+s.tiers.map((n,i)=>step('t'+i,s.count===1?'Single tier':i===0?'Bottom tier':i===s.count-1?'Top tier':'Tier '+(i+1),n,12,'Ø '+2*s.radii[i]+' mm')).join('')+'</section><section><label class="row"><b>Pedestal foot</b><input type="checkbox" id="foot" '+(s.foot?'checked':'')+'></label><small>Separate glue-on base · adds 22 mm</small></section>'
 $('palette').innerHTML=(s.box?['main','lid']:['main','trim']).map(k=>'<label><input type="color" data-color="'+k+'" value="'+s.colors[k]+'">'+(k==='main'?(s.box?'Box':'Stand'):k==='lid'?'Lid':'Trim')+'</label>').join('')
 const total=s.box?s.rows*s.cols:s.tiers.reduce((a,b)=>a+b)
 $('total').textContent=total+' cupcake'+(total===1?'':'s')+' · '+(s.box?'Box & lid':s.count+' tier'+(s.count===1?'':'s'))
 $('size').textContent=s.box?(s.cols*35+12.8)+' × '+(s.rows*35+12.8)+' × 49 mm':'Ø '+2*s.radii[0]+' × '+((s.count-1)*84+59.45+(s.foot?22:0)).toFixed(2)+' mm'
 $('summary').innerHTML=s.box?'<b>2 printable parts</b><br>Box with built-in MX mounts and matching lid. No saucers needed.':'<b>'+(s.count+Math.max(1,2*(s.count-1))+Number(s.foot))+' printable parts</b><br>Fits your original 36 mm saucers. '+(s.count>2?'Glue intermediate joints. ':'')+(s.radii[0]>80&&s.foot?'For edge presses, use without the foot.':'')
 $('summary').innerHTML+='<small>Choose individual cupcakes or the full set under Download STLs.</small>'
}
function render(reset=true){if(data)preview(data,s,mode,reset)}
function build(){
 ui();data=null;$('download').disabled=true;$('status').textContent='Building model…'
 worker?.terminate()
 const url=URL.createObjectURL(new Blob([WORKER_CODE],{type:'text/javascript'}))
 const w=worker=new Worker(url);URL.revokeObjectURL(url)
 w.onerror=e=>{$('status').textContent='Could not build model. Try Reset.';console.error(e.message)}
 w.onmessage=e=>{if(w!==worker)return;w.terminate();data=e.data
 if(data.error){$('status').textContent=data.error;data=null;return}
 render();$('status').textContent='';$('download').disabled=false}
 w.postMessage(s)
}
$('config').onclick=e=>{
 const key=e.target.closest('button')?.dataset.key;if(!key)return
 if(key.startsWith('n'))s.count=+key[1]
 else if(key==='solid'||key==='window')s.windowed=key==='window'
 else{const delta=key.endsWith('+')?1:-1;if(key.startsWith('t'))s.slots[+key[1]]+=delta;else s[key.slice(0,-1)]+=delta}
 build()
}
$('config').onchange=e=>{if(e.target.id==='foot'){s.foot=e.target.checked;build()}}
$('palette').oninput=e=>{s.colors[e.target.dataset.color]=e.target.value;render(false)}
for(let id of ['box','stand'])$(id).onclick=()=>{s.box=id==='box';mode='full';build()}
for(let id of ['full','bare','split'])$(id).onclick=()=>{mode=id;ui();render()}
$('reset').onclick=()=>{s={...initial(),box:s.box};mode='full';build()}
$('home').onclick=home;$('minus').onclick=()=>zoom(.82);$('plus').onclick=()=>zoom(1.22)
function guide(){return ['Print at 100% in millimetres. Check the bed size and dry-fit parts before gluing. Custom sizes have not been physically tested.',
s.box?'Print the box upright and lid face down as supplied. Fit one MX switch per socket. Trim or fold the metal pins as needed. Attach your existing cupcake assemblies without saucers. Check each click before fitting the lid.':
'Print trays with recesses facing up and panels flat as supplied. For gold edges, change colour above 5.4 mm on the trays.'+(s.foot?' Print the pedestal wide end down, change colour above 2.4 mm and glue it centrally beneath the bottom tray.':''),
s.box?(s.windowed?'Optional clear film can be glued inside the window.':'Remove the lid before clicking.'):s.count===1?'Glue the loop into the centre slot with its bottom just above the table.':'Start with Tier 1 at the bottom. Slide each matching pair of panels together at right angles, slots facing each other. Insert the feet in the tray and glue. Centre and glue each intermediate tray on the flat panel tops. Slide the final tray down over the loop and glue the tabs.',
s.box?'The box uses integrated switch sockets.':'Place existing 36 mm clicker saucers into the recesses. Support the bottom when moving the stand. Avoid lifting by the loop. Check stability before clicking, especially on tall or wide layouts.',
'Select cupcake designs under Download STLs. Supply one MX switch per cupcake. Preview colours are illustrative.']}
$('help').onclick=()=>{$('guide').innerHTML=guide().map(t=>'<p>'+t+'</p>').join('');document.querySelector('dialog').showModal()}
$('close').onclick=()=>document.querySelector('dialog').close()
import archive from './cupcakes.bin'
const names=["Cherry shortcake", "Rainbow fudge", "Blueberry cream", "Blackberry twist", "Sunny daisy", "Cinnamon swirl"]
const checks=()=>[...$('cakegrid').querySelectorAll('input')]
const selected=()=>checks().filter(c=>c.checked).map(c=>+c.value)
const saucer=()=>$('withDisplay').checked?!s.box:$('saucers').checked
function updatePicker(){
 const n=selected().length,display=$('withDisplay').checked
 $('getzip').disabled=!display&&!n
 $('saucerRow').hidden=display||!n
 $('contents').textContent=n?n+' of 6 cupcake designs, plus the MX core, pleated wrapper'+(saucer()?', low-rim saucer':'')+' and print guide. Print one copy of each shared part per cupcake. MX switches sold separately.':display?'Display only. No cupcake parts included.':'Choose a cupcake or the display to download.'
}
$('download').onclick=()=>{
 if(!checks().length){
 const pics=thumbnails()
 $('cakegrid').innerHTML=names.map((name,i)=>'<label><input type="checkbox" value="'+i+'" checked><img alt="" src="'+pics[i]+'">'+name+'</label>').join('')
 }
 $('withDisplay').checked=true;$('saucers').checked=!s.box
 $('displayname').textContent='Include '+(s.box?'box and lid':'stand')+' · '+data.places.length+' slots'
 updatePicker();$('picker').showModal()
}
$('picker').onchange=updatePicker
$('dismiss').onclick=()=>$('picker').close()
for(const id of ['allcakes','none'])$(id).onclick=()=>{checks().forEach(c=>c.checked=id==='allcakes');updatePicker()}
$('getzip').onclick=()=>{
 const display=$('withDisplay').checked,ids=selected(),parts=display?files(data,s):{}
 if(display)parts['Assembly.txt']=strToU8($('total').textContent+'\n'+$('size').textContent+'\n\n'+guide().slice(0,-1).join('\n\n'))
 if(ids.length){
 const list=ids.map(i=>'Cupcakes/'+names[i]+'.stl')
 Object.assign(parts,unzipSync(archive,{filter:({name})=>list.includes(name)||name==='Colour changes.txt'||(name.startsWith('Shared/')&&(saucer()||!name.includes('saucer')))}))
 let qty=names.map((_,i)=>data.places.filter((p,j)=>recipeAt(j)===i).length)
 let instructions=['Print upright at 100% in millimetres using the supplied STL orientations. The pleated wrapper prints wide end down.','For each cupcake print one top, one pleated wrapper, one MX core'+(saucer()?' and one low-rim saucer.':'. Use the built-in MX socket in the cupcake box.'),'Slide the core through the narrow end of the wrapper. Match the flats with the cross facing down. Seat the top on the tabs and twist clockwise about 50 degrees viewed from above. Do not force it.','Trim or fold the metal pins if needed. Fit one MX switch into each '+(saucer()?'saucer':'box socket')+'. Press the cross onto the stem and test the return.','Each unique file appears once. Duplicate parts in the slicer as needed.']
 if(display)instructions.push('To fill this display, print '+data.places.length+' copies of each shared part and '+data.places.length+' tops in total.'+(ids.length===6?' To match the preview, use these quantities.\n'+names.map((n,i)=>n+' x '+qty[i]).join('\n'):' Choose your own mix from the selected designs.'))
 parts['Cupcake assembly.txt']=strToU8(instructions.join('\n\n'))
 }
 const name=display?(s.box?'Box-'+s.rows+'x'+s.cols:'Stand-'+s.tiers.join('-'))+(ids.length?'-with-cupcakes':''):ids.length===1?names[ids[0]].replaceAll(' ','-'):'Assortment'
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([zipSync(parts,{level:3})],{type:'application/zip'}));a.download='Cupcake-'+name+'.zip';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
 $('picker').close()
}
build()
