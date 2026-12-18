# Genovate 1.1 · 让用户能动手试

## 交付路径

在技能根目录使用 Node.js 22+。首次运行 `npm ci` 和 `node scripts/genovate.mjs doctor`。每个输出使用新目录。现有工程先保留原件。用户只想讨论时不调用构建器。

```sh
node scripts/genovate.mjs build --project examples/europa --out work/ice
node scripts/genovate.mjs verify --dir work/ice --browser
node scripts/genovate.mjs continue --request lineage.json --id 1 --out work/descendant
node scripts/genovate.mjs build --project work/descendant --out work/child
```

`verify --browser` 需要本机可用的浏览器。送出整个成品目录。网页可离线操作，独立 GLB 带几何、材质和代表动作。高精稿的同目录 model.glb 是母版，网页内嵌纹理降采样副本。再次创作要保留 source。动作输入、书签和分支需另存。不要把浏览器的实时解算、按钮和世界说成通用 glTF 播放器里的功能。

## 先确认一个玩法

从用户的语言确定身份、环境、支撑、驱动和禁改项。用一句话说明可以动手做什么、会看见哪里跟着变化。开放简报先用三个低成本草图比较至少两种组织方式。旗舰可扩展至约十个草图，精选不超过三张给用户。选好后才建高模。用同尺度正背、剪影、斜视和两个识别区域检查，按实际画面修正最重要的问题。用户已指定构型的作品保留其组织。日常物品只需自然的交互。

|需求|在受信工程中参考|实际操作|
|---|---|---|
|单轴开合或直线移动|examples/letter、kit/shared/drive.mjs 的 hinge、slide|标出轴线、限位和离轴抓点，反拖与松手|
|复合轨道或先后联锁|examples/tambour、transit 的 profile|用归一行程定义从动件的停留段，先接后放，反向同样有效|
|机构与转向|examples/shuttle、press|保留周期相位，偏心轮可正反转，滑架死点不跳支|
|负载与接触|examples/heliostat|拖爪、转肘、改变重量。先演示一次空抓，接触后再搬动|
|连续体与局部传播|examples/leviathan、vent、shoal、chorus|指定信号邻接和源端。刺激、保持、撤离、反向，再切断中继对比|
|世界与跨代书签|examples/europa、kit/generators/colony.mjs|加压至中途，移开壳，先体验新世界，再比较变体|

新作品在 design.mjs 通过 c.describe 登记有实体的部件、角色和锚点。返回 drive 或 field，已有 parts/drive.json 优先。drive 的 inputs 给出 id 与用户标签，mechanisms 负责写入各自的位置或旋转，handles 用 part、input、mode、anchor、axis、travel 或 sweep 绑定真实抓点。field 用 sites 标出触发点、edges 给出有向路径、actions 选出受影响的局部轨道。未声明的轨道沿用原动作。一个属性只留一个写入者。不要新增题材分派器。新项目用受信构造代码和数据组合。

在交付网页暂停，直接拖动圆点，观察从动件与未关联部件。方向键微调，Enter 切换，Esc 取消拖动。再试动作切换、回到播放、展开与复原。解释原理时用“为什么动”导出此刻的说明图。对连续体使用剥层，复杂分组装配提供整机视图，检查拆离件停止联动。用户选择保存这次操作后，将下载的 take.json 放进工程副本的 parts，重新 build 并回读 Gesture。一次保存对应当前片段的一段短操作。切换前先保存想保留的段落。不要自动把试探动作变成长期偏好。

## 世界与偏好

霁渊的五种场景共用局部场、响应和谱系。拖动场源，查看受影响的器官，在洞穴还可以调凸岩位置。先看同一身体在新世界的表现。打开「沿此形态继续」，比较原控制、仅改形态、形态与控制联合调整的开口、暴露和时间。它们是创作代理。点击选择才创建后代。原件、后代可分别保存网页及下载谱系。continue 读取 colony@1 谱系，省略 --id 重开当前节点。父子关系须能从前一图和操作还原。保留父源与稳定编号，重算新增部件、传递路径和手柄，不能只改谱系文字。

