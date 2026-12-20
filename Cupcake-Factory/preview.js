import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

const canvas = document.querySelector("#model"),
  stage = canvas.parentElement;
const renderer = new T.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 4000);
camera.up.set(0, 0, 1);
const controls = new OrbitControls(camera, canvas);
controls.minZoom = 0.38;
controls.maxZoom = 10;
const draw = () => renderer.render(scene, camera);
controls.addEventListener("change", draw);
const key = new T.DirectionalLight(0xfff3e3, 2.1);
key.position.set(-170, -220, 460);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { near: 1, far: 1200 });
key.shadow.normalBias = 0.08;
key.shadow.bias = -0.00015;
const rim = new T.DirectionalLight(0xffffff, 1.45);
rim.position.set(100, 200, 150);
scene.add(key, rim, new T.HemisphereLight(0xfffaf5, 0xf5dadd, 1.85));
const ground = new T.Mesh(
  new T.PlaneGeometry(1800, 1800),
  new T.ShadowMaterial({ opacity: 0.085, color: 0x48261e }),
);
ground.receiveShadow = true;
ground.position.z = -0.16;
scene.add(ground);
const group = new T.Group();
scene.add(group);
import cakes from './cakes.json'
import foot from './foot.bin'
import {STLLoader} from "three/addons/loaders/STLLoader.js"
import {STLExporter} from "three/addons/exporters/STLExporter.js"
const base=new STLLoader().parse(foot.slice().buffer)
function geometry(d){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(d.v,3));g.setIndex(Array.from(d.t))
 return g.toNonIndexed()
}
const bakery=cakes.map(geometry)
function shade(g,palette,heights=[]){
 const a=g.attributes.position,colors=new Float32Array(a.count*3),p=palette.map(c=>new T.Color(c))
 for(let i=0;i<a.count;i+=3){
 const z=(a.getZ(i)+a.getZ(i+1)+a.getZ(i+2))/3
 let k=heights.filter(h=>z>h+.001).length
 for(let j=0;j<3;j++)p[k].toArray(colors,3*(i+j))
 }
 g.setAttribute('color',new T.BufferAttribute(colors,3));g.computeVertexNormals()
 return g
}
const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.53})
function put(g,pos,rot=[0,0,0]){
 const o=new T.Mesh(g,material);o.position.set(...pos);o.rotation.set(...rot,'ZXY')
 o.receiveShadow=o.castShadow=true;group.add(o)
}
const icing=[['#d98a48','#fff3d7','#ed374b'],['#ac5c36','#642e24','#ffce7e'],['#df944c','#fff5ea','#5362af'],['#e29347','#ac78da'],['#ffbc76','#ffa96f','#fff5d9','#ffbe32'],['#844430','#dc945a','#fff2db']]
const cups=['#ef819c','#65bfd7','#73cbb1','#d4a3e3','#ffd276','#ff9686']
let span=200,center=new T.Vector3()
function fit(){
 const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return
 renderer.setSize(w,h,false)
 let l=span/2,aspect=w/h
 Object.assign(camera,{left:-l*Math.max(1,aspect),right:l*Math.max(1,aspect),top:l*Math.max(1,1/aspect),bottom:-l*Math.max(1,1/aspect)})
 camera.updateProjectionMatrix();draw()
}
new ResizeObserver(fit).observe(stage)
let boxMode=false
export function home(){
 camera.zoom=1;controls.target.copy(center)
 camera.position.copy(center).add(boxMode?new T.Vector3(125,-340,535):new T.Vector3(173,-420,185))
 controls.update();fit()
}
export function zoom(f){camera.zoom=Math.min(10,Math.max(.38,camera.zoom*f));fit()}
export const recipeAt=i=>[1,2,0,5,3,4,3,1,2,0][i%10]
export function preview(data,s,view,reset){
 for(const o of [...group.children]){o.geometry.dispose();group.remove(o)}
 const split=view==='split',colors=s.colors
 boxMode=s.box
 if(!s.box&&s.foot)put(shade(base.clone(),[colors.trim,colors.main],[2.4]),[0,0,0])
 for(const d of data.parts){
 const pos=d.pos.slice()
 if(s.box&&d.kind==='lid'&&view!=='full'&&!split)continue
 if(split){
 if(s.box){if(d.kind==='lid')pos[2]+=42}
 else{pos[2]+=(s.foot?16:0)+Math.round((pos[2]-(s.foot?22:0))/84)*40+(d.kind==='tray'?0:20)
 if(d.name.endsWith('cross'))pos[0]+=56}
 }
 const g=geometry(d)
 if(d.kind==='tray')shade(g,[colors.main,colors.trim],[5.4])
 else shade(g,[d.kind==='lid'?colors.lid:colors.main])
 put(g,pos,d.rot)
 }
 if(view==='full')data.places.forEach(([x,y,z],i)=>{
 const k=recipeAt(i)
 if(!s.box)put(shade(bakery[0].clone(),['#fff9ef']),[x,y,z])
 put(shade(bakery[2].clone(),[cups[k]]),[x,y,z+7.65])
 put(shade(bakery[3+k].clone(),icing[k],cakes[3+k].levels),[x,y,z+26.5])
 })
 const bounds=new T.Box3().setFromObject(group),dim=bounds.getSize(new T.Vector3())
 bounds.getCenter(center);span=Math.max(dim.x*(s.box?1.45:1.14),dim.y*1.15,dim.z+.34*dim.y)*(s.box?1.04:1.01)
 Object.assign(key.shadow.camera,{left:-span,right:span,top:span,bottom:-span});key.shadow.camera.updateProjectionMatrix();key.position.set(-170,-220,Math.max(460,dim.z+200))
 if(reset)home();else draw()
}
export function files(data,s){
 const files={}
 for(const d of data.parts){
 const g=geometry(d);g.computeBoundingBox();g.translate(0,0,-g.boundingBox.min.z)
 const stl=new STLExporter().parse(new T.Mesh(g,material),{binary:true})
 files[d.name+'.stl']=new Uint8Array(stl.buffer);g.dispose()
 }
 if(!s.box&&s.foot)files['Pedestal.stl']=foot
 return files
}

