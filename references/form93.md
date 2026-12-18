# 从创意到可读的动作
先用一句话定下用户要认出的形态和动作。多方案要改变主质量、传递路径、运动方式，改变颜色、件数或等比缩放不算不同构造。指定复刻、局改、紧急预览可在解释里说明沿用单一轮廓。

在工程 parts/intent.json 写入 schema 为 genovate.intent/1 的对象。signature 是辨识句，directions 为三项，每项写 id、principle、mass、motion、risk。初次比较留空 selected 和 reason。在 design.mjs 的 build(c,b) 按 c.direction 选择构造，用 c.proxy 降低细分，保持关键件、锚点与动作。用 c.partSeed(部件名,配方版本) 隔离随机流。运行 node scripts/genovate.mjs study-form --project DIR --out NEW。查看 index.html 或 PNG，比较 160 像素仍可辨认的孔口、外轮廓、比例留白、根部过渡、打开后的背面和峰值动作。按 [选型与续作](create94.md) 用 choose-form 写入选案，再构建。图不可用要说待审。只在用户希望选择时展示至多三件。

features 每项用 id、part 和 test，mustKeep 列需要保留的特征 id。opening 指定 view 为 hero、front、side 或 top，检测该部件单独投影的闭合孔。motion 给 clip 名，检测实际变化轨；geometry、appearance、anchor（给 anchor 名）在 revise 后核对导出摘要。manual 留给肉眼。focus 填近看的部件 id。薄膜、接触、悬浮、留缝等有意处理在 exceptions 写 part、kind（open/contact/floating/gap/sharp/intersection）、reason，交叠另填 other、interval（归一化起止时段）。原有 protect 锁继续生效。


## 造型工具

build(c,b) 内的 c.form 方法均返回局部 BufferGeometry（attach 返回贴附点）。传给 c.mesh(parent,id,geometry,material)。profile([[半径,y],…],{segments,crease,radius}) 围绕 Y 轴旋转闭合母线，radius(y) 仅细化两端与它重合的段。shell([[半径,y],…],厚度,{segments}) 给单调剖面加内壁和端口。blade({r0,r1,chord:[根宽,梢宽],thick:[根厚比,梢厚比],twist,pitch,lean,sweep,nC,nS}) 沿 Y 放样扭转薄翼，适合硬件或软片。

loft({spine:t=>[x,y,z],section:(u,a)=>[rx*Math.cos(a),ry*Math.sin(a)],rows:48,cols:32,closed:false,caps:true,twist:0}) 采用移动标架，section 也可以换成 sections:[二维点环,…]。闭环首尾要重合。transition({ring,axis},{ring,axis},{rows:32,continuity:'G1'}) 用两圈同相位三维点和沿连接方向的切向量过渡，折边用 G0。attach(geometry,{samples,axis,distance,closed}) 从局部三维坐标沿指定方向贴附，返回 point、normal、face、uv。拒绝越过目标或背面。

圆盖请用 profile 让母线两端落到轴上。旧 cap 带极小轴孔，只有刻意开口才使用。曲面薄板可用 c.form.laminate(surface,{rows,cols,depth,edge})，端壁和主面法线分开。

## 烘焙与拆解

先看 examples/tideglass 的 design.mjs 和 parts。独立运动、孔、可见断面和手柄保留几何。其余细肋、织纹、点珠可放在 parts/finish.json（或 build 返回 finishSpec）。极简造物请保留留白。每组 low 是唯一网格名，owner 是登记部件 id，必须使用 textured。先 copyLow，再叠加 facetRibs、studs、stitch、engrave 或 relief，count、rows 按原始 UV，height 是相对局部跨度，steps 是每低模边细分。mask 标识 registered 源的关键原 UV 矩形 [u0,v0,u1,v1]。定制源用 c.bakeSource(id,({low,span,seed,params})=>独立高模几何)，对应 recipe 为 registered。不要传入可动子件。materials 按 materialId 给 color（三个 0–1 sRGB 分量）、roughness、metalness 和可选 grain。decals 按顺序给 center、normal、up、width、height、depth、color、opacity 和可选 source。UV 优先 auto，完整无重叠可 preserve，箱体可 charts。检查 finish-summary、bake-report、identity 和 coverage，再看 review 的斜光与背面。每组最多重试两次。required 的失败要修复，不能删除关键需求。

观察说明放 parts/inspection.json（或返回 inspection）。assembly 给定 goal.part、groups，各组 parts 写部件 ID，fixed 固定，axis 指拔出方向，travel 是静止对角线的比例区间，stage 为从零开始的顺序，after 为需先释放的组 id。mount:{part,anchor} 使用安装点局部轴，否则沿首部件父坐标。space 为 world 时直接用世界轴。旧位移默认为锁，只有用户同意重新设计的副本才能用 suggested。群落写 goals:[{part},…]，每个局部组加 local:目标部件ID。指定目标要直接持有网格。关系型造物用 mode 为 relation 或 layers 并给 explain，不做机械拆解。inspect 时点选局部、拖动或反向、退出复原。不能确认路径时交代局限。

## 动作和检查

c.dynamics.unfurl(mesh,{distance:(u,v)=>v,offset:(t,u,v)=>[0,0,.2],progress:(t,u)=>Math.sin(Math.PI*u)**2}) 将 v=0 边固定。chain({anchor:t=>[x,y,z],lengths:[.2,.16],drag:.12,force:[0,-1,0]}) 返回 (t,节点下标)=>位置。bridge(a,r,b,s,上次点) 求二维圆交，contact([径向,横向,高度],[基座长,上臂长,下臂长]) 求约束末端，检查 reachable 和 residual。实时图 release、strand、bridge 例子见 evals/motion93.mjs。全程使用本地 Node 和 Three.js。

命令 review --dir 成品 --out 新目录 在可用 Chrome 上审片，查看 sheet.png。默认先判断原理和运动，再看连接与材料。只有声明了可编辑性状与观测指标才使用 repair --project 工程 --out 新目录 --browser。检查 repair.json 选中的 product。不能运行浏览器的环境明确标注待审。
