import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
const $=s=>document.querySelector(s),main=$('main'),range=$('input'),toggle=$('#play'),mode=$('select')
const {cards,span,center,view}=JSON.parse($('#data').textContent)
const longest=Math.max(...cards.map(x=>x.d))
let playing=false,u=0,epoch=0,renderer,last=0
const camera=new T.OrthographicCamera(-span/2,span/2,span/2,-span/2,.01,span*10)
camera.position.fromArray(({side:[0,0,1],front:[1,0,0],top:[0,1,0]})[view]??[.34,.16,1]).normalize().multiplyScalar(span*3).add(new T.Vector3(...center))
if(view==='top')camera.up.set(0,0,-1)
camera.lookAt(...center)
const pause=()=>{playing=false;toggle.textContent='播放'}
const failed=()=>{pause();epoch++;renderer?.domElement.remove();$('#note').textContent='无法播放 3D。这里保留真实静帧，请返回选择页逐帧查看。';for(const x of cards){x.img.hidden=false;x.tile.hidden=false};main.className='';document.querySelectorAll('button,input,select').forEach(x=>x.disabled=true)}
for(const x of cards){
 const tile=x.tile=document.createElement('article'),b=x.btn=document.createElement('button')
 x.img=new Image();x.img.src='data:image/png;base64,'+x.image;b.textContent=x.name
 tile.append(x.img,b);main.append(tile)
 b.onclick=()=>load(x).catch(failed)
}
async function unpack(text){
 const bytes=Uint8Array.from(atob(text),ch=>ch.charCodeAt(0))
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
 return new GLTFLoader().parseAsync(await new Response(stream).arrayBuffer(),'')
}
async function load(target){
 pause()
 const id=++epoch
 const set=target?[target]:cards
 for(const x of set){
   if(!x.ready)x.ready=unpack(x.glb).then(g=>{
     x.scene=g.scene;x.mix=new T.AnimationMixer(g.scene)
     x.anim=x.mix.clipAction(g.animations[0]);x.anim.setLoop(T.LoopOnce,1);x.anim.clampWhenFinished=true;x.anim.play()
     x.scene.add(new T.HemisphereLight(0xfff8ee,0xd3e0ed,1.85))
     const sun=new T.DirectionalLight(0xffffff,2.2);sun.position.set(3,4,5);x.scene.add(sun)
   })
   await x.ready
   if(id!==epoch)return
 }
 main.classList.toggle('solo',!!target)
 for(const x of cards){x.tile.hidden=!set.includes(x);x.img.hidden=true;x.btn.setAttribute('aria-pressed',String(x===target))}
 resize()
}
function render(){
 if(!renderer)return
 renderer.setScissorTest(false);renderer.clear();renderer.setScissorTest(true)
 const area=main.getBoundingClientRect()
 for(const x of cards){
   if(x.tile.hidden||!x.anim)continue
   const t=mode.selectedIndex?x.d*u:Math.min(x.d,u*longest)
   x.anim.paused=false;x.mix.setTime(t)
   const r=x.tile.getBoundingClientRect(),s=Math.min(r.width,r.height)
   const left=r.x-area.x+(r.width-s)/2,bottom=area.bottom-r.bottom+(r.height-s)/2
   renderer.setScissor(left,bottom,s,s);renderer.setViewport(left,bottom,s,s)
   renderer.render(x.scene,camera);x.tile.dataset.time=t.toFixed(4)
 }
 $('output').textContent=mode.selectedIndex?Math.round(100*u)+'%':(u*longest).toFixed(2)+' s'
}
function resize(){renderer.setSize(main.clientWidth,main.clientHeight);render()}
function loop(now){
 if(playing){u=Math.min(1,u+Math.min(.1,(now-last)/1000)/longest);range.value=u*1000;render();if(u===1)pause()}
 last=now;requestAnimationFrame(loop)
}
try{
 renderer=new T.WebGLRenderer({alpha:true,antialias:true})
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.4));main.append(renderer.domElement)
 renderer.domElement.addEventListener('webglcontextlost',failed)
 toggle.onclick=()=>{if(playing)return pause();if(u===1)u=0;playing=true;toggle.textContent='暂停'}
 range.onpointerdown=pause;range.oninput=()=>{pause();u=+range.value/1000;render()}
 mode.onchange=render;$('#all').onclick=()=>load(null).catch(failed)
 addEventListener('resize',resize);document.addEventListener('visibilitychange',pause)
 load(cards.find(x=>!x.name.startsWith('亲本'))??cards[0]).catch(failed)
 requestAnimationFrame(loop)
}catch{failed()}
