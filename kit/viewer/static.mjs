import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
const $=id=>document.getElementById(id)
async function init(){
 const canvas=document.querySelector('canvas'),renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
 const {scene:root}=await new GLTFLoader().parseAsync(Uint8Array.from(atob($('model').textContent),c=>c.charCodeAt(0)).buffer,'')
 const info=JSON.parse($('meta').textContent)
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(36,1,.01,1000),orbit=new OrbitControls(cam,canvas)
 scene.add(root,new T.HemisphereLight(0xf2faff,0xe9cdaf,2))
 const key=new T.DirectionalLight(0xfff8ef,2.4);key.position.set(4,7,5);scene.add(key)
 const box=new T.Box3().setFromObject(root),d=box.getSize(new T.Vector3()).length()
 box.getCenter(orbit.target);cam.position.copy(orbit.target).addScaledVector(new T.Vector3(1,.7,1.4),d)
 cam.near=d/100;cam.far=25*d;orbit.update()
 const groups=new Map(),index=new Map()
 root.traverse(o=>{
  if(o===root)return
  const item=info.groups[groups.size]
  groups.set(item.name,o);index.set(o,item.name)
  for(const k of ['part','fixed'])$(k).add(new Option(item.label+' · '+item.name,item.name))
 })
 const single=info.groups.filter(g=>g.mesh).length<2
 $('tools').hidden=single
 if(!single){
  const choices=info.groups.filter(x=>x.mesh)
  $('fixed').value=choices[0].name;$('part').value=choices[1].name
 }
 const status=s=>$('status').textContent=s
 const base=()=>status(single?'单一网格 · 可整体旋转查看。局部动作需先分组或重建。':'点击模型选择可动件和固定件，或在菜单中选择分组。')
 base()
 function resize(){
  const w=canvas.parentElement.clientWidth,h=canvas.parentElement.clientHeight
  renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()
 }
 new ResizeObserver(resize).observe(canvas.parentElement);resize()
 const joint=new T.Group(),markers=new T.Group(),ray=new T.Raycaster()
 scene.add(joint,markers)
 let picked=[],selecting=false,part,original,axis,down,slot='part'
 function reset(){
  if(part){joint.rotation.set(0,0,0);joint.position.copy(picked[0]);joint.updateMatrixWorld(true);original.attach(part);part=null}
  for(const dot of markers.children){dot.geometry.dispose();dot.material.dispose()}
  markers.clear();picked=[];selecting=false;$('test').value=0;$('test').disabled=$('save').disabled=true;base()
 }
 const range=()=>+$('range').value*($('mode').value==='rotate'?Math.PI/180:1)
 function preview(){
  if(!part)return
  const u=+$('test').value/100*range()
  joint.position.copy(picked[0]);joint.quaternion.identity()
  if($('mode').value==='rotate')joint.quaternion.setFromAxisAngle(axis,u)
  else joint.position.addScaledVector(axis,u)
 }
 $('test').oninput=$('range').oninput=preview
 $('mode').onchange=()=>{
  reset();const slide=$('mode').value==='slide';$('amount').textContent=slide?'行程（米）':'行程（度）';$('range').value=slide?d*.2:90
 }
 $('part').onchange=$('fixed').onchange=$('reset').onclick=reset
 const guide=['点击枢轴起点','点击轴线上第二点，确定正向','点击远离轴线的抓点']
 $('pick').onclick=()=>{
  reset()
  for(let o=groups.get($('fixed').value);o;o=o.parent)if(o===groups.get($('part').value))return status('固定件不能位于可动件中，请重新选择。')
  selecting=true;status(guide[0])
 }
 canvas.addEventListener('pointerdown',e=>down=[e.clientX,e.clientY])
 canvas.addEventListener('pointerup',e=>{
  if(single||!down||Math.hypot(down[0]-e.clientX,down[1]-e.clientY)>4)return
  const r=canvas.getBoundingClientRect()
  ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},cam)
  const hit=ray.intersectObjects([root,joint],true)[0]
  if(!hit)return
  if(!selecting){
   if(part)return
   $(slot).value=index.get(hit.object);slot=slot==='part'?'fixed':'part'
   status('已选择 '+index.get(hit.object)+'，下一次点击可选'+(slot==='fixed'?'固定件':'可动件'));return
  }
  const pos=hit.point
  if(picked.length===1){
   axis=pos.clone().sub(picked[0]);if(axis.length()<1e-6)return status('两点重合，请重选第二点');axis.normalize()
  }
  if(picked.length===2&&$('mode').value==='rotate'&&pos.clone().sub(picked[0]).cross(axis).length()<1e-5)return status('请选取偏离轴线的抓点')
  picked.push(pos)
  const marker=new T.Mesh(new T.SphereGeometry(.012*d,16,10),new T.MeshBasicMaterial({color:picked.length===3?0x099588:0xec601c}))
  marker.position.copy(pos);markers.add(marker)
  if(picked.length<3)return status(guide[picked.length])
  selecting=false;part=groups.get($('part').value);original=part.parent;joint.position.copy(picked[0]);joint.attach(part)
  $('test').disabled=$('save').disabled=false;status('拖开度预览。反向运动请用负行程。')
 })
 $('save').onclick=()=>{
  if(!part||!range())return
  const [pivot,through,grip]=picked.map(p=>p.toArray())
  const data={part:$('part').value,fixed:$('fixed').value,mode:$('mode').value,pivot,through,grip,range:range()}
  const a=document.createElement('a');a.download='binding.json';a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
  status('绑定已下载。与原 GLB 一同交给 Agent 构建可续作副本。')
 }
 renderer.setAnimationLoop(()=>renderer.render(scene,cam))
}
init().catch(e=>$('status').textContent=e.message)
