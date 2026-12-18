// This function is serialized into a standalone file. Keep all UI state local.
function client(data){
 const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
 const {cards,parents,shown}=data
 let frame=data.cover,selected=[],timer,diff=false,revision=0
 const titles={hero:'斜视',side:'侧面',front:'正面',top:'俯视'}
 const describe=p=>(titles[p.view]??p.view)+' · '+p.t.toFixed(2)+' 秒'
 const say=t=>$('#notice').textContent=t
 const compareWith=document.createElement('select')
 compareWith.setAttribute('aria-label','轮廓对照基准')
 compareWith.add(new Option('对照亲本',''))
 shown.forEach((id,i)=>compareWith.add(new Option('对照 '+(i+1)+' 号',id)))
 compareWith.hidden=true
 compareWith.onchange=()=>show(frame)
 const boxes=cards.flatMap(c=>c.metrics.views.map(v=>v.bounds??[0,0,1,1]))
 const bounds=boxes.reduce((a,b)=>a.map((v,i)=>i<2?Math.min(v,b[i]):Math.max(v,b[i])))
 const extent=Math.max(bounds[2]-bounds[0],bounds[3]-bounds[1])
 const scale=Math.min(2.5,.96/extent)
 for(const el of all('.model')){
   const frame=document.createElement('div')
   frame.className='crop';el.replaceWith(frame);frame.append(el)
   el.style.transform='scale('+scale+') translate('+(1-bounds[0]-bounds[2])*50+'%,'+(1-bounds[1]-bounds[3])*50+'%)'
 }
 function pixels(img){
   const canvas=document.createElement('canvas')
   canvas.width=img.naturalWidth;canvas.height=img.naturalHeight
   const ctx=canvas.getContext('2d')
   ctx.drawImage(img,0,0)
   return {canvas,ctx,pix:ctx.getImageData(0,0,canvas.width,canvas.height)}
 }
 async function emphasize(ticket){
   const images=all('.model')
   try{await Promise.all(images.map(x=>x.decode()))}catch{return}
   if(revision!==ticket||!diff)return
   const bases=images.map(x=>pixels(x).pix.data)
   for(let i=parents.length;i<images.length;i++){
     const img=images[i],{canvas,ctx,pix}=pixels(img),buf=pix.data
     if(cards[i].id===compareWith.value)continue
     const ref=bases[compareWith.value?cards.findIndex(c=>c.id===compareWith.value):Math.max(0,parents.indexOf(cards[i].parents[0]))]
     for(let j=0;j<buf.length;j+=4){
       if(buf[j+3]&&!ref[j+3])buf.set([99,255,185,255],j)
       else if(!buf[j+3]&&ref[j+3])buf.set([255,132,84,255],j)
       else if(buf[j+3])buf[j+3]=130
     }
     ctx.putImageData(pix,0,0)
     canvas.className='difference';canvas.style.transform=img.style.transform
     img.style.visibility='hidden';img.parentNode.append(canvas)
   }
 }
 function show(i){
   revision++
   all('.difference').forEach(x=>x.remove())
   frame=Number(i)
   all('.model').forEach((img,k)=>{
     img.style.visibility='visible'
     const p=cards[k].pictures[frame]
     img.src='data:image/png;base64,'+p.png
     img.alt=cards[k].title+'，'+describe(p)
   })
   $('#phase').value=frame
   $('#at').textContent=describe(cards[0].pictures[frame])
   all('.stamp').forEach((el,j)=>el.setAttribute('aria-pressed',j===frame))
   if(diff)emphasize(revision)
 }
 const difference=document.createElement('button')
 difference.textContent='对比轮廓'
 difference.setAttribute('aria-pressed','false')
 difference.onclick=()=>{
   diff=!diff;difference.setAttribute('aria-pressed',diff)
   compareWith.hidden=!diff
   difference.textContent=diff?'恢复原图':'对比轮廓'
   say(diff?'薄荷绿为新增轮廓，橙色为退去部分。只对比同一时刻的剪影。':'可直接告诉 Agent 编号，或下载选择文件。')
   show(frame)
 }
 $('#stamps').parentNode.append(difference,compareWith)
 $('#stamps').parentNode.ontoggle=e=>document.body.classList.toggle('compare',e.target.open)
 function stop(){clearInterval(timer);timer=null;$('#play').textContent='播放对比'}
 $('#phase').oninput=e=>{stop();show(e.target.value)}
 $('#play').onclick=()=>{if(timer)return stop()
   $('#play').textContent='停在这里'
   timer=setInterval(()=>show((frame+1)%cards[0].pictures.length),1050)
 }
 cards[0].pictures.forEach((p,i)=>{
   const el=document.createElement('button');el.className='stamp'
   el.textContent=(i===0||p.clip!==cards[0].pictures[i-1].clip||p.view!==cards[0].pictures[i-1].view?p.clip+' · '+titles[p.view]+'  ':'')+Number(p.t.toFixed(2))+' s'
   el.onclick=()=>{stop();show(i)};$('#stamps').append(el)
 })
 function sync(){
   const list=selected.map(id=>parents.includes(id)?'当前稿 '+(parents.indexOf(id)+1):(shown.indexOf(id)+1)+' 号')
   all('.piece').forEach((el,i)=>el.setAttribute('aria-pressed',selected.includes(cards[i].id)))
   $('#chosen').textContent=list.length?'已选 '+list.join(' 和 '):'点选喜欢的作品'
   $('#next').disabled=!list.length
   $('#finish').disabled=list.length!==1
 }
 function toggle(i){
   const id=cards[i].id
   if(selected.includes(id))selected=selected.filter(x=>x!==id)
   else if(selected.length>=2)say('最多沿两件继续。再点一次已选作品即可取消。')
   else selected.push(id)
   sync()
 }
 all('.piece').forEach((el,i)=>el.onclick=()=>toggle(i))
 document.onkeydown=e=>{
   if(e.metaKey||e.ctrlKey||e.altKey||e.target.matches('textarea,input'))return
   const j=Number(e.key)-1
   if(j>=0&&j<shown.length)all('.piece')[parents.length+j].focus()
 }
 function send(action){
   const d={schema:'genovate.feedback/1',run:data.run,branch:data.branch,generation:data.generation,batch:data.batch,
     shown,decisionId:crypto.randomUUID(),by:'user',action,selected:['back','reroll'].includes(action)?[]:selected,note:$('#note').value.trim()}
   const a=document.createElement('a')
   a.download='genovate-'+action+'-'+d.decisionId.slice(0,6)+'.json'
   a.href=URL.createObjectURL(new Blob([JSON.stringify(d,null,2)],{type:'application/json'}))
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
   say('选择文件已生成。交给 Agent 后'+({back:'回到上一轮',reroll:'换一组',continue:'生成下一代',finish:'导出这件作品'})[action]+'。')
 }
 all('[data-action]').forEach(el=>el.onclick=()=>send(el.dataset.action))
 show(frame);sync()
}
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
function pathChart(cards,n){
 return (cards[n].metrics.traces??[]).map(({clip,view,part},index)=>{
 const points=cards.map(c=>c.metrics.traces[index].points)
 const diff=[0,1,2].map(j=>Math.max(...points.slice(1).flatMap(series=>series.map((v,i)=>Math.abs(v[j]-points[0][i][j]))),0))
 if(Math.max(...diff)<1e-5)return ''
 const axis=diff.indexOf(Math.max(...diff)),a=points.flat().map(v=>v[axis])
 const min=Math.min(...a),max=Math.max(...a)
 if(max-min<1e-6)return ''
 const curve=i=>points[i].map((p,j)=>(5+140*j/(points[i].length-1))+','+(32-28*(p[axis]-min)/(max-min))).join(' ')
 const ref=Math.max(0,cards.findIndex(x=>x.id===cards[n].parents?.[0]))
 return '<span class="curve" title="'+esc(part+' · '+view)+'"><span>'+esc(clip)+' · '+'XYZ'[axis]+' 位移</span><svg viewBox="0 0 150 36" aria-label="虚线为亲本，实线为本件"><polyline points="'+curve(ref)+'" stroke="#888" stroke-dasharray="3 3"/><polyline points="'+curve(n)+'" stroke="currentColor"/></svg></span>'
 }).join('')
}
export function choicePage(data){
 const {parents,cards,stats,request,labels}=data
 const locks=[...request.preserve??[],...(request.locks??[]).map(x=>x.path)].map(k=>labels[k]??k)
 if(request.behaviorOnly)for(const card of cards.slice(parents.length)){
   const ref=cards.find(x=>x.id===card.parents?.[0])
   const a=card.metrics.traces?.[0],b=ref?.metrics.traces?.[0]
   if(!a||!b)continue
   const motion=a.points.map((v,i)=>Math.hypot(...v.map((x,j)=>x-b.points[i][j])))
   if(Math.max(...motion)<1e-5)continue
   const t=card.pictures[motion.indexOf(Math.max(...motion))].t
   const e=card.metrics.events?.filter(([s])=>s<=t).at(-1)
   card.description='身体已锁定 · '+t.toFixed(2)+' 秒'+(e?' · '+e[1]:'')+'，对照轨迹'
 }
 const titleFor=c=>{
   const changes=(c.operations??[]).filter(x=>x.label&&typeof x.to==='number'&&typeof x.from==='number')
   if(!changes.length||request.behaviorOnly)return c.title
   return changes.slice(0,2).map(x=>x.label+(x.to>x.from?'增加':'减小')).join(' · ')+(changes.length>2?' 等':'')
 }
 const pieces=cards.map((c,i)=>{
   const current=i<parents.length,tag=current?'当前稿':String(i+1-parents.length).padStart(2,'0')
   const changes=(c.operations??[]).filter(x=>x.label&&typeof x.to==='number').map(x=>x.label+' '+Number(x.from.toFixed(3))+' → '+Number(x.to.toFixed(3))).join(' · ')
   return '<button class="piece" aria-pressed="false"><span class="tag">'+tag+'</span><span class="code">'+esc(c.id)+'</span><img class="model" alt=""><strong>'+esc(current?c.title:(c.trial?.depth==='trial'?'已试建 · ':'预览 · ')+titleFor(c))+'</strong><span class="copy">'+esc(current?c.description:c.description.replace('末帧比亲本','末帧比原稿').replace(/^对照亲本看.*，留意/,'播放时留意'))+'</span>'+
    (c.fabric?'<img class="cloth" alt="局部材质样本" src="data:image/png;base64,'+c.fabric+'">':'')+
    pathChart(cards,i)+(c.metrics.relayTimes.length?'<span class="beats" aria-label="接力时刻">'+c.metrics.relayTimes.map(t=>'<i style="left:'+Math.min(99,100*t/c.metrics.duration)+'%"></i>').join('')+'</span>':'')+
    (!current?'<small>'+esc(changes)+' · 来自 '+esc(c.parents[0])+'</small>':'')+'</button>'
 })
 const json=JSON.stringify(data).replaceAll('<','\\u003c')
 return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Genovate · 第 ${data.generation} 代</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#121a20;color:#f4f2e6;font:15px/1.55 system-ui,"Microsoft YaHei",sans-serif;--mint:#aff1cb}main{max-width:1250px;margin:auto;padding:34px 4% 180px}
header,.line,.controls,.curve{display:flex;align-items:center;gap:14px;flex-wrap:wrap}header,.line,.curve{justify-content:space-between}
header,.code,.kicker,small{font:12px/1.5 ui-monospace,Consolas,monospace;letter-spacing:1px;color:#a9c0c4}header{letter-spacing:2px;color:var(--mint);border-bottom:1px solid #34444d;padding-bottom:20px}
h1{font-size:clamp(24px,4vw,40px);letter-spacing:-1px;margin:24px 0 4px}p{margin:5px 0 14px;color:#c5d2d5}button,input{font:inherit;color:inherit}button{cursor:pointer;border:1px solid #48606a;background:#1b282f;border-radius:10px;padding:9px 15px}button:disabled{opacity:.43;cursor:default}button:not(:disabled):hover{border-color:var(--mint)}button:focus-visible,input:focus-visible{outline:3px solid #ffbc66;outline-offset:2px}
.controls{margin:16px 0}.controls button{font-size:13px}.stamp{font-size:12px;padding:6px 10px;margin:0 4px 6px 0}.stamp[aria-pressed=true],#next{color:#13251f;background:var(--mint)}
#phase{min-width:115px;flex:1;accent-color:var(--mint)}#at{color:var(--mint);font-variant-numeric:tabular-nums}
.board{display:grid;grid-template-columns:minmax(200px,26%) 1fr;align-items:start;gap:18px;margin-top:14px}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
aside{position:sticky;top:15px;display:grid;gap:12px}.piece{position:relative;display:flex;flex-direction:column;text-align:left;width:100%;overflow:hidden;padding:16px;background:linear-gradient(145deg,#23333a,#18232b 72%);border:2px solid #2e4049;border-radius:18px}
.piece[aria-pressed=true]{border-color:var(--mint);background:#203932}.piece[aria-pressed=true] .tag:after{content:"　✓ 已选";font-size:14px}.tag{position:absolute;top:14px;left:16px;color:var(--mint);font:bold 20px system-ui}.code{position:absolute;top:18px;right:16px}.model{width:100%;height:clamp(205px,25vh,310px);object-fit:contain;margin:9px 0}.cloth{width:46px;border-radius:9px;position:absolute;top:50px;right:16px}
strong{font-size:17px}.copy{color:#c0d0d2;font-size:14px;margin:4px 0 8px}.curve{font-size:12px;width:100%;color:#a2dfc5}.curve svg{width:55%;height:36px;fill:none;stroke-width:1.8}.beats{margin:7px 0 13px;position:relative;width:100%;height:2px;background:#52666d}.beats i{display:block;background:#ffcc95;height:10px;width:2px;top:-4px;position:absolute}
footer{position:fixed;bottom:0;left:0;right:0;background:#111b21f7;border-top:1px solid #354b52;padding:14px 4% 16px;z-index:3}.dock{max-width:1150px;margin:auto}.dock button{font-size:14px}.dock input{background:transparent;border:0;border-bottom:1px solid #61777f;max-width:210px;padding:6px}.line{gap:8px}#notice{font-size:13px;margin:9px 0 0}#chosen{color:var(--mint)}
@media(max-width:760px){main{padding:18px 14px 240px}.board,.grid{grid-template-columns:1fr}aside{position:static;display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr))}aside .model{height:135px}aside .copy{display:none}footer{padding:10px 14px}.dock button{padding:9px 10px}.dock input{max-width:150px}.controls{gap:9px}.tag{font-size:16px}#at{font-size:13px}.grid{gap:12px}button{scroll-margin-bottom:215px}#notice{font-size:12px}}
.crop{position:relative;overflow:hidden;width:100%;display:grid;place-items:center;margin:14px auto 9px}.model{width:min(100%,clamp(225px,28vh,335px));height:auto;aspect-ratio:1;margin:0}.tag,.code{z-index:1}.cloth{position:static;align-self:flex-end;margin:0 0 4px}
.difference{position:absolute;height:100%;aspect-ratio:1;pointer-events:none}.controls button[aria-pressed=true]{color:var(--mint);border-color:var(--mint)}select{padding:9px;border-radius:8px;color:#b8ead2;background:#17262c;border:1px solid #69847d}
body{min-height:100dvh;display:flex;flex-direction:column}main{width:100%;padding-bottom:30px}footer{position:static;margin-top:auto}.board{align-items:start}
@media(min-width:1000px){main{padding-top:20px}header{padding-bottom:11px}h1{font-size:30px;margin:12px 0 0}.controls{margin:9px 0}.piece{padding:12px}.crop{margin:8px auto}.model{width:min(100%,clamp(178px,22vh,270px))}.cloth{position:absolute;top:auto;bottom:10px;width:33px}.piece small{padding-right:30px}.copy{margin:3px 0;font-size:13px}.line{justify-content:center;gap:22px}}
@media(max-width:760px){aside .model{height:auto;width:min(100%,160px)}.crop{margin-top:26px}.dock button{min-height:44px}main{padding-bottom:18px}}
summary{cursor:pointer;color:#9dcabd;font-size:14px;padding:8px 0}.dock [hidden]{display:none}@media(min-width:761px){.grid:has(> :nth-child(3):last-child){grid-template-columns:repeat(3,minmax(0,1fr))}}
body:not(.compare) .piece :is(.code,.curve,small,.beats){display:none} .line button:disabled{opacity:.45} .piece:focus-visible{outline:3px solid #9befcd} body:not(.compare) .piece .copy{margin:8px 0} @media(max-width:760px){.dock .line{gap:7px}.dock #note{min-width:0}.dock #notice{font-size:12px}}
</style><main><header><b>GENOVATE　 /　 EVOLVE</b><span>第 ${data.generation} 代　·　${esc(data.branch==='main'?'主线':data.branch)}　/　${data.batch+1}</span></header>
<h1>想沿哪一件继续？</h1><p>选择一件，或让两件分别延续。点已选作品可取消。${locks.length?'本轮保留'+esc(locks.join('、'))+'。':''}</p>
<div class="controls"><button id="play">播放对比</button><input aria-label="选择实际关键帧" type="range" id="phase" min="0" max="${cards[0].pictures.length-1}" step="1"><span id="at"></span></div><details><summary>查看细节、轨迹与参数</summary><div id="stamps"></div></details>
${stats.reason?'<p>'+esc(stats.reason==='BUDGET_REACHED'?'已达到本轮计算预算。':'近似或不符合要求的变体已移除。')+'本轮有 '+stats.shown+' 件新作品，可以换一组或保留当前稿。'+(!stats.shown?esc(stats.rejections.find(x=>!['REPEATED','NO_VISIBLE_CHANGE'].includes(x.code))?.why):'')+'</p>':''}
<div class="board"><aside>${pieces.slice(0,parents.length).join('')}</aside><section class="grid">${pieces.slice(parents.length).join('')}</section></div>
</main><footer><div class="dock"><div class="line"><span id="chosen" aria-live="polite"></span><input id="note" maxlength="500" aria-label="给 Agent 的备注" placeholder="还想怎么改？例如保留开口"><button data-action="back" ${data.back?'':'hidden'}>上一轮</button><button data-action="reroll">换一组</button><button data-action="finish" id="finish">就用这件</button><button id="next" data-action="continue">选好，继续</button></div><p id="notice" aria-live="polite">可以直接回复“第二件，开口别变”。也可下载选择文件交给 Agent 继续。</p></div></footer><script>(${client.toString()})(${json})</script></html>`
}
