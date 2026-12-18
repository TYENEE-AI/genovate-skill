# 从构型到成品 · 0.9.6

基于现有 [工程约定](create94.md) 与 [全身运动和观察](create95.md)。本文件是增量指引。无需外部渲染工具。所有设计脚本都应来自可信的作者环境。

## 先想动作和空间

按任务画出承托、驱动、负空间三者的关系。给同一任务想三种连接原理，例如绕孔、跨梁、分叉。明确保持项和一处允许意外的地方。把动物外形、拟人头脸、左右对称、装甲、青橙配色、荧光当作可选项。换几个词仍得出同一形体时，先换受力路径或运动源。器物保留使用净空，群落保留局部差异，连续材料不硬拆。在轮廓和运动都足够清楚后再加刻线。

- 新工程遵循 brief.json、design.mjs 与 parts 约定。先看 examples/ferry 的最小多构型工程，软体参考 vent，连续体参考 vein，空间参考 arcade，群落参考 flotilla。按新问题自行设计，别复制既有轮廓。首选生成独立的工程目录，不改样品。build 会输出可离线浏览的 index.html、model.glb 和 source。
- 在 parts/design-space.json 写 schema 为 genovate.design-space/1。axes 中 id 对应 genome 和 traits，domain 可选 layout、geometry、surface、behavior、module。layout 枚举的 values 按从零开始的整数索引。module 轴用 slots。anchors、preserve 写已登记的 部件.锚点，后者阻止更换对应模块。精确几何和材质锁仍通过 protect 与 baseline 执行。明确标出 behaviorTraits，改变静态尺寸的变量不能归入纯动作。
- node scripts/genovate.mjs explore --project DIR --out NEW [--request OPTIONS.json]。可选请求 {"quality":"showcase","seed":3107,"count":10}。常规 standard 三个原理，showcase 默认十个草案，8–16 个，最多精建六个再展示三个。用四视角和三相位对照。看 NEW/index.html，切换灰模，查主孔、重心和边缘。直接用所选的 NEW/Cxx 作为下一次 build 的工程。构型比较只验预览，成品须重建并检查拆开后的内构。选稿仍由用户或受托 Agent 判断。
- 材质在 parts/appearance.json 声明 roles、palettes[].roles，设计中调用 c.paint('skin') 等。彩色用 sRGB 十六进制。支持 brush、tiles、weave、strata 或 plain，可变化粗糙度、金属度、透明度与纹向。inherit.protected 可填角色名、区域名或 skin.base。regions 每条有 id、part、role，可限定 meshes。优先靠大色块、反射和粗糙度形成辨识度。确保对照组在中性光下也能看出差异。
- c.form.panel((u,v,offset)=>[x,y,z],{rows:18,cols:12,thickness:.04,reverse:false}) 以同一参数面生成有厚度的六面板。偏移沿法线，检查绕序。近景投射见 meridian 的外盖、vent 的膜根、cairn 的内壁。螺栓有落点，线束有起终点，活塞要随两端变化。每次实际检查 geometry-report.json 的 failures、bake-report.json 的来源和覆盖。硬边的连续缝误差可以不适用。
- c.coordination 提供 pulse、follow、linkage、walker 和 bind(c,solver,register)。姿态补偿只做一次，偏移后重解接触。按秒播放，求解使用归一化周期 u。可返回 motionMap，以 drivers 顺序声明信号源 window、从动 from、lag、width、part 和 axis。检查闭环、最大摆角、停步、去掉根位移后的动作。别将艺术化响应描述为精确物理仿真。
- 一键整机使用 inspection.global。组按实际功能划分，固定一个 reference。order 给软顺序，sync 给成对组，after 是硬前置条件，clearance 为前件所需行程比例。轴向为世界方向，travel 为整机对角线比例。翼销沿孔轴拔出，外罩先行，留出传动。刚性独立件可设 spin 为 {"axis":"x","rate":0.38}，扫掠空间不安全就保持静止。局部观察单独指定 goal。失败时先查报错里的首对碰撞件，改实际间隙或退出方向。勿隐藏冲突件。
- Evolve 默认混合精修、结构、材料。成对模块在 ports 双向声明 pair，参考 sundial。选育页每次只给三个以内选项，可要求单轮 structure、vary 或 behaviorOnly，完整用法见 [selection](selection.md)。选择后重新构建，确认保留项与画面。未明确允许时不要代投票。Breed 仅沿用兼容迁移，跨任意接口的自动混合留到后续。

## 预算和审片

普通成品直接 build。要求极限精修时可用 node scripts/showcase.mjs PROJECT NEW showcase --compare --browser。也支持 standard。--compare 另存可选构型，不会自动替换当前稿。--browser 需要 Chrome。查看 progress.json、round-1/review 和实际网页，指出最值得修正的局部。以选稿或修订副本再次运行到相同工作目录，初稿之后最多三轮。超时、Ctrl+C 或放置 CANCEL 会保留 lastGood，继续前移走 CANCEL。异常断电时确认本目录无工作进程再清理 .active。无浏览器须标明未审片。服务队列仍只接受隔离的 build/evolve，严禁在主进程运行来历不明的工程。
