import * as T from 'three'
import {skyLight} from './geology.mjs'
// Location lights belong to the task. Shadow map bounds stay fixed in world space.
export function locationLight({scene,renderer,group,root,studio,center,span,t}){
 const a=t.lighting
 if(!a)return
 const direction=new T.Vector3(...(t.sun??t.irradiance?.direction??a.direction??[-1,.54,.65])).normalize()
 const palette=t.radiance??a.sky??[0x625751,0x9fbaca,0xffedda]
 const sky=skyLight(palette,direction.toArray())
 const key=new T.DirectionalLight(a.color??0xffefd9,a.strength??3.9)
 const bounce=new T.HemisphereLight(a.fill??palette[1],a.ground??palette[0],a.bounce??.48)
 const aim=new T.Vector3(...(a.at??center.toArray())),r=(a.radius??.76)*span
 key.target.position.copy(aim)
 key.position.copy(aim).addScaledVector(direction,3*span)
 group.add(bounce,key,key.target)
 key.castShadow=true
 const sh=key.shadow
 Object.assign(sh.camera,{left:-r,right:r,top:r,bottom:-r,near:.03*span,far:7*span})
 sh.camera.updateProjectionMatrix()
 sh.bias=-.00015;sh.normalBias=.0007*span;sh.mapSize.setScalar(1536)
 const was=scene.environmentIntensity,exposure=renderer.toneMappingExposure
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFSoftShadowMap
 root.traverse(o=>{if(o.isMesh&&!o.material.transparent)o.castShadow=o.receiveShadow=true})
 group.traverse(o=>{
  if(o.isMesh&&o.receiveShadow&&!o.material.transparent){
   o.geometry.computeBoundingSphere()
   o.castShadow=o.geometry.boundingSphere.radius<span*4
  }
 })
 let old
 return {sky,show(on){
  if(on){
   old=studio.visible;studio.visible=false;scene.environmentIntensity=a.reflection??.47
   renderer.toneMappingExposure=a.exposure??1.03
  }else{
   studio.visible=old;scene.environmentIntensity=was;renderer.toneMappingExposure=exposure
  }
 },quality(q){
  const size=q>0?768:1536
  if(sh.mapSize.x!==size){sh.map?.dispose();sh.map=null;sh.mapSize.setScalar(size);sh.needsUpdate=true}
 },dispose(){key.dispose()}}
}

