import * as T from 'three'
import {unzlibSync} from 'fflate'

export function bindDisplay(el,id,renderer,scene,cam){
 const parents=el.closest('.project'), reset=parents.querySelector('.reset'),enlarge=parents.querySelector('.expand')
 const start=[null,[.28,1.1],[.084,1.13],[.945,.39]][id]
 const model=new T.Group()
 scene.add(model)
 let yaw,pitch,drag,span,ready=false,frame=0
 const canvas=renderer.domElement
 cam.up.set(0,0,1)
 cam.far=1600
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFSoftShadowMap
 renderer.shadowMap.autoUpdate=false
 scene.children.filter(o=>o.isLight).forEach(o=>scene.remove(o))
 const sun=new T.DirectionalLight(0xfff5ed,1.96)
 sun.position.set(-110,-250,490)
 sun.castShadow=true
 sun.shadow.mapSize.set(1536,1536)
 Object.assign(sun.shadow.camera,{left:-170,right:170,top:170,bottom:-170,near:10,far:900})
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.085;sun.shadow.bias=-.00009
 const rim=new T.DirectionalLight(0xffeee8,1.2);rim.position.set(180,120,230)
 scene.add(sun,rim,new T.HemisphereLight(0xfffaff,0xffeae7,1.61))
 function draw(){
 frame=0
 if(!ready)return
 const w=el.clientWidth,h=el.clientHeight
 if(!w||!h)return
 const a=w/h
 if(canvas.width!==Math.floor(w*renderer.getPixelRatio())||canvas.height!==Math.floor(h*renderer.getPixelRatio()))renderer.setSize(w,h,false)
 cam.position.set(500*Math.sin(yaw)*Math.cos(pitch),-500*Math.cos(yaw)*Math.cos(pitch),500*Math.sin(pitch))
 cam.lookAt(0,0,0)
 cam.updateMatrixWorld()
 const matrix=cam.matrixWorldInverse.elements
 const ext=k=>Math.abs(matrix[k])*span.x+Math.abs(matrix[k+4])*span.y+Math.abs(matrix[k+8])*span.z
 const size=id===3?Math.max(span.x/a,Math.cos(pitch)*span.z+Math.sin(pitch)*span.x):Math.max(ext(0)/a,ext(1))
 cam.top=size*(id===3?.508:.535);cam.bottom=-cam.top;cam.right=cam.top*a;cam.left=-cam.right
 cam.updateProjectionMatrix()
 renderer.render(scene,cam)
 }
 function request(){if(!frame)frame=requestAnimationFrame(draw)}
 function home(){[yaw,pitch]=start;request()}
 home();reset.onclick=home
 const panel=parents.querySelector('.showcase')
 const dialog=document.createElement('dialog')
 dialog.className='bigDisplay '+parents.classList[1]
 document.body.append(dialog)
 const holder=panel.parentElement
 enlarge.onclick=()=>{
 if(dialog.open){dialog.close();return}
 dialog.append(panel);enlarge.textContent='Close';dialog.showModal();el.focus();request()
 }
 dialog.onclose=()=>{holder.append(panel);enlarge.textContent='Enlarge';enlarge.focus({preventScroll:true});request()}
 el.onpointerdown=e=>{if(!e.isPrimary)return;el.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,yaw,pitch]}
 el.onpointermove=e=>{
 if(!drag||!e.isPrimary)return
 yaw=drag[2]-(e.clientX-drag[0])*.011
 pitch=Math.max(.04,Math.min(1.56,drag[3]+(e.clientY-drag[1])*.009));request()
 }
 el.onlostpointercapture=()=>drag=null
 el.onkeydown=e=>{
 if(e.key==='Home'){e.preventDefault();home();return}
 if(!e.key.startsWith('Arrow'))return
 e.preventDefault()
 yaw+=e.key==='ArrowRight'?.2:e.key==='ArrowLeft'?-.2:0
 pitch=Math.max(.04,Math.min(1.56,pitch+(e.key==='ArrowUp'?.12:e.key==='ArrowDown'?-.12:0)));request()
 }
 new ResizeObserver(request).observe(el)
 function load(){
 const script=document.createElement('script')
 script.src='./display-'+id+'.js'
 script.onload=()=>{
 const string=atob(window['factory'+id]);delete window['factory'+id]
 const packed=new Uint8Array(string.length)
 for(let i=0;i<string.length;i++)packed[i]=string.charCodeAt(i)
 const bytes=unzlibSync(packed),d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
 const p=new Float32Array(bytes.length/4),n=new Int8Array(p.length),c=new Float32Array(p.length)
 for(let i=0;i<p.length;i+=3)for(let k=0;k<3;k++){
 p[i+k]=d.getInt16(i*4+2*k,true)/100;n[i+k]=d.getInt8(i*4+6+k);c[i+k]=(bytes[i*4+9+k]/255)**2
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(n,3,true));g.setAttribute('color',new T.BufferAttribute(c,3))
 g.center();g.computeBoundingBox();span=g.boundingBox.getSize(new T.Vector3())
 const m=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.58}))
 m.castShadow=m.receiveShadow=true;model.add(m)
 const ground=new T.Mesh(new T.PlaneGeometry(760,760),new T.ShadowMaterial({opacity:.13,color:0x583027}))
 ground.position.z=-span.z/2-.07;ground.receiveShadow=true;scene.add(ground)
 renderer.shadowMap.needsUpdate=true;ready=true;request();script.remove()
 }
 script.onerror=()=>{parents.querySelector('.gesture').textContent='Preview unavailable';script.remove()}
 document.head.append(script)
 }
 const watcher=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){watcher.disconnect();load()}},{rootMargin:'650px'})
 watcher.observe(el)
}
