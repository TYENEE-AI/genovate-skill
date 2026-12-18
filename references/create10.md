# 同一工程里的创作、选育与融合

v1.1 的直接操纵、环境、录制与精修入口见 [新作指南](create11.md)。本页保留完整历史命令。

在安装目录运行 Node 22 以上和 npm ci，随后 node scripts/genovate.mjs doctor。完整输出放工作区新目录。只运行已信任的设计代码。成品 index.html 能断网打开，model.glb 携带动画。网页额外提供导览、拖动、分层和整机展开。交付时保留 source，继续育种还应保留整个故事。

## 从一句话到作品

「做一个用回声织幕的洞穴向导」先确定主孔与收声路径，再比较承力环、分叉拱或分布式阵列。明确指定的作品直接做。复杂造物可读 examples/chorus、heliostat、shuttle、vent 的设计与局部配置，选择适合任务的机制重新组织，避免用已有模型换名。一个简洁小物也可以只有一个动作，不用强加机械外形和仪表。

- 造型。把轮廓、主孔、负形与功能先画在同一视角。用 c.form.panel、loft、c.mech、c.strider 或 c.skin 实现构造。部件命名保持稳定，动力从谁传到谁写入 c.describe 的 edges。配对组件用 parts/modules.json 登记接口，parts/morphology.json 把编辑字段、依赖、局部锚点、尺寸单位与改写规则连接到实际实体。给特定部件的性状可在 observe.json 声明 focus，使用 node、共享的世界坐标 center 和 span。确认近景确实能读到变化。
- 动作。从触发、蓄势、执行、补偿到复位。给薄片和连杆声明 motionPairs，例如 [{ "pair":["filmR0","filmR1"],"gap":0.018 }]。只测真实风险对。旋转件和有间隙的滑架要读回成品的极值。动作切换接触链见 heliostat 的 body.contacts。
- 表面。改变轮廓的孔和齿保留几何。focusBake 的 low 为真实网格，owner 为归属，zoom 为近景倍率，recipe 参考 shuttle。先比较素面与斜光，再决定增加分辨率。保护的区域登记到 appearance.inherit.protected。不要把活动邻件烘到外壳。
- 一键爆炸。为 inspection.global 指定 reference、groups、pose 和关键 labels，固定参照与移动组共同覆盖全部实体。连续皮膜与骨架同组。沿真实安装方向退出，每组给出 order 和 travel。只让自洽的传动组在展开后继续低速运行，见 shuttle 的 demo 和 explanation。完成后打开网页看中间态、终态和复原。只有局部检查时说明限制。

## 保留一部分，再变一部分

```sh
node scripts/genovate.mjs story --project examples/chorus --run work/echo
node scripts/genovate.mjs story --run work/echo
node scripts/genovate.mjs story --run work/echo --request work/decision.json
node scripts/genovate.mjs story --run work/echo --out work/archive
```

第一次命令创建正式初稿。第二条随时读进度。第三条每次提交一个 JSON。第四条把分支和双亲导出到新目录，再以该目录为 --run 重开。需要预选时用 concept，之后复用同一套操作。

```json
{"decisionId":"previewA","by":"agent","expected":{"session":"从上次结果复制","head":"start","branch":"main","epoch":0},"action":"prepare","mode":"evolve","options":{"preserve":["aperture"],"structure":{"rules":["split","flock","islets"]}}}
```

「留住中间的洞，换个支撑」在原件旁给最多三张卡，让人只做一次选择。显示相对原稿的变化、代价及保留项。人选填 user，明确委托代选才填 agent 并交代理由。新决策使用新编号。expected 总取最新四个值，choose 带回准备时返回的 batch 和完整 shown 数组。以下均为合并入上述外层对象的负载，替换旧 action 等字段。

- 选中稿用 {"action":"choose","batch":"previewA","shown":["E1","E2","E3"],"pick":"E2","reason":"保持大孔的悬浮阵列"}。不喜欢就保留当前稿，用新编号重新 prepare 并变更 options.batch。两个候选共同繁衍可使用 [多亲交互会话](selection.md)。
- 只改色用 options.mutable 为 ["palette"]。只调行为用 mutable 为已登记的动作字段并加 behaviorOnly 为 true。用户点名修改「去眼」用 {"action":"edit","edit":{"source":"rim","operation":"parameter","set":{"eye":0}}}。锁冲突时保留原稿并说明放开哪个约束。 
- 「借另一件的节奏和翼组」用 {"action":"import","product":"另一成品目录"}，其 decisionId 作为 donor。只读供体数据和 GLB。随后 {"action":"prepare","mode":"breed","donor":"echoB","options":{"transfer":[{"from":"motion.frontPhase","to":"motion.orderAndLag"},{"from":"moduleGraph"}]}}。照常 choose。借区域配方可用 {"from":"surface","sourceRole":"skin","targetRole":"inlay"}。缺口、驱动或单位不合时保留原稿，解释替代方案。只有明确接受部分迁移才用 allowPartial 和选择时的 acceptPartial。
- {"action":"back"} 回上一版，继续改即开分支。{"action":"checkout","branch":"main"} 回原线。同一已提交决定可原样重试。过期先重读当前稿，不能默选新候选。失败预览换新批次。打开 rounds 下当轮的 index.html 可回顾候选。
- 旧工程用 story --project 指向受信任的旧成品或源目录，在新目录生成副本。先查 capabilities。旧成品无源只展示，不推断可编辑端口。缺模块图时保留原来的参数与动作，确实需要局部变化才在副本上补图。0.9.x 的历史不在新目录内自动重写。

## 宿主和部署

Codex 把含 SKILL.md 的 genovate 目录放入技能目录，Claude Code 放入项目 .claude/skills/genovate，OpenCode 放入项目 .opencode/skills/genovate。若宿主通过注册表接入，注册 SKILL.md 和安装工作目录。依次试「做一个能开合的灯」「保留灯罩，只改节奏」「借另一件表面」「导出并重开」。宿主负责自然语言与操作授权。上述步骤是接入指引，实际发现和端到端运行仍需各宿主验证。

本地与受信任的独立工作区可使用 story。共享服务器每租户独立容器、禁网、只读运行时、独立输出目录和资源限额。scripts/jobs.mjs 的队列只接收其白名单操作。仅重型作品设置 options.budget.profile 为 extended。目标超出预算就交付最后成功稿并说明限制。GENOVATE_DISABLE 可按需关闭 edit10、dynamic10、breed10。无需 Blender、SolidCraft 或常驻 GPU。
