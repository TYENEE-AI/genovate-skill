// Offline contact sheet. State only touches this page. Selecting never changes a project.
export function gallery(data){
 return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Genovate · 选择方向</title><style>
*{box-sizing:border-box}body{margin:0;background:#10181c;color:#eaf3ef;font:15px/1.65 system-ui,"Microsoft Yahei",sans-serif}
main{max-width:1260px;margin:auto;padding:36px 5% 80px}header,.tools,.actions,.modes{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
header{justify-content:space-between;border-bottom:1px solid #374649;padding-bottom:18px;color:#9dd5c9;font-size:12px;letter-spacing:.17em}
h1{font-size:clamp(26px,4vw,44px);font-weight:550;letter-spacing:.02em;line-height:1.24;margin:34px 0 12px}
h2{font-size:18px;margin:0}p{margin:8px 0;color:#b9cbc9}button,input{font:inherit}button{border:1px solid #495c60;color:#d6e7e3;padding:7px 16px;background:transparent;border-radius:24px;cursor:pointer}
button:focus-visible,input:focus-visible{outline:3px solid #ffce76}button[aria-pressed=true],button:hover,button.primary{color:#132825;background:#a9e5d1;border-color:#a9e5d1}
.tools{margin:24px 0 18px;justify-content:space-between}.grid{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr))}
article{display:flex;flex-direction:column;border-radius:18px;background:#1b272c;overflow:hidden;border:1px solid #354247}
article.chosen{border-color:#9aedce;box-shadow:inset 0 0 0 1px #9aedce}.strip{display:flex;align-items:center;gap:4px;height:34px;margin:6px 0}.strip i{height:8px;flex:1;border-radius:3px;background:#627478}.strip i.active{background:#ffd7a3}.swatch{width:42px;height:42px;border-radius:7px;float:right;margin-left:8px}.copy{padding:16px 20px;flex:1;display:flex;flex-direction:column}
.plate{position:relative;display:grid;place-items:center;background:radial-gradient(ellipse at 50% 60%,#30454b,#172329);border-radius:0;border:0;width:100%;padding:0}
.plate:hover{background:#24393f}.plate img{max-width:100%;width:310px;aspect-ratio:1}.tag,.time{position:absolute;color:#aed8cd;top:14px;left:18px;font:12px ui-monospace,monospace}.time{left:auto;right:18px}
small{font-size:13px;color:#efbd8a}.copy button{margin-top:auto;align-self:flex-start}.copy p{font-size:14px}summary{cursor:pointer}details{margin-bottom:16px;color:#b0c7c3;font-size:13px}
footer{border-top:1px solid #374649;margin-top:24px;padding-top:16px}input{padding:9px 14px;color:white;background:#1b272c;border:1px solid #526663;border-radius:10px;min-width:0;flex:1}
#feedback{color:#ace2cd}dialog{padding:0;border:1px solid #526663;border-radius:20px;background:#172329;color:white;max-width:95vw}dialog img{max-width:85vw;width:min(72vh,650px);display:block}dialog button{margin:12px}
@media(max-width:640px){main{padding-top:18px}button{padding:6px 12px}h1{margin-top:22px}.plate img{width:245px}.actions input{flex-basis:100%}}
</style><main><header><b>GENOVATE　/　STUDIO</b><span id="mode"></span></header>
<h1 id="title"></h1><p id="intent"></p><p id="hint"></p>
<div class="tools"><div class="modes" id="phases"></div><div class="modes" id="views"></div></div>
<div id="timeline" hidden><label>对齐各自的动作进度　<output id="percent">50%</output><input id="scrub" style="width:100%;accent-color:#a9e5d1" type="range" min="0" max="100" value="50"></label><p>亮起的短条代表已转过触发角度的部件。上方按钮单独切换三张姿态图。</p></div>
<section class="grid" id="cards"></section>
<footer><div role="status" aria-live="polite" id="feedback">选一件继续，或留下想调整的地方。原稿会保留。</div>
<p>这里是同尺度的造型小样。材质、细部和完整动作以正式 GLB 为准。</p>
<div class="actions"><input id="note" maxlength="320" placeholder="例如：喜欢第二件的空隙，节奏再慢一点" aria-label="修改意见">
<button id="back">都不要，回到原稿</button><button id="save" class="primary">保存我的选择</button></div>
<p id="next">此页离线运行。把选择文件交给 Agent，或直接告诉它编号和想保留的地方。</p>
<details><summary>查看筛选记录</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere" id="log"></pre></details></footer></main>
<dialog id="zoom"><img alt="放大查看"><button>关闭</button></dialog>
<script>
const data=${JSON.stringify(data).replaceAll('<','\\u003c')}, $=id=>document.getElementById(id)
const make=(tag,text,parent)=>{const e=document.createElement(tag);e.textContent=text;parent.append(e);return e}
$('mode').textContent=({concept:'CREATE',evolve:'EVOLVE',breed:'BREED'})[data.mode]+'  /  '+(data.cards.length-1-(data.mode==='breed'?1:0))+' 个方向'
$('title').textContent={concept:'先选一个轮廓',evolve:'沿着喜欢的地方继续',breed:'看看它继承了什么'}[data.mode]
$('intent').textContent=data.intent
$('hint').textContent=data.hint
$('log').textContent=JSON.stringify(data.log,null,2)
let phase=2,view='hero',pick=null
const rows=[]
function controls(id,items,current,change){
 for(const [label,value] of items){
  const b=make('button',label,$(id));b.setAttribute('aria-pressed',value===current)
  b.onclick=()=>{for(const x of $(id).children)x.setAttribute('aria-pressed',x===b);change(value);draw()}
 }
}
const views=[...new Set(data.cards[0].pictures.map(x=>x.view))]
view=views[0]
const samples=data.cards[0].pictures.filter(x=>x.view===view),dynamic=samples.length>3
if(dynamic){
 $('timeline').hidden=false
 $('timeline').querySelector('p').textContent='调进度可同步查看最接近这一刻的姿态，角标为各自的实际取样时间。'
}else controls('phases',[['开始',0],['过渡',1],['主姿态',2]],phase,i=>phase=i)
if(views.length>1)controls('views',[['斜视','hero'],['侧','side'],['正','front'],['俯','top']].filter(x=>views.includes(x[1])),view,v=>view=v)
function choose(id){
 pick=id
 for(const r of rows){r.el.classList.toggle('chosen',id===r.item.id);r.button?.setAttribute('aria-pressed',id===r.item.id)}
 $('feedback').textContent=id==='parent'?'已回到原稿，原来的方向仍在。':'已选 '+id+'。可以继续改，也可以直接定稿。'
}
for(const item of data.cards){
 const el=make('article','',$('cards')),plate=make('button','',el);plate.className='plate'
 const img=make('img','',plate);img.alt=item.title+' · 放大查看';make('span',item.id,plate).className='tag'
 const time=make('span','',plate);time.className='time'
 plate.onclick=()=>{$('zoom').querySelector('img').src=img.src;$('zoom').showModal()}
 const copy=make('div','',el);copy.className='copy';make('h2',item.title,copy);const desc=make('p',(item.id==='parent'||item.id==='donor'?'':item.trial?.depth==='trial'?'已试建 · ':'预览 · ')+item.description,copy)
 if(item.fabric&&data.mode!=='concept'){
  const sample=document.createElement('img');sample.className='swatch';sample.alt='主材质纹样';sample.src='data:image/png;base64,'+item.fabric;desc.prepend(sample)
 }
 let bars=[]
 if(item.times?.length&&data.mode!=='concept'){
  $('timeline').hidden=false
  const strip=make('div','',copy);strip.className='strip'
  if(item.threshold)make('small','依次转过 '+item.threshold+'° 的时刻',copy)
  bars=item.times.map(t=>{const bar=make('i','',strip);bar.title=t.toFixed(2)+' s';return bar})
 }
 if(item.risk)make('small',item.risk,copy)
 const more=make('details','',copy);make('summary','观察数据',more)
 make('p',item.observation,more);if(item.changes)make('p',item.changes,more)
 let button
 if(item.id!=='donor'){button=make('button',item.id==='parent'?'保留原稿':'沿这个方向继续',copy);button.onclick=()=>choose(item.id)}
 rows.push({el,item,button,img,time,bars})
}
$('scrub').oninput=()=>{
 const pct=Number($('scrub').value);$('percent').textContent=pct+'%'
 if(dynamic)draw()
 for(const {bars,item} of rows)bars.forEach((b,i)=>b.classList.toggle('active',item.times[i]<=item.duration*pct/100))
}
if(!dynamic&&data.mode==='evolve'&&data.cards.slice(1).every(x=>x.title.includes('弧')||x.title.includes('拱')))$('phases').firstElementChild.click()
$('scrub').value=25;$('scrub').oninput()
$('zoom').querySelector('button').onclick=()=>$('zoom').close()
function draw(){for(const {item,img,time} of rows){
 let frames=item.pictures.filter(x=>x.view===view)
 if(!frames.length)frames=item.pictures
 const diff=x=>Math.abs(x.t-item.duration*Number($('scrub').value)/100)
 const shot=dynamic?frames.reduce((a,b)=>diff(a)<diff(b)?a:b):frames[Math.min(phase,frames.length-1)]
 img.src='data:image/png;base64,'+shot.png;time.textContent=shot.t.toFixed(2)+' s'
}}
draw()
if(data.nodes===undefined&&data.cards[0].pictures.length>=12&&dynamic){
 const bar=$('scrub')
 let run=!matchMedia('(prefers-reduced-motion:reduce)').matches
 const play=make('button',run?'暂停对照':'播放对照',$('phases'))
 play.onclick=()=>{run=!run;play.textContent=run?'暂停对照':'播放对照'}
 bar.addEventListener('pointerdown',()=>{run=false;play.textContent='播放对照'})
 setInterval(()=>{if(run&&!document.hidden&&!$('zoom').open){bar.value=+bar.value>=100?0:Math.min(100,+bar.value+8.34);bar.oninput()}},260)
}
$('back').onclick=()=>choose('parent')
$('save').onclick=()=>{
 if(!pick){$('feedback').textContent='请先选一个方向。想重新构思也可以点「都不要」。';return}
 const a=document.createElement('a')
 a.download='choice-'+data.runId+'.json';a.href=URL.createObjectURL(new Blob([JSON.stringify({runId:data.runId,id:pick,reason:$('note').value},null,2)],{type:'application/json'}))
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 $('next').textContent='已导出 '+pick+' 的选择记录。把这份 JSON 发给 Agent 即可继续。'
}
</script></html>`
}
