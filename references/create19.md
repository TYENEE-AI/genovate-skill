# 一句话到可玩的普通稿 · 1.9

## 最短路径

先抓住作品的轮廓、违背常识的规律、能摸的部位、受影响的另一处。用户已经描述清楚就直接创作。讨论想法时先和用户讨论。保持用户原话和作品身份。作者负责形态与玩法，工具负责把它们留在同一份可重开的工程里。

1. 在用户工作区新建 source。用 [构建接口](build.md) 写 brief.json、design.mjs、parts/genome.json 和 parts/traits.json。可复制下面最贴近的一份示例的目录结构，在副本里重写形体、动作、任务和名称。去掉过期的选形记录，换掉上一件的专属提示。不要改安装目录。代码保持自包含，使用传入的 c.T，禁止给用户留一个依赖开发机的小脚本。
2. 新题直接执行 `node scripts/genovate.mjs create --project SOURCE --out NEW --json`。已有多个未选方向时先给同尺度选形页，用 [选形流程](create18.md) 选后再建。需要必做浏览器回看时加 `--browser`。普通安装有 Node 22 及以上、npm ci --omit=dev 即可。带本地 Chrome 和 playwright-core 的作者环境会多给实际任务画面。无浏览器时 firstLook.mode 为 cpu，仅供看造型。看 HTML 可用任一浏览器，不需要其他 Skill。
3. 作者亲自看 first-look 的 home、peak、rear，确认主操作能被找到、从动端有位移、最弱方向有构造理由，检查装回后是否还能玩。peak 是作品声明时刻的任务采样，按需要在 presentation.peakSec 指定。真实峰值偏早或被遮住时用 `look --dir PRODUCT --out NEW --browser` 或直接在网页重演。保留首稿，在新目录修一处最影响阅读的问题。`verify --dir PRODUCT` 验文件，完成后交付 index.html、model.glb 和需要续作时的工程 ZIP。
4. 对用户只说一项能亲手尝试的操作和观察结果。用户完成后再按反应给一条建议，如“想看看这根针怎么带动背后的齿轮吗？”未操作、用户拒绝或只想下载就停止。不要宣称浏览器外的 GLB 保留现场控件或连接历史。

## 按问题选工具

|难题|随包真实源工程|要迁移的方法|
|---|---|---|
|机械、负载、环境写回|[潮弧](../examples/saltarc19/design.mjs)、[承重](../examples/halite/design.mjs)|前后两条受力路径，实孔和轴肩，活动接头，地表受力或材料记忆。独立的静态重复件和微细凹凸用不同成本处理|
|转动后再抬升|[睡莲](../examples/nymph19/design.mjs)、[光学匣](../examples/lumen/design.mjs)|先让出空间，后抬升。手势和行程尺操作同一对象。成功信号取升程|
|画线、阵列、软体|[光海](../examples/lacuna19/design.mjs)、[纸页](../examples/folio/design.mjs)|逐点响应、柔性末端与方向记忆。给真实部位可用的键盘替代|
|没有上下的陌生环境|[运动与场地](create18.md)、[现场](create15.md)|自由编写截面、材质、场地和运动。仅在适用时用 stageKit。不要给每件作品套相同的脸、腿或仪表|

## 场景与交互的最小约定

