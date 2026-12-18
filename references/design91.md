# 从原理到成品

> 0.9.3 新作请先看 [造型、投射与局部拆解](form93.md)，本页保留既有工程接口。

先用一句话记录让人认得它的形态和动作。写到 brief.design 的 concept、keep、mutable、views 和 assumptions。选取两个能反驳设计的观察角度，例如从背面看悬挂件是否接上、从侧面看弧面有没有真实厚度。核心造型可自由编程。按功能挑生成器，禁止为某个题材在 kit 里加特殊分支。

## 先选原理，再调比例

只要成品时由 Agent 完成取舍。要共同选形时先写 3–5 种最小可动原理。不同的连接或运动脚本各用一个含 traits、genome 的工程目录，保持 traits 的 center、span 和三个 stage 的语义一致。用一个初稿做基准，在命令行重复传入可信的 --candidate 工程路径。候选的脚本与性状随选择独立保存。原理之间没有公共参数时不要 Breed。

```sh
node scripts/genovate.mjs concept --project BASE --candidate A --candidate B --candidate C --request ideas.json --out JOB/ideas
node scripts/genovate.mjs choose --run JOB/ideas --id C2 --by agent --out JOB/pick
```

ideas.json 的 principles 是与候选一一对应的数组。每项含 title、principle、description、risk，写明原理、主动作和取舍。可选 values 对应一个比例试样，refine 是一到两组局部性状修改。若共用一个可切换原理的工程，省去 --candidate，用 values 切换原理。总共最多十二个试样，查看 run.json 的 log 与 designSpace。只有比例预设的旧工程仍支持原始 concepts。不要称其为跨原理探索。

## 说明部件和动作

参照 [日蚀邮局](../examples/orrery/design.mjs) 和 [端口](../examples/orrery/parts/modules.json)。c.describe({id,node,role,layer,parent,anchors,inspect}) 登记稳定部件，可省略 parent、anchors 和 inspect。node 对应真实 GLB 节点，parent 对应语义祖先 ID。anchors 为局部三维坐标字典。inspect 可传 label、explode 三维位移与 order。可用一次 c.describe({schema:'genovate.artifact/1',parts,controls,handles,edges}) 或 parts/artifact.json，重复身份会失败。边端点写 {part,anchor}。形态改变后保留旧部件 ID，另用 order、rank 排序。登记后回读 source/resolved.json 与 quality.json。

## 可组合的部件

c.generate(spec) 的共同字段为 kind、id、material，可传 parent 对象、parentId、layer、role、at、rotation、inspect、edges。返回 root、parts、anchors、bounds、drivers、checks、costs 和可选 tips。自动登记根部件，不要重复 describe。proxy 时保留挂点和动作语义。完整审计在 generators.json。

- branch 可传 origin、direction、length、radius、depth、fork、spread、taper、decay、bend、seed 和 tipMaterial。返回 tips 数组，取 xyz 和 direction 安装末端。分枝只在自身局部空间生成。
- membrane 传 surface(u,v,k) 返回三维点，k 从 0 到 1。可传 pressure(u,v) 控制满载分布，weight(t,u) 返回实际权重。pins 是挂点的 UV 对，默认四角固定。可设 stretchLimit、minNormal、pinTolerance。移动整个膜时移动父组。
- deploy 的 panels 每项给稳定 id、pivot、axis，可选 rotation、order、limits、tip。make(c,hinge,panel,i,proxy) 在 hinge 下创建网格。angle(t,u,i,order) 返回弧度。指定 limits 和可选闭环 seamStart、seamEnd、seamLimit。动作节点名为构件 ID 加下划线和分片 ID。
- route 传 points、radius、material 和可选 ferrule。扁平带另传 width、thickness。需要形变时提供 follow([x,y,z],fraction) 返回满载路径点和 weight(t,u)。路径最小弯曲半径可用 minRadius 限定。c.pathTools 还提供 roundedProfile、resample、fitChain、chainWeights。
- skinPanels 传 cols、rows、gap、depth、surface(u,v,offset,i,j)，用 openings 的 [u,v,width,height] 或 skip(i,j) 为开孔留空，可按 paint(i,j) 分配材质。
- c.curve([[秒,数值或向量],...]) 创建保持端点的缓动函数。c.duration 为主片段秒数。优先在动作限位处留出短暂停顿。

## 局部融合

