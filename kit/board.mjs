import fs from 'node:fs'
import path from 'node:path'
import {briefOK,requireThat as check} from './scene.mjs'
export function board(brief,out){
 briefOK(brief)
 const {subject=brief.prompt,detail,part,length=3,detailWidth=.6,center=[0,0,0]}=brief.design.board??{}
 check(typeof subject==='string'&&detail&&/^[A-Za-z][A-Za-z0-9_-]*$/.test(part??'')&&length>0&&detailWidth>0&&center.length===3&&center.every(Number.isFinite),'REFERENCE_INVALID','在 design.board 填写 subject、detail、part 与尺寸')
 check(out&&!fs.existsSync(out),'VERSION_EXISTS','请指定新的参考板目录')
 const prompt=[
 'Create a square orthographic model sheet of a single imaginary artifact. Pure white background. Four equal quadrants with generous blank margins. No shadows, frames, labels, text, scales, arrows, reflections on floor or divider lines.',
 subject,'Preserve '+brief.preserve.join(', ')+'.',
 'Top left precise side elevation, nose right. Top right exact dorsal plan, nose right. Bottom left end-on front elevation. Same object, proportions, markings and closed resting pose across views. Entire silhouette in each cell. Bottom right ONLY the isolated component in side elevation, enlarged: '+detail+'.',
 'Use dark readable edges and realistic richly textured materials. No perspective. Do not crop any part.'
 ].join(' ')
 const cell=(x,y)=>({file:'board.png',rect:[x*512,y*512,512,512],threshold:228})
 const template={length,views:{side:cell(0,0),top:cell(1,0),front:cell(0,1)},details:[{...cell(1,1),part,view:'side',center,width:detailWidth}]}
 fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'prompt.txt'),prompt)
 fs.writeFileSync(path.join(out,'views.template.json'),JSON.stringify(template,null,2))
 return {out,prompt,templateFor:'1024x1024',next:'核对实际像素、方向和姿态，修正裁剪框及局部中心后保存为 parts/views.json。'}
}
