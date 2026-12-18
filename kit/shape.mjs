import * as T from 'three'

// A rectangular UV domain can describe a curved membrane, a shell or a turned profile.
export function sheet(cols,rows,point){
  const xyz=[],uv=[],indices=[]
  for(let y=0;y<=rows;y++)for(let x=0;x<=cols;x++){
    const u=x/cols,v=y/rows
    xyz.push(...point(u,v));uv.push(u,v)
    if(x<cols&&y<rows){
      const i=y*(cols+1)+x,j=i+cols+1
      indices.push(i,i+1,j,j,i+1,j+1)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices);g.computeVertexNormals()
  return g
}
// A phrase is sampled in seconds. Duplicate values create a real hold.
export function phrase(...points){
  if(!points.length||points.some(([s,x],i)=>!Number.isFinite(x+s)||(i&&s<=points[i-1][0])))
    throw Error('phrase 需要按秒递增的 [时间,数值]。')
  return t=>{
    if(t<=points[0][0])return points[0][1]
    for(let i=1;i<points.length;i++){
      const [end,b]=points[i]
      if(t>end)continue
      const [start,a]=points[i-1],u=(t-start)/(end-start)
      return a+(b-a)*u*u*(3-2*u)
    }
    return points.at(-1)[1]
  }
}
