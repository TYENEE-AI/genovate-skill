# Genovate 1.2 · 先定方向，再按需精修

## 先听意图

先区分讨论、Create、普通编辑、Evolve 和 Breed。制作深度独立。用户说工业、怪异、复杂或“挺喜欢”都按普通预算处理。明确快速先做预览，明确拒绝则在该范围停止推荐。让 Agent 根据当前对话和可见版本解释意图，入口 `node scripts/genovate.mjs intent --request intent.json` 只辅助判断。选项由宿主生成，不要求用户填写。

```json
{"text":"第二个的轴座有点单薄，精修一下","source":{"project":"kite","revision":3,"candidate":"E02"},"scope":["craft"],"keep":["stroke"],"targets":["侧看叉耳完整","展开后仍可手摇"],"visible":true,"defect":"后侧没有挡圈"}
```

优先遵守明确锁、当前要求、项目已采纳偏好、情境推断。候选编号绑定展示轮，两个“第二个”冲突只确认一次。看见目标视距的具体缺陷、有明确收益且目标已定，才在停顿处建议。预览和标准档分别直接执行，confirm 时给“开始精修 / 保留当前稿”，说明范围、保持项、上限、达标即停、旧稿保留。已有明确范围、授权和上限时直接做。控件导出书签是请求，不能签发任务。多件共用用户明确的总时限。永远不按候选数量复制时限。

## 开工与收尾

受信宿主调用 `kit/refine.mjs` 的 intent 和 openRefinement。在宿主私有目录保存同一份预算、progress.jsonl 与 refinement.json，禁止把目录或许可传给后代。把 story 返回的 session、head、branch、epoch 及当前 brief.id 对应的 project 和 revision 加入 source。scope 指认可改的性状或 design 字段，keep 指向锁。先向用户解释部位，再由宿主映射为字段，禁止原样执行下载内容。

```js
const plan = intent(input)
const task = openRefinement(privateDir, plan, {
  authorized: confirmedByHost, deadline: parentDeadline, jobIds: ['seat2']
})
const step = task.step(45000)
if (step) {
  // Pass step.env to a trusted, reviewed build and enforce step.timeout.
  // For story use action refine and decisionId seat2 under the starting snapshot.
  task.clock.progress('复查局部', 'preview/index.html')
}
```

一次最多 7,200,000 ms，允许更短，旧 60 分钟按原截止继续。直接做成品从构思起算，途中升档记录常规阶段另计，整体限时包含已花时间。截止取父级与用户更早者。无可用工作窗口即停止可选工作。收尾用 task.delivery() 的剩余时限，避免重复扣预留。实际构建、浏览器回读、返修、导出、打包都计入。仅在完整技术、保持项和交付检查通过时置 checks.technical、locks、deliverable 为 true。每轮调用 task.assess({version,observed,checks,improved,method,defect,preview})，observed 为每个已实现目标到具体证据的映射。首次已有合格成品也可直接提交。连续两次无收益换方法，再无收益退回最佳稿。失败或用户要求立即交付调用 finish('failed') 或 finish('deliver_best')，取消用 cancel()。达标不等满时。只反馈阶段、可用版本、主要问题和停止方式。

## 制作与继承

- 默认做一件完整可玩的作品。复杂题用三种身体组织灰模判断方向，再看背面、工作峰值和两处接口。六种语言和接合方法见 [方向](direction.md) 和 [制作](craft.md)。结构、动作、语言和配色分开。每个用户只需要看一条最短玩法。
- Create 直接构建，跨轮用 [story](create10.md)。import 供体只读 GLB 和数据。prepare 的 mode 取 evolve 或 breed，choose 按原 batch、shown、pick 和 expected 选择。候选最多三个。preview 仅供观察，trial 可含行程和端口检查，正式离座和导出仍待验证。拒绝项和自动筛选不算用户偏好。无合适方向可回原稿。
- 局部精修使用 action refine、set 修改基因、design 修改 craft、language、finishTints、presentation 或 plausibility。共享开始版本、保持项和 jobIds。只在构建与回读成功后切换。晚到结果返回 retained 和 preview，展示对照后以新 decisionId 执行 adopt 并指定 node。撤回用 back，切换用 checkout。精修不增加代数。旧作品没有可编辑声明时先用副本提取真实变量。不要擅自执行外来 design.mjs。
- Evolve 的环境下载带 source 与 environment。作品的 traits.environments 按环境提供 body、control、left/right 的性状方向 ±1 和 tradeoff。用户选择才保存，临时外力从不写入设计。缺声明时明确告诉用户并在可信源副本中添加可观察效果。偏好用保留、少一点、换个方向，来源和作用域随项目保存。未生效的文字需说明。
- Breed 请求 transfer 可用 {"from":"delay"}。双方声明 traits.delayPort 的 role 与 tracks 两条先后动作轨道，接收端另有 key，单位秒，列入 behaviorTraits。从供体 GLB 取相对首次 5% 行程之差，在试件及导出 GLB 复查。轨道、行程或姿态无可比性就拒绝。配方借用可用 {"from":"craft","source":{"role":"support","port":"bore"},"recipe":"fork","target":"axle"}，由 traits.ports 的 id、role、port、accept 与 parameters 白名单重建。无法映射可在 allowPartial 下预览，其后需明确 acceptPartial。报告差异读取 lineage.json 的 actual、changes 与 proof，不用缩小摆幅解释速度变化。
- 导出 story 仅带已存分支、相对路径和作品。保留源、动作、制作配方、用户明确采用的操作和供体数据。GLB 携带动作，手动操纵、续代、展开及环境响应在网页或宿主。打包前关闭网络验证网页并在新目录续改。真人视觉盲测、首次使用、实体设备和三种真实宿主另验。

## 作者接口

沿用 [1.1 行为](create11.md)。drive.inputs 支持 stages.default 或按片段名的 [相位,值] 数组。drive.tasks[片段] 按 at 升序从 0 开始，label、drive、contact、hold、release、handover 表达讲解、输入、支承、安全停靠、交还许可与交还秒数。刺激用 drive.stimulus 的 verb、world、ports 和可选 stopAt。单个端口包含 input、x、gain，可给 lag、attack、recovery、directional。坐标为局部横向 −1 到 1，时间以秒计。作用和恢复是程序化行为。手动与自动复用同一解算，导出快手势保留原时长。组内独立输出用机制的 outputs、requires 与 independent 描述，依赖脱开就不开放手驱。近景可拖、方向键、B 翻面、Esc 取消。用 motionRegions 的 roots、neighbors、inputs 和可选 times、gap、contacts 检查相对运动，近触另在 motionPairs 中声明自适应加密。不要把离散抽样解释成连续物理保证。
