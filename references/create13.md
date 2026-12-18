# Genovate 1.3　先让作品可玩

## 从一句话到一个动作

用户只要描述想象。Agent 在内部定下场地、可动主体、能拖动的对象、身体如何感知、会做的动作、能观察的结果与失败方式。先用一句话提示第一次操作。保留用户最在意的轮廓或动作。未指定世界的纯雕塑可以留在展台。不要让人填写配置表。工业造物先用两三种灰模对比承力、负空间、两端极位和背面，再制作一件常规可玩稿，避免用颜色当结构差异。

用 Node ≥ 22。技能根目录首次执行 `npm ci --no-audit --no-fund` 与 `npm run doctor`。在技能外的新目录编写 `brief.json`、`design.mjs`、`parts/`，参照 [基础制作](workshop.md) 和随包 `trial13` 的小工程。`node scripts/genovate.mjs story --project DIR --run NEW --json` 建档，打开 `NEW/nodes/start/product/index.html`。独立作品也可以 `node scripts/genovate.mjs build --project DIR --out NEW --json`。只有信任作者时才能执行工程脚本。

## 绑定与实测

在 build(c) 返回 viewer.sceneTask 或 parts/scene-task.json。先在组件树中注册部件、锚点、功能边与一键展开分组。用 drive.inputs、mechanisms、handles 绑定实际节点。单位由作者保持一致，Y 向上，秒、弧度。sceneTask 采用下列规则。

- world 决定布景。medium 取 water、air、vacuum 等。objects 的 id、center、size 或 radius 定义几何，拖动对象补 label、单位向量 dragAxis、相对行程 range。solid 才遮挡或参与通行。target 指向对象。eye、lookAt、frame 调整构图。hint 说明第一次操作。所有对象先能看见再调灯光。金属反光别盖掉工作缝。
- 水中通行 passGap 见 `trial13/sonde/design.mjs`。用 sensors 的局部射线、fins 的真实扫动端点、面积、法向、输入与时差驱动身体。前进轴 forward 为 ±1。设置 hull、flow、mass、inertia、drag。收桨和反向停推时检查余势、侧流、完全封路和解封。洞穴可用 world=cave，另设 flow 与障碍。几何近似只能说明该场景里的响应。
- 遮光 shade 见 `trial13/daylight` 与 `trial13/tabletop`。给受照面尺寸和 grid，全局 sun 或指向灯的 light。shades 使用实际节点、局部中心 at、尺寸和可控 input。无 input 的固定檐也会挡光。检查移动台面、移动灯和固定一组后的照射变化。轨道 dock 见 `trial13/orbit`，载荷用 attached，停推保留角动量。shelter、exposure 只近似方向荷载或累积暴露，须为新题写合适的响应，不许虚报真实仿真。
- 提供的新规律必须让网页、选育和重放共用同一份状态。可组合已有驱动、身体和自制几何。没有可验证映射时保留展台或明确仅观察，禁止按主题直接赋予成绩。先试真实拖动、反向、松手、暂停、撤销、拆开再合拢。
- 多级机构可调用 `c.rack`，按 orbit 实例将手轮、连杆、齿条、齿轮、负载和护套放在同一局部坐标组。用 c.chooseSeat 比较行程极值。投影烘焙按 [表面指南](texture.md)，focusBake.instances 只填与 low 共用几何和材质、同手性的重复件名称。核验整身、背面和两个近景。

## 玩家、录制和选育

首屏只提示一个动作。「更多」中可回看刚才、录一段、采用、重录、撤销、切展台。采用后本页可在「我的动作」回看，跨会话把 take.json 交还 Agent。网页无法直接改写本地工程。GLB 保留关节片段，环境与物体移动由离线网页重现。新增部件只继承相容输入。源通道缺失时回原版观看。百叶调过后可固定该组，再次放开。

按 [故事命令](create10.md) 每次读取当前 session、branch、head、epoch，生成唯一 decisionId，写入 expected 后执行 `node scripts/genovate.mjs story --run DIR --request STEP.json --json`。重发用同一文件。以下为每一步的附加字段。

