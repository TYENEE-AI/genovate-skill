// Local, once per topic. Sample actual changes, not time since a click.
export function guideState(t){
 const cfg=t.presentation?.guide
 const target=t.objects.find(o=>o.id===(cfg?.target??t.interaction?.target??t.target)&&o.dragAxis)
 const feedback=t.interaction?.feedback
 const watched=cfg?.input??t.responses?.find(r=>r.input===feedback?.input)?.input??t.responses?.[0]?.input
 const read=s=>watched&&Number.isFinite(s.input?.[watched])?s.input[watched]:s.result.response
 const enabled=t.responds&&!!target
 const prompt=enabled?cfg?.gesture??t.interaction?.hint??t.hint:null
 let armed=false,start,blocked=false,seen=false
 return {
  prompt:playing=>prompt&&[!playing?'先点播放':'',prompt,cfg?.observe].filter(Boolean).join(' · '),
  change(e,s){
   if(!enabled)return
   if(e.op==='grab'&&e.object!==target.id&&!t.interaction?.contour?.includes(e.object))armed=false
   if(e.op==='grab'&&e.object===target.id||e.op==='set'&&!armed&&e.channel===t.interaction?.channel){
    start={id:(s.action?.id??0)+1,tick:s.tick,wake:s.result.wake??0,response:read(s)??0,progress:s.result.progress,object:s.objects[target.id]?.slice(),margin:s.result.margin}
    armed=true
   }
   if(e.op==='release'&&start&&e.object===target.id&&start.object?.every((v,i)=>v===s.objects[target.id][i]))armed=false
  },
  reset(){armed=false;blocked=false;start=null},
  assess(s){
   if(!armed||!start||s.tick<=start.tick||Object.keys(s.owned).length)return
   const r=s.result,m=s.action
   if(s.tick-start.tick>600){armed=false;return}
   if(m&&(m.object!==target.id||m.id!==start.id||Math.abs(m.delta)<.002))return
   if(s.status==='blocked'||r.impassable){
    if(!blocked){blocked=true;return {kind:'blocked',text:r.reason??cfg?.blocked??'受阻了，试着把目标往回移一点'}}
    return
   }
   if(blocked){blocked=false;return {kind:'clear'}}
   const on=cfg?.outcome
   const ok=on==='handoffHeld'?r.progress>.94&&r.response<.38&&!r.touch:
    on==='wake'?r.wake>.08&&r.localFlow?.length&&Math.abs(r.wake-start.wake)>.025:
    on==='shift'?m?.ack?.id===start.id&&m.ack.tick<=s.tick&&m.ack.side===Math.sign(m.delta):
    on==='advance'?r.progress>start.progress+.025:
    on==='placed'?r.placed: on==='locked'?r.locked:
    on==='responded'?read(s)-start.response>.04&&read(s)>=(cfg?.threshold??.12):false
   if(!ok||!cfg?.success)return
   const once=!seen
   seen=true;armed=false
   return {kind:'result',text:on==='shift'?((m.delta>0?'右':'左')+'侧支脚正在分担偏载'):cfg.success,once,action:m?.id}
  }
 }
}
