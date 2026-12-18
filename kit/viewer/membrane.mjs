// Review the last gesture by its actual sampled poses. Scrubbing never advances the live controller.
export function membrane(g,root){
 const node=root.getObjectByName(g.runoff.skin)
 if(!node?.geometry?.index)return
 const geo=node.geometry,full=geo.index,xyz=geo.attributes.position,keep=[]
 // Expose the front sector while leaving the skinned edge and the drains in place.
 for(let i=0;i<full.count;i+=3){
  const a=full.getX(i)
  if(xyz.getZ(a)<Math.abs(xyz.getX(a))*.3)keep.push(a,full.getX(i+1),full.getX(i+2))
 }
 const box=document.createElement('div'),button=document.createElement('button'),review=document.createElement('button'),slider=document.createElement('input')
 box.id='rainTools';button.id='liftSkin';review.id='rainReview'
 slider.type='range';slider.min=0;slider.step=1;slider.id='rainTime';slider.ariaLabel='回看刚才的雨膜形变'
 slider.hidden=true;review.hidden=true
 let tape=[],peeled=false
 let exposed
 const skin=on=>{
  peeled=on
  if(on){geo.setIndex(exposed??keep);exposed=geo.index}
  else geo.setIndex(full)
  button.textContent=on?'覆回雨膜':'剥开雨膜'
  button.setAttribute('aria-pressed',String(on))
 }
 skin(false)
 button.onclick=()=>skin(!peeled)
 const rewind=on=>{
  slider.hidden=!on
  review.textContent=on?'返回现场':'回看手势'
  slider.max=tape.length-1;slider.value=0
  if(on)slider.focus()
 }
 review.onclick=()=>rewind(slider.hidden)
 box.append(button,review,slider);document.body.append(box)
 function reset(){skin(false);rewind(false);tape=[];review.hidden=true}
 reset()
 return {
  reset,interrupt(){if(!slider.hidden)rewind(false)},
  snapshot:()=>({tape:tape.slice(),peeled,index:slider.hidden?null:Number(slider.value)}),
  restore(saved){reset();if(saved){tape=saved.tape.slice();skin(saved.peeled);rewind(saved.index!=null);slider.value=saved.index??0;review.hidden=tape.length<2}},
  get reading(){return !slider.hidden},
  sample(sim){
   if(!slider.hidden)return tape[+slider.value]
   const v=sim.state.v,last=tape.at(-1)?.v
   if(!last||Object.keys(v).some(k=>Math.abs(v[k]-last[k])>.0001)){
    tape.push(sim.snapshot());if(tape.length>360)tape.shift()
    review.hidden=tape.length<2
   }
  }
 }
}