用 await c.implicit(shapes,options) 得到索引几何，再交给 c.mesh。只融合共用同一关节的局部实体。使用普通材质，分区贴图放到有 UV 的显式表面。每项有 id 和 kind。球为 sphere、center、radius，胶囊为 capsule、from、to、radius，圆角盒为 box、center、half、round。lathe 使用 [轴向,半径] 剖面，prism 使用二维 profile 和 range。frame 的三根正交单位向量依次是横轴、纵轴、回转轴。op 默认 union，挖孔用 cut，smooth 以模型单位表示。示例见 [曲面回归](../evals/geometry91.mjs)。

options 可设 resolution、最薄 feature、预期 components、贯穿孔数 holes、tests 中的 {point,inside} 和显式 fallback 函数。代理不超过 32 格，成品默认 48 格，常规上限 96 格，extended:true 上限 144 格。看 geometry.userData.fieldReport 的网格、面积、连通分量和退化回退。有材质预算时在 brief.delivery 增加 detailBudget，例如 {"texels":327680,"regions":{"Mark":{"required":true},"Shell":{"priority":2,"visible":0.7,"screenPx":340}}}。按材质名称设置最低分辨率 minSize、保护标记、用户关注度、可见比例和近景像素宽，查看 detail-budget.json。保护所需纹素超过总量会中止交付。高模细节优先用 craft.zones 分区投射，边缘和镂空保留真实几何。

## 保护、选育和结构编辑

先对语义登记过的成品运行 revise，新工程自动得到 parts/baseline.json。用户点名的保护项写到 parts/protect.json，格式为 {"schema":"genovate.protect/1","locks":[{"kind":"geometry","part":"rim"}]}。geometry 锁子树局部网格和内部布局，material 锁 UV、材质和贴图，binding 锁端口、父级与蒙皮绑定，motion 锁局部轨道。保护孔洞要加画面检查。需要精确控制时沿用原有性状锁，发布前逐项检查导出证据。无匹配证据就返回冲突，不能擅自解锁。

仅对声明了 parts/modules.json 且用 c.modules 建模的工程启用结构编辑。每个模块有 id、slot、type、rank、phase、spacing、port 和 typeSpec。用 fromUnit 将归一化值映射到新范围。固定支撑用 required，强引用写 references 和 requires。按 [示例](../examples/orrery/parts/structure.json) 用 evolve --interactive 的 request.structure 让用户挑选结构变体，只走一轮。纯动作或单参数轮不混入结构变化。定向编辑使用以下命令。

```sh
node scripts/genovate.mjs edit --project examples/orrery --request edit.json --out JOB/changed
```

edit.json 示例为 {"schema":"genovate.edit/1","parent":"orrery@1","operation":"duplicate","source":"leaf2","destination":"rim.p3","newId":"letterNew"}。删除用 remove，替换用 replace 和 type。查看输出的 edit.json、project 和 product。失败仍保留原稿。

## 有限返修

parts/views.json 的 details 可按 referenceId 区分多个局部，可指定 partId、pose 为 {clip,tSec}、weight、minVisible、tolerance 的 minIoU、boundary、holes、minHoleArea，或 lockedRegions 的 {rect,maxError}。矩形为归一化观测画幅。anchors 每项为 {node,point,expected,tolerance}，point 在该节点局部，expected 在被比较的部件局部。对单幅透视图先解释深度假设，不能强行当作正交参考。

用 parts/quality.json 指定 clip、times、views、core、可选 center 和 span。rules 的每项指定 issue、metric、part、min 或 max、可选 view、tSec、hard、edits。可测 margin、occupancy、visible、holes、holeArea、voidAt、anchorGap、iou。voidAt 用画幅中心坐标 center 和 radius。anchorGap 用两个端点 a、b 的 {part,at} 或 {part,anchor}，按相机 span 归一化。iou 指向 referenceId。指定 relations 可复用间隙和接触检查。

```sh
node scripts/genovate.mjs repair --project PROJECT --out JOB/repair
```

例如在 vesper-study 的副本使用 {"rules":[{"issue":"LOCAL_CONTOUR","metric":"iou","part":"comb8","min":0.95,"edits":{"comb":[0.8,1]}}]}。最多两次，查看 repair.json 和 trial-N/product/quality。可加 --browser 用同一机位复核材质和构图。若没有可修改性状，先根据画面在副本修改代码。若返回 blocked，不能把诊断目录作为成品。标准选育提前在 12 秒或 350 MiB 停止新增尝试，外层队列限制 15 秒，建议每个活动作业分配至少 512 MiB 容器内存，复杂题请求 budget.profile 为 extended 可放宽到 60 秒和 1120 MiB。仅在有足够资源的隔离作业启用。最终仍要检查网页、实际动作和 GLB。
