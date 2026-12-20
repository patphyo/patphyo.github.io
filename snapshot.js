import {zlibSync} from 'fflate'
export function snapshot(T,group){
 group.updateMatrixWorld(true)
 const chunks=[]
 for(const o of group.children){
 const g=(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()).applyMatrix4(o.matrixWorld)
 const {position:p,normal:n,color:c}=g.attributes
 const bytes=new Uint8Array(p.count*12)
 const v=new DataView(bytes.buffer)
 for(let i=0;i<p.count;i++){
 for(let k=0;k<3;k++){
 v.setInt16(i*12+k*2,Math.round(p.array[i*3+k]*100),true)
 v.setInt8(i*12+6+k,Math.round(n.array[i*3+k]*127))
 let value=c?c.array[i*3+k]:o.material.color.getComponent?.(k)??o.material.color.toArray()[k]
 v.setUint8(i*12+9+k,Math.round(Math.sqrt(value)*255))
 }}
 chunks.push(bytes)
 }
 const raw=new Uint8Array(chunks.reduce((a,c)=>a+c.length,0))
 let pos=0;for(const c of chunks){raw.set(c,pos);pos+=c.length}
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([zlibSync(raw,{level:7})]));a.download='display.bin';a.click()
}
