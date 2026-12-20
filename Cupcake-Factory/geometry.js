import init from "../node_modules/manifold-3d/manifold.js";
import wasm from "../node_modules/manifold-3d/manifold.wasm";
import mountData from "./mount.bin";
import { contours } from "d3-contour";
const tau = Math.PI * 2;
const ready = init({ wasmBinary: wasm, locateFile: (f) => f }).then((lib) => {
  lib.setup();
  return lib;
});
function binary(data) {
  const a = data.buffer.slice(
    data.byteOffset,
    data.byteOffset + data.byteLength,
  );
  const [n] = new Uint32Array(a, 0, 2);
  return {
    vertProperties: new Float32Array(a, 8, 3 * n),
    triVerts: new Uint32Array(a, 8 + 12 * n),
    numProp: 3,
  };
}
function outline(shape, pts, pad) {
  const support = (x, y) =>
    Math.max(...pts.map(([a, b]) => x * a + y * b)) + pad;
  const X = support(1, 0),
    Y = support(0, 1);
  if (shape === "Round") {
    const r = Math.max(...pts.map((v) => Math.hypot(...v))) + pad;
    return (d) =>
      Array.from({ length: 192 }, (_, i) => [
        (r + d) * Math.cos((i * tau) / 192),
        (r + d) * Math.sin((i * tau) / 192),
      ]);
  }
  let corners,
    fillet = 2.5;
  if (shape === "Triangle" || shape === "Hexagon") {
    const k = shape === "Triangle" ? 3 : 6;
    fillet = pts.length === 1 ? 5 : Math.min(pad - 0.6, 12);
    const a0 = Math.PI / 2;
    const inner = Math.max(
      ...Array.from({ length: k }, (_, i) => {
        let a = a0 + ((i + 0.5) * tau) / k;
        return support(Math.cos(a), Math.sin(a));
      }),
    );
    const radius = (inner - fillet) / Math.cos(Math.PI / k);
    corners = Array.from({ length: k }, (_, i) => [
      radius * Math.cos(a0 + (i * tau) / k),
      radius * Math.sin(a0 + (i * tau) / k),
    ]);
  } else {
    const w = (shape === "Square" ? Math.max(X, Y) : X) - fillet,
      h = (shape === "Square" ? Math.max(X, Y) : Y) - fillet;
    corners = [
      [w, h],
      [-w, h],
      [-w, -h],
      [w, -h],
    ];
  }
  return (d) =>
    corners.flatMap(([x, y], i) => {
      const [px, py] = corners[(i + corners.length - 1) % corners.length];
      const start = Math.atan2(y - py, x - px) - Math.PI / 2;
      const count = Math.ceil(128 / corners.length);
      return Array.from({ length: count + 1 }, (_, j) => {
        let a = start + (j * tau) / (corners.length * count);
        return [x + (fillet + d) * Math.cos(a), y + (fillet + d) * Math.sin(a)];
      });
    });
}
function loft(rings, M, Mesh, closed = false) {
  const n = rings[0].length,
    verts = rings.flat(2),
    faces = [],
    end = verts.length / 3 - n;
  for (let j = 0; j < rings.length - (closed ? 0 : 1); j++) {
    const a = j * n,
      b = ((j + 1) % rings.length) * n;
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      faces.push(a + i, a + next, b + next, a + i, b + next, b + i);
    }
  }
  if (!closed)
    for (let i = 1; i < n - 1; i++)
      faces.push(0, i + 1, i, end, end + i, end + i + 1);
  return new M(
    new Mesh({
      numProp: 3,
      vertProperties: new Float32Array(verts),
      triVerts: new Uint32Array(faces),
    }),
  );
}
const boxProfile = [
  [3.9, 0],
  [4.4, 0.5],
  [4.4, 16.8],
  [2.8, 16.8],
  [2.8, 11.7],
  [1.6, 11.7],
  [1.6, 15.1],
  [0, 15.1],
  [0, 1.8],
];
const lidProfile = [
  [6.4, 0],
  [6.4, 1.6],
  [5, 1.6],
  [4.4, 2.2],
  [4.4, 13],
  [2.6, 13],
  [2.6, 17.4],
  [2.2, 17.8],
  [2, 17.8],
  [1.604, 15.8],
  [1.604, 12.8],
  [2.65, 11.75],
  [2.8, 11.4],
  [2.8, 1.6],
];


