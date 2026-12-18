import * as T from 'three'
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js'
// One sample per idle frame. Direct MSAA for moving subjects. No history reprojection.
export function imaging(renderer,scene,cam,orbit,task,root,t,reduced,read,play,wake){
 let capture,off=false,nowMode='operate',memo='',since=0,n=0,frame,sum
 const size=new T.Vector2(),right=new T.Vector3(),up=new T.Vector3()
 const eligible=renderer.extensions.has('EXT_color_buffer_float')
 const uni={water:{value:0},image:{value:null},depthMap:{value:null},pixel:{value:new T.Vector2()},weight:{value:1},range:{value:new T.Vector2()},ao:{value:.24}}
 const vertexShader='varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }'
 const add=new FullScreenQuad(new T.ShaderMaterial({vertexShader,uniforms:uni,depthWrite:false,depthTest:false,
  transparent:true,blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
  fragmentShader:`varying vec2 v;uniform sampler2D image,depthMap;uniform vec2 pixel,range;uniform float weight,ao,water;
   float z(vec2 p){float d=texture2D(depthMap,p).x;return range.x*range.y/(range.y-d*(range.y-range.x));}
   void main(){
    vec3 c=texture2D(image,v).rgb;float d=z(v),o=0.;
    for(int i=0;i<4;i++){
     float a=float(i)*.785398;
     vec2 h=vec2(cos(a),sin(a))*pixel*(3.+float(i));
     float l=(d-z(v+h))/d,r=(d-z(v-h))/d;
     o+=smoothstep(.0015,.008,min(l+r,max(l,r)))*(1.-smoothstep(.01,.036,max(abs(l),abs(r))));
    }
    if(water>0.){
     vec3 trans=exp(-vec3(.53,.19,.095)*clamp(d*water-.68,0.,2.));
     c=c*trans+vec3(.006,.076,.12)*(1.-trans);
    }
    gl_FragColor=vec4(c*(1.-ao*.25*o),weight);
   }`}))
 const out=new FullScreenQuad(new T.ShaderMaterial({vertexShader,uniforms:uni,depthTest:false,depthWrite:false,
  fragmentShader:`varying vec2 v; uniform sampler2D image;
   void main(){
    gl_FragColor=vec4(texture2D(image,v).rgb,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`}))
 function reset(){frame?.dispose();sum?.dispose();frame=sum=null;memo='';n=0}
 function stop(){
  if(!capture)return
  const {eye,target,playing,zoom}=capture;capture=null
  cam.position.copy(eye);orbit.target.copy(target);cam.zoom=zoom;cam.updateProjectionMatrix();orbit.update()
  document.getElementById('endLens')?.remove();play(playing);wake();reset()
 }
 function start(){
  if(!task.active||capture||task.recording)return
  const focus=root.getObjectByName(t.interaction?.node)
  capture={eye:cam.position.clone(),target:orbit.target.clone(),zoom:cam.zoom,start:performance.now(),playing:read().playing,at:focus?.getWorldPosition(new T.Vector3())??orbit.target.clone()}
  play(false)
  const b=document.createElement('button');b.id='endLens';b.textContent='退出取景  ×'
  b.style.cssText='position:fixed;left:50%;transform:translateX(-50%);top:14%;z-index:60;min-height:44px;background:#141923;color:white;padding:0 18px'
  b.onclick=stop;document.body.append(b);b.focus();wake()
 }
 const listener=e=>{if(capture&&(e.type!=='blur'||e.target===window)&&(e.type==='keydown'?e.key==='Escape':e.target?.id!=='endLens'))stop()}
 const events=['pointerdown','wheel','keydown','blur','resize']
 events.forEach(e=>window.addEventListener(e,listener,true))
 function direct(){renderer.render(scene,cam)}
 function shot(now,busy,stamp){
  if(capture){
   const {eye,target,at,zoom,start}=capture
   let k=reduced?1:Math.min(1,(now-start)/1800)
   k=k*k*(3-2*k)
   orbit.target.lerpVectors(target,at,k*.73)
   cam.position.copy(eye).sub(target).applyAxisAngle(up.set(0,1,0),k*.29).multiplyScalar(1-.28*k).add(orbit.target)
   cam.zoom=zoom*(1+.19*k);cam.updateProjectionMatrix();orbit.update()
   if(k<1){busy=true;wake()}
  }
  renderer.getDrawingBufferSize(size)
  const {x:w,y:h}=size
  const id=[stamp,w,h,...cam.matrixWorld.elements,...cam.projectionMatrix.elements].map(x=>typeof x==='number'?x.toFixed(6):x).join(',')
  if(busy||id!==memo){n=0;since=now;memo=id}
  nowMode=capture?'showcase':busy||now-since<480?'operate':'observe'
  const samples=capture?12:4
  if(off||busy||nowMode==='operate'||!eligible||w*h>3500000||task.world.quality>0&&!capture){
   if(n)reset()
   direct();return
  }
  if(n>=samples)return
  const pos=cam.position.clone(),projection=cam.projectionMatrix.clone(),prev=renderer.autoClear
  try{
   if(!frame||w!==frame.width||h!==frame.height){
    reset();memo=id
    frame=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(w,h)})
    sum=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthBuffer:false})
   }
   const a=(n+.5)*2.399963,r=Math.sqrt((n+.5)/samples)
   const d=orbit.target.distanceTo(pos),lens=capture?d*.005*r:0
   const x=Math.cos(a)*lens,y=Math.sin(a)*lens,p=cam.projectionMatrix.elements
   cam.position.addScaledVector(right.setFromMatrixColumn(cam.matrixWorld,0),x).addScaledVector(up.setFromMatrixColumn(cam.matrixWorld,1),y)
   p[8]+=Math.cos(a)*r/w-x*p[0]/d;p[9]+=Math.sin(a)*r/h-y*p[5]/d
   cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
   renderer.setRenderTarget(frame);direct()
   uni.image.value=frame.texture;uni.depthMap.value=frame.depthTexture
   uni.range.value.set(cam.near,cam.far);uni.pixel.value.set(1/w,1/h);uni.weight.value=1/(1+n)
   uni.water.value=t.medium==='water'?1/Math.max(d,.001):0
   uni.ao.value=t.medium==='water'?.06:t.lighting?.contact??.24
   renderer.setRenderTarget(sum);renderer.autoClear=false
   if(!n)renderer.clear()
   add.render(renderer)
   uni.image.value=sum.texture;renderer.setRenderTarget(null);out.render(renderer)
   n++;if(n<samples)wake()
  }catch(e){off=true;reset();console.warn('静帧采样不可用，保持直接绘制',e)}
  finally{
   renderer.setRenderTarget(null);renderer.autoClear=prev
   cam.position.copy(pos);cam.projectionMatrix.copy(projection);cam.projectionMatrixInverse.copy(projection).invert();cam.updateMatrixWorld()
  }
  if(off)direct()
 }
 return {start,stop,shot,reset,get mode(){return nowMode},get samples(){return n},get capturing(){return !!capture},
  dispose(){events.forEach(e=>window.removeEventListener(e,listener,true));stop();reset();for(const q of [add,out]){q.material.dispose();q.dispose()}}}
}