用户说「第一版外形、第三版动作、减少花瓣感」时，可打开历史缩图分别选取或输入短句，显示已识别项。确认指向本工程的版本。支持项目、分支和单轮范围，单项撤销、暂时停用及清空。未识别的语义由 Agent 根据实际造型处理。任意工程的跨轮要求用 [story 的选择、锁与分支](create10.md) 延续，避免跨项目自动学习。

## 结构与行为遗传

一般项目沿用 story 的 prepare → 查看候选 → choose。使用当前 session、branch、head、epoch 和原样 shown，按实际来源填写 by。重复提交沿用原 decisionId。旧页面先刷新，不能覆盖较新的选择。形态依赖记录在 parts/morphology.json。保护字段写进锁，候选生成前检查，成品再核实。完整观测和代理初筛分开，改变同一输入下的传播可以单独作为行为变化。

- 移动工厂可在 evolve 的 options 中用 task 为 underbody 和腹下目标选新抓取结构，或以 settle 调整握持。保留承重站和配色锁。测量真实末端，失败时记录尚差的距离。
- 使用 import 引入完整供体成品，用 breed 的 options.transfer 指定 [{"from":"response"}] 供兼容的承载机构借用反应。供体只作为数据读入。波形、接力、皮肤和成对替换使用各自的兼容适配器。缺失接口要解释，部分接受要显示损失并由用户明确同意。
- 用 action 为 record 的决定携带 take 对象，保存可重放分支。换形后重求动作，不能将原节点轨道直接贴到新身体。通过 story --out 导出可重开历史，供体只保存必要数据。
- 群落图的 Duplicate、Branch、Split、Fuse、Mirror、Relocate、Differentiate、Remove 由 kit/shared/organism.mjs 的 rewrite 组合。先在副本上改，检查源端、可达性与锁。镜像修正手性，分化后允许单独继续改。不要向用户暴露八个必填选项。

## 静态导入

```sh
node scripts/genovate.mjs import-glb --file object.glb --out work/inspect
node scripts/genovate.mjs import-glb --file object.glb --request binding.json --out work/moving
```

从第一步网页查看命名组并选择固定组、移动组、轴上两点和抓点，保存绑定，再进行第二步。旋转 range 用弧度。只接受符合限制的自包含静态资产。单网格只能整件观察。手动确认分组、轴线和限位，不推断隐藏机构。

## 限时精修与部署

只在用户授权的复杂单件上使用。开始构思时由受信宿主调用 kit/budget.mjs 的 begin(独立目录, brief.id, 毫秒)，原 60 分钟预算继续有效，v1.2 共用上限 7200000 ms，按[精修入口](create12.md)绑定源版本与范围。后续设计、构建、验证、返修和交付共享同一文件。宿主把文件路径放入 GENOVATE_PRECISION，工作目录设为 GENOVATE_WORKSPACE，队列项使用 profile 为 precision、action 为 build。执行 `node scripts/jobs.mjs jobs.json 结果目录`。普通构建继续使用 standard 或 extended。不要把浏览器或用户上传的路径直接作为预算凭据。

用 remaining(保留毫秒) 检查绝对截止，progress 写入阶段和可打开的成果。用原文件恢复，创建同路径后缀 .cancel 的文件可取消。只保留上一可用版与最佳版。优先对比关键装配、背面和极限姿态，最后集中处理 2–4 个身份区域。驮昼可在基因副本中开启 serviceGear 与 finishHD。只加像素没有可见收益就收束。预留验收打包时间，超时返回可恢复草案并标明缺项。

生产队列须置于受限容器，隔离租户和工作目录。只允许运行信任的构造器。新编写的工程先在受信本地开发，审核后再纳入队列。供体不执行代码。无需 Blender 或 SolidCraft。启用高精版本要为 CPU、内存、纹理和离线包预留空间。
