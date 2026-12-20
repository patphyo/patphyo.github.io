import {bindDisplay} from './displays.js'
import * as T from 'three'
import {toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js'
import {unzlibSync,strFromU8} from 'fflate'
import bytes from './pastry.bin'
import {createIcons,Pause,Play,VolumeX,Volume2,ArrowDown,ArrowUpRight,Box,Menu,MousePointerClick} from 'lucide'
const $=q=>document.querySelector(q),all=q=>[...document.querySelectorAll(q)],icons=()=>createIcons({icons:{Pause,Play,VolumeX,Volume2,ArrowDown,ArrowUpRight,Box,Menu,MousePointerClick}})
icons()
let paused=matchMedia('(prefers-reduced-motion: reduce)').matches,sound=false,ctx,time=0
function toggle(el,name,label){el.innerHTML='<i data-lucide="'+name+'"></i>';el.title=label;el.setAttribute('aria-label',label);icons()}
function update(){toggle($('#motion'),paused?'play':'pause',paused?'Play animation':'Pause animation')}
update();$('#motion').onclick=()=>{paused=!paused;update()}
$('#sound').onclick=()=>{sound=!sound;toggle($('#sound'),sound?'volume-2':'volume-x',sound?'Mute clicks':'Turn sound on');click()}
function click(){if(!sound||!window.AudioContext)return
ctx??=new AudioContext();ctx.resume()
for(let [delay,f] of [[0,710],[.115,1050]]){
const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+delay;o.type='triangle';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*.35,t+.035);g.gain.setValueAtTime(.21,t);g.gain.exponentialRampToValueAtTime(.0001,t+.045);o.connect(g).connect(ctx.destination);o.start(t);o.stop(t+.05)}}
$('#menu').onclick=()=>$('#menu').setAttribute('aria-expanded',$('nav').classList.toggle('open'))
$('nav').onclick=()=>{$('nav').classList.remove('open');$('#menu').setAttribute('aria-expanded',false)}
function current(){let i=$('#prints').getBoundingClientRect().top<innerHeight*.48||scrollY+innerHeight>=document.body.scrollHeight-4?3:$('#sushi').getBoundingClientRect().top<innerHeight*.45?2:$('#factories').getBoundingClientRect().top<innerHeight*.4?1:0;all('nav a').forEach((a,j)=>a.classList.toggle('on',i===j))}
addEventListener('scroll',current,{passive:true})
const D=JSON.parse(strFromU8(unzlibSync(bytes))),pi=Math.PI
const group=()=>new T.Group(),white='#fff1cf',pink='#ff6798',choc='#793821',gold='#efa355'
function mesh(g,c){return new T.Mesh(g,new T.MeshStandardMaterial({color:c||'white',roughness:.46,vertexColors:!c}))}
const cache={}
function model(i,pal,levels=[]){
let k=i+pal
if(cache[k])return cache[k].clone()
let d=D[i],g=new T.BufferGeometry()
g.setAttribute('position',new T.Float32BufferAttribute(d.v.map(x=>x/1000),3));g.setIndex(d.t)
g=toCreasedNormals(g,.68)
if(Array.isArray(pal)){
const pos=g.attributes.position,col=[],cs=pal.map(v=>new T.Color(v));if(i===3||i===4)cs.push(new T.Color('#ae5834'))
for(let j=0;j<pos.count;j+=3){
const z=Math.max(...[0,1,2].map(h=>pos.getZ(j+h)))
let a=levels.filter(l=>z>l+.002).length;if((i===3||i===4)&&Math.hypot(pos.getX(j),pos.getY(j))<4.35&&z<9.1)a=cs.length-1
if(a===2&&d.spr){
let x=pos.getX(j),y=pos.getY(j),min=Infinity
d.spr.forEach(([u,v],l)=>{let dist=(x-u)**2+(y-v)**2;if(dist<min){min=dist;a=2+l%5}})}
for(let h=0;h<3;h++)col.push(...cs[a].toArray())}
g.setAttribute('color',new T.Float32BufferAttribute(col,3));pal=null}
cache[k]=mesh(g,pal);return cache[k].clone()}
function cupcake(alt=false){
let a=group(),w=model(0,alt?'#ffa0bc':'#63d9ce'),top=alt?model(2,[gold,'#af87eb'],[4.4]):model(1,[gold,white,'#fa3456'],[4.4,14.26])
w.position.z=-18;top.position.z=.85;a.add(w,top);return a}
function donut(alt=false){
let a=model(alt?4:3,alt?[gold,choc,white]:[gold,pink,white,'#49ded4','#ffde46','#ff3859','#b5a0ff'],[8,10.8])
let g=group();a.position.z=-6;g.add(a);return g}
function candy(i=5){
let a=group(),base=model(i,i===6?'#8c4528':i===8?'#56241e':'#74331f')
base.position.z=-4;a.add(base)
let top=model(i===6?7:9,i===6?'#ff9eb1':white);top.position.z=-4;if(i===5){top.scale.x=.81;top.scale.y=.77;top.position.y=.2}
if(i===5){
const points=[[-8,3],[-6,4],[-2,4],[8,4],[9,3],[8,2],[0,1],[-8,0],[-9,-1],[-8,-2],[6,-2],[7,-3],[6,-4],[-4,-6],[-4,-7],[1,-8]]
const curve=new T.CatmullRomCurve3(points.map(([x,y])=>new T.Vector3(x,y,6.14)))
a.add(mesh(new T.TubeGeometry(curve,130,.54,10),white))
}else a.add(top)
if(i===6){let dot=mesh(new T.SphereGeometry(2.5,24,16),'#ffc549');dot.position.z=6.3;a.add(dot)}
return a}
function roll(){
let g=group(),pieces=[],colors={Hinoki:'#c08251',Maple:'#fff2d2',Glaze:'#fff8ef',Soy:'#341c19',Pearl:'#fff5e1',Blush:'#ffdad0',Sake:'#ff733b',Egg:'#ffcf35',Nori:'#273339',Shrimp:'#ffcca4',Vermilion:'#ff5628',Ikura:'#ff7415'}
for(let i=0;i<23;i++){
const {x,y,z,c,qty}=D[i+10]
for(let l=0;l<qty;l++){
const o=model(i+10,colors[c]);o.position.set(x+40*(l%2),y+(l>=2?(i===2?72:34.6):0),z-30);g.add(o)
if(i===6)marble(o);if(i===9&&l)o.position.set(0,l===1?-21:21,1.2);if(i>=9){let key=i===9?l:i<=15?0:i<=17?1:i<=19?2:3;(pieces[key]??=[]).push([o,o.position.z])}
}}
finishBoard(g);g.userData.pieces=pieces;return g}
const shadow=document.createElement('canvas');shadow.width=shadow.height=128
let pen=shadow.getContext('2d'),grad=pen.createRadialGradient(64,64,0,64,64,64);grad.addColorStop(0,'#822d34a0');grad.addColorStop(.55,'#822d3438');grad.addColorStop(1,'#822d3400');pen.fillStyle=grad;pen.fillRect(0,0,128,128)
const tex=new T.CanvasTexture(shadow)
const views=[],arts=all('.art'),sushiBtns=[]
function setup(el,i){
const r=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
r.setPixelRatio(Math.min(devicePixelRatio,2));el.append(r.domElement)
const scene=new T.Scene(),cam=new T.OrthographicCamera(-50,50,38,-38,.1,400)
cam.position.z=220
if(i>=1&&i<=3)return bindDisplay(el,i,r,scene,cam)
scene.add(new T.HemisphereLight(0xfffaf3,0xffccca,1.53))
for(const [x,y,z,c,l] of [[-55,80,65,0xfff8ed,1.87],[55,42,-42,0xfff3f0,2.1],[70,0,40,0xffefef,.42]]){
let light=new T.DirectionalLight(c,l);light.position.set(x,y,z);scene.add(light)}
let objs=[],hover=false,visible=true,dirty=true
el.parentElement.onmouseenter=()=>hover=true;el.parentElement.onmouseleave=()=>hover=false
function add(o,x,y,z,size,tilt,angle,spin,ground,width){
let pivot=group();pivot.position.set(x,y,z);pivot.add(o);scene.add(pivot);o.scale.setScalar(size);o.rotation.set(tilt,spin,angle,'ZYX')
let sh=new T.Mesh(new T.PlaneGeometry(width,width*.22),new T.MeshBasicMaterial({map:tex,transparent:true,opacity:.35,depthWrite:false}))
sh.position.set(x+1,ground,-70);scene.add(sh)
let item={o,x,y,pivot,angle,spin,start:-1e5,sh};objs.push(item);return item}
if(i===0){
add(cupcake(),-2,9,-9,1.16,-1.22,-.105,.02,-19,40)
add(candy(),-26,-11,16,1.23,-.67,-.34,.12,-29,35)
add(donut(),21,-8,20,1.55,-.45,.24,-.27,-29,42)
}else add(roll(),0,0,0,.398,-.98,-.12,.09,-22,90)
function button(label,x,y,w,h,fn){
let b=document.createElement('button');b.setAttribute('aria-label',label);b.onclick=fn;el.append(b)
b.resize=()=>Object.assign(b.style,{left:50+(x-w/2)*50/cam.right+'%',top:50-(y+h/2)*50/cam.top+'%',width:w*50/cam.right+'%',height:h*50/cam.top+'%'})
if(i===4)sushiBtns.push(b)}
if(i===0)objs.forEach((obj,j)=>button(['Click cupcake','Click chocolate','Click donut'][j],obj.x,obj.y,[34,33,42][j],[41,32,39][j],()=>{obj.start=performance.now();click()}))
let spinControl;if(i===4)spinControl=rotateSushi(el,objs[0].o,cam,()=>dirty=true);if(i===4)objs[0].o.userData.pieces.forEach((pieces,j)=>button('Click '+['salmon','egg','prawn','roe'][j],[-25,0,1,24][j],[-6,-2,8,17][j],21,13,()=>{pieces.start=performance.now();click()}))
new ResizeObserver(()=>{
const w=el.clientWidth,h=el.clientHeight;if(!w||!h)return
let a=w/h,m=i===0?72:i===4?61:56
cam.right=Math.max(50,m*a/2);cam.left=-cam.right;cam.top=cam.right/a;cam.bottom=-cam.top;cam.updateProjectionMatrix();r.setSize(w,h,false);el.querySelectorAll('button').forEach(b=>b.resize());dirty=true
}).observe(el)
new IntersectionObserver(([e])=>{visible=e.isIntersecting;dirty=true}).observe(el)
views.push(t=>{
if((!visible&&!dirty))return
let draw=dirty||!paused;dirty=false
objs.forEach(({o,x,y,pivot,angle,spin,start,sh},j)=>{
let phase=time*1.45+j*2.2+i
function bump(s){let d=t-s;if(d>520)return 0;draw=true;dirty=true;return Math.sin(Math.min(pi,d/145*pi))*3.5-(d>145?Math.sin((d-145)*pi/175)*Math.exp(-(d-145)/100)*1.8:0)}
let push=bump(start)
pivot.position.y=y+(i===4?0:Math.sin(phase)*(i===0?1.1:.65))-push*.38
pivot.scale.y=1-push*.042;sh.material.opacity=.32+push*.05
o.rotation.z=angle+Math.sin(phase*.78)*(i===4?.025:.06)
o.rotation.y=spin+Math.sin(phase*.66)*(i===4?.025:hover?.21:.09)
if(i===4)spinControl();if(i===4)for(let pieces of o.userData.pieces){let v=bump(pieces.start??-1e5);for(let [p,z] of pieces)p.position.z=z-v*1.45}
})
if(draw)r.render(scene,cam)
})}
if(!document.createElement('canvas').getContext('webgl2')){
document.querySelectorAll('.audio,#taste,.note,#resetSpin,#sushi small,.viewTools').forEach(el=>el.style.display='none')
arts.forEach((el,i)=>el.innerHTML='<img alt="" src="'+POSTERS[el.dataset.model??(el.id==='treats'?0:4)]+'">')
}else{
arts.forEach(el=>setup(el,Number(el.dataset.model??(el.id==='treats'?0:4))))
let idx=0;$('#taste').onclick=()=>sushiBtns[idx++%4].click()
let last=0
function frame(t){requestAnimationFrame(frame);if(t-last<30||document.hidden)return;if(!paused)time+=Math.min(60,t-last)/1000;last=t;views.forEach(f=>f(t))}
requestAnimationFrame(frame)

}
import gallery from './gallery.json'
import wasabi from './wasabi.bin'
import {STLLoader} from 'three/addons/loaders/STLLoader.js'
function marble(o){
 const c=document.createElement('canvas');c.width=1024;c.height=640
 const p=c.getContext('2d');p.fillStyle='#edece9';p.fillRect(0,0,1024,640)
 let seed=441,rand=()=>((seed=seed*16807%2147483647)/2147483647)
 for(let i=0;i<26000;i++){p.fillStyle=rand()>.43?'#66667040':'#ffffffac';p.beginPath();p.arc(rand()*1024,rand()*640,rand()*1.8,0,7);p.fill()}
 for(let i=0;i<16;i++){let x=rand()*1400-440;p.beginPath();p.moveTo(x,0)
 for(let j=0;j<=640;j+=5){x+=3+rand()*11-5;p.lineTo(x+15*Math.sin(j*.034),j)}
 for(let w of [17,6,2]){p.lineWidth=w;p.strokeStyle='#79818a12';p.stroke()}}
 let map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
 let g=o.geometry.clone(),a=g.attributes.position,uv=[]
 for(let j=0;j<a.count;j++)uv.push(.5+a.getX(j)/210,.5+a.getY(j)/125)
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));o.geometry=g;o.material=new T.MeshStandardMaterial({map,roughness:.64})
}
function finishBoard(g){
 const w=mesh(new STLLoader().parse(wasabi.slice().buffer),'#a3d74b')
 w.position.set(-64,24,-25);g.add(w)
}
function rotateSushi(el,o,cam,dirty){
 let yaw=.27,tilt=-.75,down=null
 const items=o.userData.pieces
 function reset(){yaw=.27;tilt=-.75;dirty()}
 $('#resetSpin').onclick=reset
 el.tabIndex=0;el.setAttribute('aria-label','Sushi Bar. Drag or use arrow keys to rotate. Home resets the view.')
 el.onkeydown=e=>{
 if(e.key==='Home')return reset()
 if(!e.key.startsWith('Arrow'))return
 e.preventDefault();yaw+=(e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0)*.22
 tilt=Math.min(-.06,Math.max(-1.48,tilt+(e.key==='ArrowUp'?.12:e.key==='ArrowDown'?-.12:0)));dirty()}
 el.onpointerdown=e=>{if(!e.isPrimary)return;down=[e.clientX,e.clientY,yaw,tilt];el.setPointerCapture(e.pointerId)}
 el.onpointermove=e=>{if(!down||!e.isPrimary)return;yaw=down[2]+(e.clientX-down[0])*.012;tilt=Math.max(-1.48,Math.min(-.06,down[3]+(e.clientY-down[1])*.008));dirty()}
 el.onpointercancel=()=>down=null
 el.onpointerup=e=>{
 if(!down||!e.isPrimary)return
 const dist=Math.hypot(e.clientX-down[0],e.clientY-down[1]);down=null
 if(dist>6)return
 const rect=el.getBoundingClientRect(),ray=new T.Raycaster()
 ray.setFromCamera({x:(e.clientX-rect.left)*2/rect.width-1,y:1-(e.clientY-rect.top)*2/rect.height},cam)
 let hit=ray.intersectObject(o,true)[0]
 let j=items.findIndex(ps=>ps.some(([obj])=>obj===hit?.object))
 if(j>=0)sushiBtns[j].click()
 }
 const box=new T.Box3()
return ()=>{
o.scale.setScalar(.37);o.rotation.set(tilt,0,yaw,'XYZ')
o.updateMatrixWorld(true);box.setFromObject(o)
o.scale.multiplyScalar(Math.min(1,cam.top*.94/Math.max(box.max.y,-box.min.y),cam.right*.94/Math.max(box.max.x,-box.min.x)))
}
}
const galleryEl=$('#gallery'),photo=$('#photo')
let list=gallery,cursor=0
function show(i){cursor=(i+list.length)%list.length;let p=list[cursor]
 photo.querySelector('img').src=p.file;photo.querySelector('img').alt=p.name
 photo.querySelector('strong').textContent=p.name+' · '+(cursor+1)+' / '+list.length
 if(!photo.open)photo.showModal()}
$('#prev').onclick=()=>show(cursor-1);$('#next').onclick=()=>show(cursor+1)
photo.onkeydown=e=>{if(e.key==='ArrowLeft')show(cursor-1);if(e.key==='ArrowRight')show(cursor+1)}
for(let key of ['All',...new Set(gallery.map(g=>g.type))]){
 let b=document.createElement('button');b.textContent=key;$('#filters').append(b)
 b.onclick=()=>{
 all('#filters button').forEach(t=>t.setAttribute('aria-pressed',String(t===b)))
 list=gallery.filter(g=>key==='All'||g.type===key)
 galleryEl.replaceChildren(...list.map(({file,name},i)=>{
 const tile=document.createElement('button'),img=new Image();img.loading='lazy';img.alt=name;img.src=file
 tile.append(img);tile.onclick=()=>show(i);return tile}))
 }}
$('#filters button').click()
all('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close())
all('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d)d.close()}))