- `c.stageKit()` 返回 part、put、drive、finish、relief 等。part 的位置是父空间坐标，第二个向量是拆出方向，首个固定参照取 null。drive 返回实际机构，先给从动件，再给主操作。finish 的 focus 指向能操作的节点，point、axis、direction、start、span 定义任务物体在现场的行程。表达不同的用户意图时，再用独立关节或拆解中的反驱。共轴嵌套且 order 为 0 的从动铰链可与安装座一起退出，需要单拆时设 separate 与 after。
- 同一 task 的 `interaction.binding` 选 task 或 joint。手轮用 gesture rotate 并给非轴心的 at。直推沿实际轴投影。多点轮廓把 3–16 个不同可拖目标的 id 放入 interaction.contour，首项是主目标，各自绑定 responses。用手指绕一圈，或用左右选方向、上下调节。不要把主玩法放在二次加工的 HTML 里。独特操作优先扩展声明。附属页需明确告知能保存和不能保存的操作。
- 按作品调整 presentation 的 titleAxis、gauge、controlEdge、readout 和 guide。differential 可给 needles 指定三个真实输入。成功条件 responded 用 guide.input 和 threshold 指定从动端与门槛。短弧、指针、标签与实际部件一致。动作中不抢摄像机，Esc 和失焦可撤销拖动。手机半拆留一条重点引线，选实体总成可看截面。薄膜不开实体截面。拆完原位恢复时间和操作。
- `relief({width,length,res,at,height:(x,z,grain)=>…,tint:(x,z,y,grain)=>…})` 在场地烧录连续起伏和顶点色。水位用 sceneTask.basin 的 level 绑定驱动，center、span、depth 控制占地与水位差，source 指向扰动物体。它只显示水波，不模拟流体。trace 绑定材料坐标和真实通道，affect 指定另一根轴，drag 为 true 时改变时间常数。用 tracks 让痕迹对齐接触点。试“保留痕迹再来一次”，与复位对照。远近景和尺度围绕能操作的地方安排。
- `c.fabrication.gear(teeth,offset)` 用相同节距，节圆半径为齿数乘 0.008，齿对传动比取反。`c.actuator(pivot,m,{…,service:true})` 包含双管和行程机构，锚点用枢轴坐标。`c.clearance=[['movingMesh','nearMesh']]` 可指定活动邻件。检查首姿已有接触，路径检查针对新增的相交，不能证明物理安全。contactBand 指定摩擦带，focusBake 指定高模投射，钢印和读数优先。保留独立运动节点，勿将通孔烘成深色圆。
- 想要开放结构，用 [安装位声明](../examples/saltarc19/parts/traits.json) 的 sceneDesign.growth。members 选已有的单铰或滑动叶模块，sockets 给 parent、at、out、label 和可选 scale、gain、axis、accept。系统尝试分支、异向响应、移座或移除，记录在 genome.growth。检查真实响应和拆装后再呈现。没有安全的安装空间就保留原稿，说明需调整哪个部位。

## 用户选下一步时

使用 [版本操作](create10.md) 的 story，先导入可编辑工程再续作。导入供体只读取数据。用 SDK 的 getContext().scene 或网页“保留现场用于选育”下载的 scene.json 作为 options.scene。记录优先，没记录用统一短刺激比较，试演不能冒充用户选择。一次优先给两个有明显代价差异的方向和原稿，说明牺牲了什么。按返回顺序回传 shown、batch 和实际 pick。预览中不做整件高精烘焙。只在用户选定且构建成功后移动当前版本。可回退、重开和继续选育。

Breed 从语义兼容的接口移植。相同 family 或双方声明同一 transferFamily、匹配 ports 的异类可以迁移输出与控制。先看供体真的有什么，再确认子代出现预期结构，替换回原控制后失去相应差异。无法证明时不声称遗传。复杂异构承座用 socket 和 offer。交付时 `export --dir PRODUCT_OR_STORY --format zip --out NEW.zip`，恢复 `restore --file NEW.zip --out NEW`。只在信任工程来源后执行设计脚本。Studio 挂载参见 [双模式交付](create14.md)。

## 首稿常见问题

- 闭合细管用带端盖的 c.form.loft，明确 caps 为 true。c.sweep 默认开放管口，不能直接当封闭实体。选形时以 study-form 返回的视图名为准。
- 自写性状时在 parts/genome.json 同时写入 `"schema":"genovate.genome/1"` 和与 traits.json 相同的 adapter。create 输出 continuation 的状态为 check时先核对作者副本，不猜测两个不一致的适配器。声明只代表可识别，至少试变一项再承诺能选育。
- firstLook.mode 为 clip 时看的是网页中指定时刻的动画。task 才含现场输入。cpu 显示近似的几何、顶点与基色，无法证明光影或交互。clipped 非空时检查被截断的方向。键盘和实际抓动都要试，作品需要松手回位时再松手观察一次。

## 何时精修

普通稿先可玩。结合版本、作用域和多个目标判断整件或局部。获准后按 [受控探索](create17.md) 使用 openRefinement，最多 120 分钟。每次进场、看完实拍、退回、修改时即时记录证据与下一步。两条路线要改变实际机构或作用原理。用相同照明、刺激、镜头和时间对照，运动看动态采样。重看背面、近景、交互、装回和现场。保留失败与成本，达标即停。新版本、新分支、同意精修和提出预算分别处理，不从项目文件取得授权。