import {snapshot} from '../snapshot.js'
if(CAPTURE)window.savePreview=()=>snapshot(T,group)

export function thumbnails(){
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-24,24,24,-24,.1,400)
 cam.up.set(0,0,1);cam.position.set(28,-105,63);cam.lookAt(0,0,17)
 const key=new T.DirectionalLight(0xfff5df,2.1);key.position.set(-35,-65,80)
 scene.add(key,new T.HemisphereLight(0xfffaf5,0xe9b3a0,1.85))
 const rt=new T.WebGLRenderTarget(180,180,{samples:4})
 rt.texture.colorSpace=T.SRGBColorSpace
 const canvas=document.createElement('canvas');canvas.width=canvas.height=180
 const ctx=canvas.getContext('2d'),im=ctx.createImageData(180,180),pixels=new Uint8Array(180*180*4)
 renderer.setRenderTarget(rt)
 const images=cups.map((c,i)=>{
 const w=new T.Mesh(shade(bakery[2].clone(),[c]),material)
 const t=new T.Mesh(shade(bakery[i+3].clone(),icing[i],cakes[i+3].levels),material)
 t.position.z=18.85;scene.add(w,t);renderer.render(scene,cam)
 renderer.readRenderTargetPixels(rt,0,0,180,180,pixels)
 for(let y=0;y<180;y++)im.data.set(pixels.subarray(y*720,(y+1)*720),(179-y)*720)
 ctx.putImageData(im,0,0);scene.remove(w,t);w.geometry.dispose();t.geometry.dispose()
 return canvas.toDataURL()
 })
 renderer.setRenderTarget(null);rt.dispose();draw();return images
}
