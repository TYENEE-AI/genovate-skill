import {keyed,randDir,prog} from '../vendor/teardown/curves.mjs'
export {prog,randDir}
export function curve(keys,ease){
 const size=Array.isArray(keys?.[0]?.[1])?keys[0][1].length:0
 if(!keys?.length||!keys.every(([t,v],i)=>Number.isFinite(t)&&(!i||t>keys[i-1][0])&&(size?Array.isArray(v)&&v.length===size&&v.every(Number.isFinite):Number.isFinite(v))))
  throw Object.assign(Error('关键帧时间应递增，数值维数应一致。'),{code:'CURVE_INVALID'})
 return t=>keyed(keys,t,ease)
}
