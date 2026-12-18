import * as T from 'three'

// Keep procedural material coordinates in scene units. No extra framebuffer or image requests.
const noise=`
float hash2(vec2 p){
 vec3 a=fract(vec3(p.xyx)*.1031);
 a+=dot(a,a.yzx+33.33);
 return fract((a.x+a.y)*a.z);
}
float field(vec2 p){
 vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x),mix(hash2(i+vec2(0,1)),hash2(i+1.),f.x),f.y);
}
float fb(vec2 p){
 mat2 m=mat2(1.64,1.22,-1.22,1.64);
 return .53*field(p)+.27*field(m*p)+.13*field(m*m*p)+.07*field(m*m*m*p);
}
`
function finish(m,uniforms,paint,key){
 m.customProgramCacheKey=()=>key
 m.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,uniforms)
  shader.vertexShader='varying vec3 vSite;\n'+shader.vertexShader.replace('#include <worldpos_vertex>',`
   #include <worldpos_vertex>
   vec4 localSite=vec4(transformed,1.);
   #ifdef USE_INSTANCING
     localSite=instanceMatrix*localSite;
   #endif
   vSite=(modelMatrix*localSite).xyz/siteSpan;
  `)
  shader.vertexShader='uniform float siteSpan;\n'+shader.vertexShader
  shader.fragmentShader=`varying vec3 vSite; uniform float tide;uniform vec2 current;uniform float fine;uniform vec3 bergMask;uniform vec4 spotField;uniform vec3 shadeField;uniform vec3 padContact[12];\n`+noise+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+paint)
 }
}
import {fieldAt} from '../shared/field.mjs'
export function habitat({group,deck,ice,ridge,span,t,wet,cave,space,reduced,sea,cam}){
 const current=t.flow??[0,0,0]
 const berg=t.objects.find(o=>o.shape==='ice'&&o.dragAxis&&o.size)
 const u={bergMask:{value:new T.Vector3()},siteSpan:{value:span},tide:{value:0},current:{value:new T.Vector2(current[0],current[2]).divideScalar(span)},fine:{value:1}}
 let sky,contact
 if(space){
  deck.visible=false
  // A distant, direction-locked limb. Translation of the vessel cannot move the horizon.
  const material=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:u,
   vertexShader:`varying vec3 look; void main(){look=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}`,
   fragmentShader:`varying vec3 look;uniform float fine;`+noise+`
   void main(){
    vec3 d=normalize(look),axis=normalize(vec3(.06,-1.,-.03));
    float r=dot(d,axis)-.677;
    vec2 p=vec2(d.x*5.,sqrt(max(0.,r)) * 5.5+d.x*.9);
    float sun=smoothstep(-.5,.45,d.x+.35);
    float f=fb(p*2.7);
    float cloud=smoothstep(.39,.8,fb(p*3.8+f*3.6));
    if(fine>.5) cloud*=.55+.78*field(p*48.);
    vec3 night=mix(vec3(.001,.002,.008),vec3(.008,.018,.052),f);
    vec3 ocean=mix(vec3(.001,.012,.034),vec3(.006,.09,.245),sun);
    vec3 planet=mix(ocean,vec3(.22,.39,.55),cloud*sun)*(.32+.68*exp(-abs(r)*8.));
    vec3 col=mix(night,planet,smoothstep(-.001,.001,r));
    col+=vec3(.045,.29,.62)*exp(-abs(r)*65.)*(.19+.81*sun);
    col+=vec3(.38,.73,.98)*exp(-abs(r)*530.)*sun;
    gl_FragColor=vec4(col,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`})
  sky=new T.Mesh(new T.SphereGeometry(1,48,24),material);sky.renderOrder=-100
  sky.frustumCulled=false;group.add(sky)
 }else{
  if(wet||cave){
   deck.material.color.setHex(cave?0x453633:0x0c4050)
   const strata=`
    vec2 stone=vec2(vSite.x+.61*vSite.z,vSite.y-.08*vSite.x);
    float fold=fb(stone*6.);
    float ledge=stone.y*22.+sin(7.*stone.x)*.34+fold*2.8;
    float beds=.55+.45*field(vec2(3.*stone.x,ledge*2.));
    float edge=pow(max(.001,1.-abs(sin(ledge*3.14159))),6.);
    float chips=field(stone*212.);
    float mineral=pow(max(.001,1.-abs(cos(ledge*1.35+fold*12.))),9.);
    diffuseColor.rgb*=mix(vec3(.17,.115,.14),vec3(.95,.81,.65),beds)*(.43+.56*fold+.2*chips*fine);
    diffuseColor.rgb+=vec3(.23,.105,.025)*mineral*fine*(1.-fold);
    diffuseColor.rgb*=1.-.48*edge;
   `
   const glacier=`
    vec2 s=vec2(vSite.x+.57*vSite.z,vSite.y+.09*vSite.z);
    float a=fb(s*6.);
    float bed=19.*s.y+a*3.+sin(s.x*4.)*.63;
    float veil=field(vec2(3.*s.x,bed*2.3));
    float crack=abs(sin(10.*s.x+2.*s.y+fb(s*12.)*6.));
    float seam=pow(max(.001,1.-crack),38.);
    float sky=smoothstep(-.33,.47,vSite.y);
    diffuseColor.rgb*=mix(vec3(.054,.18,.32),vec3(.76,1.,1.),sky)*(.45+.56*veil+.37*a);
    diffuseColor.rgb+=vec3(.19,.52,.62)*seam*(.5+.5*sky)*fine;
    diffuseColor.rgb+=vec3(.46,.77,.83)*smoothstep(.87,.94,field(s*225.))*fine;
   `
   finish(ridge,u,cave?strata:glacier,cave?'karst-beds':'glacier-lip')
   finish(deck.material,u,cave?`
    vec2 p=vSite.xz;
    float bank=fb(p*5.);
    float ripple=cos(p.y*101.+p.x*17.+bank*17.+tide*.16);
    float mica=field(p*198.);
    float pool=smoothstep(.31,.76,bank);
    diffuseColor.rgb*=vec3(.39,.32,.31)*(.68+.32*pool+.26*mica*fine+.1*ripple);
    diffuseColor.rgb+=vec3(.021,.049,.041)*pool;
    diffuseColor.rgb+=vec3(.13,.077,.04)*pow(max(.0001,.5+.5*ripple),16.)*pool*fine;
   `:`
    vec2 p=vSite.xz-current*tide;
    float a=fb(p*5.);
    float w=tide*.35;
    vec2 q=p*29.+vec2(a*6.,a*3.);
    float strands=abs(sin(q.x+w+sin(q.y*.64))+sin(q.y-w*.63+sin(q.x*.73)));
    float caustic=pow(max(0.,1.-strands),6.)*mix(.45,1.,fine);
    float shafts=smoothstep(.28,.85,field(vec2(p.x*2.2+p.y*.9+w*.1,p.y*.2)));
    float mask=1.-.78*(1.-smoothstep(.0,max(.0001,bergMask.z),length((vSite.xz-bergMask.xy)*vec2(1.,.7))));
    shafts*=mask;caustic*=mask;
    diffuseColor.rgb*=.22+a*a*1.52+shafts*.45;
    diffuseColor.rgb+=vec3(.011,.095,.104)*caustic*(.18+shafts);
   `,cave?'silt-floor':'sea-floor')
   finish(ice,u,cave?strata:glacier,cave?'limestone':'ice-facets')
   const strip=new T.DirectionalLight(cave?0xffb766:0x8deaff,cave?2:1.5);strip.position.set(-3,2,-4);group.add(strip)
  }else if(t.irradiance){
   u.padContact={value:Array.from({length:12},()=>new T.Vector3(0,0,0))}
   u.spotField={value:new T.Vector4()}
   u.shadeField={value:new T.Vector3()}
   deck.material.color.setHex(0x9d8f89)
   finish(deck.material,u,`
    vec2 p=vSite.xz;
    float beds=fb(p*4.+.14*fb(p*11.));
    float fissure=abs(fb(p*9.+beds*.22)-.46);
    float shade=.0;
    for(int i=0;i<12;i++){
     vec2 v=p-padContact[i].xy;
     shade+=padContact[i].z/(1.+pow(dot(v,v)*3100.,1.8));
    }
    float seams=abs(fract(9.*beds+field(p*18.)*.31)-.5);
    float rim=smoothstep(.43,.5,seams)*fine;
    diffuseColor.rgb*=vec3(.67,.65,.76)*(.64+beds*.6+.21*rim+.14*field(p*122.)*fine);
    diffuseColor.rgb*=1.-.27*(1.-smoothstep(.004,.017,fissure))*fine;
    float d=distance(p,spotField.xy)/max(spotField.z,.001);
    vec2 local=p-shadeField.xy;
    float shadow=exp(-130.*local.x*local.x-15.*local.y*local.y)*shadeField.z;
    float sun=(1.-smoothstep(.0,1.,d))*(1.-shadow);
    diffuseColor.rgb+=vec3(.73,.36,.057)*(sun+.15*exp(-abs(d-1.)*55.));
    diffuseColor.rgb*=1.-.76*min(shade,1.);
   `,'irradiance')
   const edge=new T.DirectionalLight(0xffcf8a,.75);edge.position.set(-4,2,1);group.add(edge)
  }else if(t.landscape?.kind==='basin'||t.world==='veranda'||t.world==='tabletop'){
   const salt=t.landscape?.kind==='basin'
   finish(deck.material,u,salt?`
    vec2 p=vSite.xz;float sand=fb(p*6.);
    float ridges=sin(p.y*167.+sand*12.+p.x*27.);
    diffuseColor.rgb*=.61+.51*sand+.065*ridges*fine;
    diffuseColor.rgb+=vec3(.08,.057,.02)*field(p*175.)*fine;
   `:`
    vec2 p=vSite.xz;
    diffuseColor.rgb*=.72+.26*fb(p*vec2(6.,48.)+tide*.08);
   `,'floor-'+(salt?'salt':'coast'))
  }
  contact=new T.Mesh(new T.PlaneGeometry(span,span),new T.ShaderMaterial({
   transparent:true,depthWrite:false,vertexShader:`varying vec2 v;void main(){ v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
   fragmentShader:`varying vec2 v; void main(){vec2 p=(v-.5)*2.;float r=dot(p,p);gl_FragColor=vec4(.016,.037,.044,.45*exp(-5.*r)+.17*exp(-16.*r));}`
  }))
  if(t.terrain)contact.visible=false
  contact.rotation.x=-Math.PI/2;contact.position.y=sea+span*.002
  contact.scale.set(wet?1.24:.99,wet?.58:.55,1);group.add(contact)
 }
 return (s,quality)=>{
  const f=fieldAt(t,s,new T.Vector3(...s.position))
  u.current.value.set(f.x/span,f.z/span)
  u.tide.value=reduced?0:s.tick/60;u.fine.value=quality>0?0:1
  if(t.irradiance){
   const a=t.irradiance,p=s.objects[a.source]
   u.padContact.value.forEach((v,i)=>{
    const foot=s.result.feet?.[i]
    if(!foot)v.z=0
    else v.set(foot[0]/span,foot[2]/span,s.result.swing?.includes(i)?.31:1)
   })
   u.spotField.value.set(p[0]/span,p[2]/span,a.radius/span,0)
   u.shadeField.value.set(s.position[0]/span,s.position[2]/span,t.surfaces?.length?0:s.input[a.shutters]??0)
  }
  if(berg){const [x,,z]=s.objects[berg.id];u.bergMask.value.set(x/span,z/span,Math.max(berg.size[0],berg.size[2])*.75/span)}
  if(sky)sky.position.copy(cam.position)
  if(contact){contact.position.x=s.position[0];contact.position.z=s.position[2]}
 }
}

export function dockDetail(holder,radius){
 const metal=new T.MeshStandardMaterial({color:0x627891,metalness:.75,roughness:.29})
 const hoop=new T.Mesh(new T.TorusGeometry(radius*1.09,radius*.048,8,64),metal)
 hoop.rotation.y=Math.PI/2;holder.add(hoop)
 const pad=new T.InstancedMesh(new T.BoxGeometry(.14*radius,.11*radius,.19*radius),metal,16)
 const a=new T.Object3D()
 for(let i=0;i<16;i++){
  const t=i*Math.PI/8
  a.position.set(0,radius*1.045*Math.cos(t),radius*1.045*Math.sin(t))
  a.rotation.x=t;a.updateMatrix();pad.setMatrixAt(i,a.matrix)
 }
 holder.add(pad)
}