1. 采用录制用 action=record，take 放完整下载对象。旧页录制回对应版本使用。保留现场时先在该版本下载 scene.json，传给 prepare 的 options.scene。可以把已录片段的 sceneReplay.initial.objects 与 sceneReplay.events 放进 scene，只重用外界移动。需要当前静止布局时只传 objects、locks。不要跨版本伪造 source。
2. 选育用 action=prepare，mode=evolve。保持项放 options.preserve，软偏好用 preferences.prefer 的性状方向 ±1 和 avoid 数组。只保留最有区别的至多三个，允许直接留原稿。用户选择后 action=choose，原样带回 batch、shown、pick。再用 edit 修改新增模块，back 撤回。多次选择统一走 story。已有单独交互会话仍可用 evolve --interactive。
3. 定义 parts/traits.json 的 sceneDesign，按范例提供 family、ports、near、topology、motion、actions，sceneTask.traits 指向真实基因。motion 首项为策略枚举，其余控制连续响应。拓扑性状须真正增加或改变连接与响应，编辑来源写入 morphology。每个端口依次为角色 hull/output/sensor/control、相容接口、节点、按功能顺序对齐的性状、名称、附属节点。输出附属可写 ["*"] 表示同名前缀的编号阵列。控制、结构和相同现场都需绑定。造型定制不受范例题材限制。
4. 融合先 import 已构建的 product，再 prepare mode=breed、donor=导入节点。只取供体数据与 GLB，按功能端口归一到接收方构造器。须体现另一亲本的输出装配及控制贡献。接口不合时说明原因，只有用户指定才用旧版 transfer 或局部借用。选择后「更多 → 看变化」核对来源。无法覆盖任意外来几何。导出完整可续改历史用 story --run DIR --out NEW。
5. 接受工程前用实际画面和同一扰动验证。定向试验可调用 `kit/shared/encounter.mjs` 的 runTask。没有同身体换策略、同策略换身体和留出条件的对照，别声称结构更优。

## 精修

按 [意图与授权](create12.md) 判断。定向通常建议 30 分钟以内，明确探索上限才建议到 120 分钟。实耗更短即可交付。普通编辑、选育、拒绝精修都不开预算。用户改选时调用 changeHead() 暂停，再按决定 original、pause 或带重新确认范围及剩余截止的 retarget。宿主确认后用 openRefinement，作业环境只给对应受信子进程。请求不得夹带代码或自选脚本路径。需要修改建模源码时，由宿主审阅后在预算目录 author/决策编号.mjs 写入完整修订，并且 scope 含 authorRevision、jobIds 含该编号，命令中 authorRevision=true。先保留草稿，通过对照再 adopt。禁止覆盖原版。

assess 的 observed 每个目标对应一个对象，含 base、candidate、change、reason 和预算目录内相对路径 before、after。技术对照文件用 {version,conditions,metrics}，两边条件相同，传 metric、direction 为 higher 或 lower，可加 minGain 或 threshold。视觉对照用同尺寸 PNG，kind=visual，填写一致的 camera、afterCamera 和实际审阅者 by，确有改善才给 judgment=better。单句结论、不同视距、相同像素、缺文件均不算。checks 仍须单独核验保持项、技术及交付。选择后重新构建、打开成品。区分仅样板、可复用和待验。


## 新题实测补充

- `trial13/field/ordinary` 是风簧记录仪的普通工程。压力控制可给受力片设 gain、bias、elasticity。可选 landscape.kind 为 basin，ground、stone、drift 用十六进制数字控制干涸盆地、岩石和飘尘。plot 取 input、center、width、height，按实际偏心轮行程在世界坐标绘一条最近四秒的记录，适合固定仪器。标签遮挡时给对象 tagOffset=[0,-39]。明亮背景设 lightUI=true。原稿是 standard 时，精修授权范围需含 texture 且命令 texture=true 才升级到投影贴图。
- `trial13/rain/ordinary` 保留旧式可拖柔性创作。每片开放色带都须在意图文件声明边界。旋转轴端点用 c.form.profile。需要暂停时松手保留用 hold。行为输出可给每个坐标添加 samples 数组，含 2 至 128 个等间距样本，两端必须对应 range，支持一个输入控制曲线轨迹。适用于沿变形曲面走的水珠，须在导出后回读中间位置。

