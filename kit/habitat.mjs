import {requireThat} from './scene.mjs'
const ok=(x,s)=>requireThat(x,'HABITAT_INVALID',s,4)
const id=s=>typeof s==='string'&&/^[A-Za-z][A-Za-z0-9_-]*$/.test(s)
export function habitat(spec){
 if(!spec)return
 const {setting,stimulus,cost,counterfactual,inputs,links}=spec
 ok([setting,stimulus,cost,counterfactual].every(x=>typeof x==='string'&&x.trim())&&inputs&&links?.length,'需要环境、刺激、代价、反事实、输入和映射')
 const values=Object.create(null)
 for(const {driver,key,range,part,rule,domain} of links){
   const v=inputs[driver]
   ok(id(key)&&!(key in values)&&id(driver)&&Number.isFinite(v)&&v>=0&&v<=1&&range?.length===2&&range.every(Number.isFinite)&&range[0]!==range[1]&&id(part)&&typeof rule==='string'&&['shape','motion'].includes(domain),'检查驱动参数 '+key)
   values[key]=range[0]*(1-v)+range[1]*v
 }
 for(const d of ['shape','motion'])ok(links.some(l=>l.domain===d),'至少关联一个 '+d)
 return {values,record:{...spec,values},check(parts,relations){
   for(const l of links)ok(parts.has(l.part)&&relations?.rules.some(r=>r.id===l.rule),'未找到关联部件或测量 '+l.key)
 }}
}
