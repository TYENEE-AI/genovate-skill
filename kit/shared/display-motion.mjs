// Read the same tracks in the planner and in the browser. Never integrate deltas.
export function displayMotion(root,clip,names){
 const targets=new Set(names),curves=[]
 for(const track of clip.tracks){
  const [name,property]=track.name.split('.')
  if(!targets.has(name)||!['position','quaternion','scale'].includes(property))continue
  const object=root.getObjectByName(name)
  if(!object)continue
  curves.push({name,value:object[property],sample:track.createInterpolant()})
 }
 let saved
 return {
  complete:names.length>0&&names.every(k=>curves.some(o=>o.name===k)),
  apply(time){
   if(!saved)saved=curves.map(x=>x.value.clone())
   for(const {value,sample} of curves)value.fromArray(sample.evaluate(time))
   root.updateMatrixWorld(true)
  },
  restore(){
   if(!saved)return
   curves.forEach(({value},i)=>value.copy(saved[i]));saved=null
   root.updateMatrixWorld(true)
  }
 }
}