self.onmessage=async({data:s})=>{
try{
const {Manifold:M,Mesh,CrossSection:C}=await ready
const parts=[],places=[]
function add(name,m,pos=[0,0,0],rot=[0,0,0],kind='pink'){
if(m.status()!=='NoError'||m.decompose().length!==1)throw Error('Could not form '+name)
const a=m.getMesh()
parts.push({name,v:a.vertProperties,t:a.triVerts,pos,rot,kind})
}
if(s.box){
const socket=new M(new Mesh(binary(mountData)))
const pts=Array.from({length:s.rows*s.cols},(_,i)=>[(i%s.cols-(s.cols-1)/2)*35,(Math.floor(i/s.cols)-(s.rows-1)/2)*35])
for(let [x,y] of pts)places.push([x,y,0])
const profile=outline('Rectangle',pts,17.5)
function body(levels){return loft(levels.map(([d,z])=>profile(d).map(([x,y])=>[x,y,z])),M,Mesh)}
const all=m=>M.union(pts.map(([x,y])=>m.translate([x,y,0])))
let lower=body(boxProfile.slice(0,-1).concat([[0,12.35]]))
const recess=new C([[[0,1.8],[13.71,1.8],[13.71,6.35],[14.69,12.04],[15,12.36],[15,17],[0,17]]],'EvenOdd').revolve(144)
const base=lower.subtract(all(recess)).add(all(socket.translate([0,0,1.7]))).simplify(.0005)
const shell=body(lidProfile.map(([d,z])=>[d,z>=11.4?z+19.2:z]));const lid=s.windowed?shell.subtract(C.square([35*s.cols-24.8,35*s.rows-24.8],true).offset(12,'Round',2,144).extrude(4).translate([0,0 ,-1])).simplify(.0005):shell.simplify(.0005)

add('Box',base);add('Lid',lid,[0,0,49],[Math.PI,0,0],'lid')
}else{
const pi=Math.PI,cos=Math.cos,sin=Math.sin,at=(m,x,y,z)=>m.translate([x,y,z])
const block=(w,d,h,x,y,z)=>at(M.cube([w,d,h],true),x,y,z+h/2)
const poly=(a)=>new C([a],'EvenOdd')
const cyl=(r,h,z=0)=>at(M.cylinder(h,r,r,144),0,0,z)
const T=5;const side=[[5,5.4],[9,5.4],[9,.35],[18,.35],[18,5.4],[21,5.4]]
function cubic(b,c,d){
 let a=side.at(-1)
 for(let i=1;i<=22;i++){
 let u=i/22,v=1-u
 side.push([0,1].map(k=>a[k]*v**3+3*b[k]*v*v*u+3*c[k]*v*u*u+d[k]*u**3))
 }
}
cubic([19,11],[10.8,16],[10.8,26])
cubic([10.8,36],[18,46],[18,57.5])
cubic([18,62],[16,66],[12.4,68.4])
cubic([20,74],[21.5,78],[22.2,84])
function panel(handle,last){
 let q=[...side]
 if(!last&&handle)q.push([0,84]);else if(handle){
 q.push([10.45,84],[10.45,133])
 for(let i=1;i<=72;i++)q.push([10.45*cos(pi*i/72),133+10.45*sin(pi*i/72)])
 q.push([-10.45,84])
 }else if(!last)q.push([2.73,84],[2.73,44.45],[-2.73,44.45],[-2.73,84]);else q.push([10.5,84],[10.5,89.05],[5.0,89.05],[5.0,84],[2.73,84],[2.73,44.45],[-2.73,44.45],[-2.73,84],[-5.0,84],[-5.0,89.05],[-10.5,89.05],[-10.5,84])
 q.push(...side.slice().reverse().map(([x,y])=>[-x,y]))
 if(handle)q.push([-2.73,5.4],[-2.73,44.95],[2.73,44.95],[2.73,5.4])
 let p=poly(q)
 if(handle&&last)p=p.subtract(C.circle(6.6,120).translate([0,133]))
 return p.extrude(T)
}

const count=s.tiers.length
for(let j=0;j<count;j++){
const top=j===count-1,n=s.tiers[j],z=(s.foot?22:0)+84*j,r=s.radii[j],orbit=r-21.5
 let m=poly([[0,0],[r-.7,0],[r,.7],[r,5.7],[r-.3,6],[r-1.95,6],[r-1.95,5.4],[0,5.4]]).revolve(256)
 const well=poly([[0,2.6],[18.3,2.6],[18.3,5.1],[18.6,5.4],[18.6,7],[0,7]]).revolve(160)
 for(let i=0;i<n;i++){
 const a=2*pi*i/n-pi/2+(top?pi/n:0)
 const x=orbit*cos(a),y=orbit*sin(a)
 m=m.subtract(at(well,x,y,0))
 places.push([x,y,z+2.6])
 }
 for(let k of [-1,1]){
 if(!top)m=m.subtract(block(9.46,5.46,8,13.5*k,0,-1)).subtract(block(5.46,9.46,8,0,13.5*k,-1))
 else if(count>1)m=m.subtract(block(5.46,5.96,8,0,7.75*k,-1))
 }
 if(top)m=m.subtract(block(21.5,5.46,8,0,0,-1))

add('Tier-'+(j+1)+'-'+n+'-seats',m,[0,0,z],[0,0,0],'tray')
if(!top){
 const last=j===count-2
 add('Level-'+(j+1)+(last?'-handle':'-upright'),panel(true,last),[0,2.5,z],[pi/2,0,0])
 add('Level-'+(j+1)+'-cross',panel(false,last),[-2.5,0,z],[pi/2,0,pi/2])
}else if(count===1){
const h=poly([[-10.45,.35],[10.45,.35],...Array.from({length:73},(_,i)=>[10.45*cos(pi*i/72),49+10.45*sin(pi*i/72)])]).subtract(C.circle(6.6,120).translate([0,49])).extrude(5)
add('Handle',h,[0,2.5,z],[pi/2,0,0])
}
}
}
postMessage({parts,places})
}catch(e){postMessage({error:e.message||String(e)})}
}
