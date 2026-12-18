# 从一个动作开始创作

先给作品找一个有意思的动作。让第一次打开的人能在作品上直接尝试。可见后果来自同一份状态。讨论时可只做构思。开始制作时交可玩的普通稿，用户选定后再扩展。无需另装设计类 Skill。

## 交给谁

- Genovate 维护配方、分支、模型、场景控制、局部修改和交付。用 Node 22+ 在本目录执行 `npm ci` 和 `npm run doctor`。静态生成可用 `npm ci --omit=dev`。审片工作机另需本地 Chrome 和开发依赖。读取附件见 [inputs](inputs.md)。所有命令使用新输出路径。
- Studio 管账户、文件权限、自然语言、当前工程、作业授权和取消。`node scripts/studio.mjs ./workspace 8788` 启动本机示范，第一次打开某一题材时生成该工程。在终端给出的地址操作。它使用本地关键词，只处理明示操作。追加 `--read-only` 可限制提交。只在受信工作区运行。
- Artifact 由 manifest、model.glb、source/viewer.json 与可选创作源组成。独立页可断网体验、下载模型与操作记录。继续创作用工程 ZIP，保留原版本、供体和可用分支。单个 GLB 只提供模型、材质和已烘焙动作。不要承诺它能保留环境求解器。

```sh
node scripts/genovate.mjs build --project examples/prism --out work/plain
node scripts/genovate.mjs story --project trial13/sonde --run work/story
node scripts/genovate.mjs artifact --dir work/story
node scripts/genovate.mjs export --dir work/story --out work/creature.glb
node scripts/genovate.mjs export --dir work/story --out work/play.html
node scripts/genovate.mjs export --dir work/story --out work/folder --format directory
node scripts/genovate.mjs export --dir work/story --out work/history.zip
node scripts/genovate.mjs restore --file work/history.zip --out work/reopened
node scripts/genovate.mjs viewer-sdk --out work/viewer.js
```

单件也能导出 ZIP，仅含该版本。大工程可省去非当前节点的冗余网页，恢复时按包内模型和参数本地重建。当前 ZIP32 实现限制 4096 个文件、压缩前后各 256 MiB。超过时单独导出选定作品并保留原工程。恢复到空路径，出错保留旧目录。示范重开已有工程时，先关服务，将受信的听潮栉故事恢复到新工作区的 ice 子目录，逐光廊同理用 light。再启动新工作区。未知来源只做隔离读取，不直接执行 design.mjs、附带网页或脚本。不要把私密原件、宿主密钥、聊天、预算授权或原始提示归档到 parts。归档前查看 brief 和决策原因中有无私密文字。

## 接入自己的平台

脚本以普通 script 加载 viewer.js。宿主按同一个 ref 读取资源。Node 端可用 kit/delivery.mjs 的 resolveArtifact(dir, nodeId) 读取。只向前端传 ref、manifest、viewer 和完整 model 字节。不要把服务器目录、源码、授权和第三方 HTML 放进视口。

```js
const v = await GenovateViewer.mount(container, {artifact: {ref, manifest, viewer, model}})
const off = v.on('partSelected', e => updateSelection(e.selection))
v.pause()
const capabilities = v.getCapabilities()
if (capabilities.environment.includes('berg')) v.setEnvironment({berg: 0.32})
const context = v.getContext()
// 仅当用户需要“这个角度”时才捕获单帧
const png = v.capture()
// 在另一版本就绪后
await v.load(nextArtifact)
off()
v.dispose()
```

容器要有实际宽高。内部独立文档运行 Genovate 提供的程序。宿主需允许本地程序、同源空白子框架和模型数据。环境值按对象声明行程归一到 0–1。支持 play、pause、reset、selectPart、explode、restore、getTake。订阅 ready、error、interaction、partSelected、takeAdopted。加载前注册首次状态可用 mount 返回值直接读。取 context.selection 回答“这里”，最近一次操作配合 scene.result 回答“刚才”，view 定位“这个角度”。切换时核对宿主自己的加载序号和工程 expected。只读仍允许观察，服务端拒绝写入。

## 修改、选育和重组

依 [story](create10.md) 读取当前 session、branch、head、epoch。条件提交沿用一个 decisionId，超时重试原请求。局部改动使用 `{"action":"edit","edit":{"instance":"bladeA1","role":"取自选择","length":0.81,"tint":"#24aa77"}}` 并补齐 expected、decisionId。length 是相对配方的倍率，仅支持独立鳃桨和新增末端，范围 0.65–1.35。不要用显示名称猜实例。角色消失或有独立子件时重选。现场记录先回看，采用仅改变当前页面。将 getTake() 或下载记录交给 story 的 record，写入成功后才说已存档。可在提交前设 take.fixedPath=true 将支持的现场根位姿写入 Gesture。标准导出默认原地播放。

选育输入当前 scene 的 objects、locks、field、world。最近一次环境拖动可叠加 context.scene.stimulus 的初值和稀疏事件。用同一起点试演原体、形态变化、控制变化和功能重组。出现受阻却复现不出时只报告这次没再发生。选择后再精制，保留原代。使用 [现场设计](field-design.md) 比较边界、首触、运动与恢复。录制跨代按实例、角色、轴与行程核对，不相容时回原节点看原片。

跨构造器示例用 examples/prism 发起 story，另建 examples/feeler，import 供体，再 prepare mode=breed、donor=导入节点，choose 所选 B1。用侧边障碍试探触臂并观察支撑足。由受信生成器重建支路。仅声明兼容端口的组合可移植，不加载供体代码。examples/relay-archive 展示偏载，examples/foldwell 展示沿褶面排水和剥层。新题改动设计函数、锚点和可遗传特征，不要把所有题材强制转为行走生物。

## 精修的退出条件

在 kit/refine.mjs 用 intent 区分普通、定向与探索。先拿到明确版本、范围、保留项、可见目标和批准时限。仅受信宿主调用 openRefinement，用户文件不能授予权限。最多两小时，按整个作业最早绝对截止计时，含排队、浏览器、失败、重作和交付。切代先暂停，保留原支或明确转移，转移不重置时钟。检查 step 许可和交付余量，取消立即保留上次可用稿。

先用 compare 比同版初稿与替代方案，锁定机位、投影、时刻、灯光和初值。观察者查看实图后用 kit/refine-evidence.mjs 的 reviewPair 分开记位置、收益、代价、判断。用 assess 与当前最佳比较。定向修复达标即停。探索模式用 revisit 检查反面、峰值和反例，对剩余高价值问题换一种机构。无第二种可行解时说明证据不足。仅在实际文件可重开后调用 finish。记录真实耗时、没解决的部分、参照稿及最终交付。不等待用满预算。

