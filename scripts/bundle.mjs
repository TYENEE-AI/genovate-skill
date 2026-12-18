// Optional deployment copy for high-latency shared filesystems. Keep authoring sources unchanged.
import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {build} from 'esbuild'
const source=process.argv[2]&&path.resolve(process.argv[2]),dest=process.argv[3]&&path.resolve(process.argv[3])
if(!source||!dest||fs.existsSync(dest)||dest.startsWith(source+path.sep)||fs.existsSync(path.join(source,'kit','cli.bundle.mjs')))throw Error('bundle.mjs UNPACKED_SKILL NEW_DIR')
const digest=x=>createHash('sha256').update(x).digest('hex')
const files=fs.readdirSync(source,{recursive:true}).filter(f=>!f.split(path.sep).includes('node_modules')).sort()
// Accept only a portable skill, never a working checkout or its local settings.
const roots=new Set(['SKILL.md','package.json','package-lock.json','THIRD-PARTY.txt','THIRD_PARTY_NOTICES.md','scripts','kit','examples','trial13','references','evals'])
const local=/^(?:\.|private$|workspace$|work$|artifacts$|outputs$|dist$|coverage$|__pycache__$|thumbs\.db$)|\.(?:pem|key|pfx|p12|keytab|py[co]|log|tmp|part)$/i
if(files.some(file=>{
 const parts=file.split(path.sep)
 return !roots.has(parts[0])||parts.some(p=>local.test(p))
}))throw Error('Use a clean deployment copy from scripts/stage.mjs as input')
const hashes={}
for(const f of files){
 const stat=fs.lstatSync(path.join(source,f))
 if(stat.isSymbolicLink())throw Error('Symlink in release: '+f)
 if(stat.isFile())hashes[f.replaceAll('\\','/')]=digest(fs.readFileSync(path.join(source,f)))
}
for(const k of ['SKILL.md','scripts/genovate.mjs','kit/page.mjs','kit/viewer/index.html','THIRD_PARTY_NOTICES.md','package-lock.json'])if(!hashes[k])throw Error('Missing '+k)
const bundled=await build({absWorkingDir:source,entryPoints:['scripts/genovate.mjs'],outfile:'kit/cli.bundle.mjs',format:'esm',platform:'node',packages:'external',target:'node22',bundle:true,write:false,metafile:true,legalComments:'inline'})
const inputs=Object.keys(bundled.metafile.inputs)
for(const f of inputs)if(!hashes[f])throw Error('Unregistered source '+f)
fs.mkdirSync(dest,{recursive:true})
for(const name of Object.keys(hashes)){
 const target=path.join(dest,name)
 fs.mkdirSync(path.dirname(target),{recursive:true})
 if(name!=='scripts/genovate.mjs')fs.copyFileSync(path.join(source,name),target,fs.constants.COPYFILE_EXCL)
}
const bytes=bundled.outputFiles[0].contents
fs.writeFileSync(path.join(dest,'kit/cli.bundle.mjs'),bytes,{flag:'wx'})
fs.writeFileSync(path.join(dest,'scripts/genovate.mjs'),"#!/usr/bin/env node\nimport '../kit/cli.bundle.mjs'\n",{mode:0o755,flag:'wx'})
fs.writeFileSync(path.join(dest,'bundle.json'),JSON.stringify({inputs,hashes,sha256:digest(bytes)},null,2))
console.log(JSON.stringify({files:Object.keys(hashes).length,modules:inputs.length,bytes:bytes.length,bundle:digest(bytes)}))
