import {ShaderChunk} from 'three'
// UV1 contains distances on new stock sheets. Older materials keep their own UV conventions.
export function grain(material){
 if(!material.normalMap||!material.userData.finishRole||material.userData.originalUv1)return
 const brushed=material.userData.finishRole==='milled'
 material.customProgramCacheKey=()=>brushed?'grain-linear-v2':'grain-cross-v2'
 material.onBeforeCompile=shader=>{
  shader.vertexShader=`#ifndef USE_UV1
   attribute vec2 uv1;
   #endif
   varying vec2 detailUv;
  `+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n detailUv=uv1;')
  const normal=ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;',`
   mapN.xy*=normalScale;
   vec2 uvD=detailUv*vec2(`+(brushed?'6.,46.':'22.,19.')+`);
   float gain=1.-smoothstep(.18,.53,max(fwidth(uvD.x),fwidth(uvD.y)));
   vec3 dN=normalize(vec3(.022*gain*sin(6.283*uvD.x+sin(3.*uvD.y)),.032*gain*cos(6.283*uvD.y+sin(2.*uvD.x)),1.));
   vec3 basis=normalize(mapN)+vec3(0.,0.,1.);
   vec3 extra=dN*vec3(-1.,-1.,1.);
   mapN=normalize(basis*dot(basis,extra)/max(.001,basis.z)-extra);
  `)
  shader.fragmentShader='varying vec2 detailUv;\n'+shader.fragmentShader.replace('#include <normal_fragment_maps>',normal)
 }
}
