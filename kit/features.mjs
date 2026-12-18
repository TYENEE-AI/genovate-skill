// Per-build rollout controls. Keep verified source, recorded actions and GLB intact.
const known=['semantics','structure','live','handles','layers','guide','form93','finish93','inspection93','review93','global95','body95','schedule96','design96','appearance96','variation96','motion96','showcase96','edit10','dynamic10','breed10']
export function flags(){
 const off=(process.env.GENOVATE_DISABLE??'').split(',').map(x=>x.trim()).filter(Boolean)
 for(const k of off)if(!known.includes(k))throw Object.assign(Error('未知功能开关 '+k),{code:'USAGE',exit:2})
 if(off.includes('semantics'))off.push('structure','live','handles','layers','guide')
 if(off.includes('layers'))off.push('inspection93','global95')
 if(off.includes('live'))off.push('handles')
 return Object.fromEntries(known.map(k=>[k,!off.includes(k)]))
}
export function requireStructure(){
 if(!flags().structure)throw Object.assign(Error('本次部署关闭了结构编辑，原始工程和已烘焙动作可正常读取。'),{code:'FEATURE_DISABLED',exit:2})
}
