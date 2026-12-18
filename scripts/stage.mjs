// Assemble a portable skill folder without bundling local caches or application data.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../',import.meta.url))
const out=path.resolve(process.argv[2]||'dist/genovate')
// Keep local configuration, working copies and generated output out of the portable skill.
const excluded=new Set(['node_modules','__pycache__','private','workspace','artifacts','dist','work','outputs','coverage','thumbs.db'])
function include(file){
 const name=path.basename(file).toLowerCase()
 if(name.startsWith('.')||excluded.has(name)||/\.(pem|key|pfx|p12|keytab|py[co]|log|tmp|part)$/.test(name))return false
 if(fs.lstatSync(file).isSymbolicLink())throw Error('Unexpected link: '+path.relative(root,file))
 return true
}
if(fs.existsSync(out))throw Error('Choose an unused output directory: '+out)
fs.mkdirSync(out,{recursive:true})
for(const name of ['SKILL.md','references','scripts/genovate.mjs','scripts/jobs.mjs','scripts/studio.mjs','scripts/collect-references.py','scripts/showcase.mjs','kit','examples','trial13/sonde','trial13/sonde-donor','trial13/daylight','trial13/daylight-donor','trial13/orbit','trial13/tabletop','trial13/field/ordinary','trial13/rain/ordinary','package.json','package-lock.json','THIRD-PARTY.txt','evals/smoke.mjs','evals/examples.mjs','evals/fabrication.mjs','evals/linux-m5.mjs','evals/layers.mjs','evals/workshop.mjs','evals/selection.mjs','evals/inheritance.mjs','evals/linux-studio.mjs','evals/detail-motion.mjs','evals/studio-boundary.mjs']){
 fs.cpSync(path.join(root,name),path.join(out,name),{recursive:true,filter:include})
}
console.log(out)
for(const file of ['evals/bake-identity93.mjs','evals/bake93.mjs','evals/geometry93.mjs','evals/geometry94.mjs','evals/motion93.mjs','evals/contracts93.mjs','THIRD_PARTY_NOTICES.md','evals/interactive.mjs','evals/observation.mjs','evals/surfaces.mjs','evals/retime.mjs','evals/geometry91.mjs'])fs.copyFileSync(path.join(root,file),path.join(out,file))
