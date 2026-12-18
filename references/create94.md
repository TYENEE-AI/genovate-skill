# 从一句话到可以继续改的作品

## 与用户说话

先用一个具体画面回应。例如“我会让山谷先黑下来，再从地层的缝里一点点升起日光。”把用户明说的特征记作保留项，把你的推断当成可撤回的选择。用户说“别这么机械”时，先试着去掉外露铰链、让运动从一片连续的表面传过去。问“哪个更好”时直接推荐一案，指出可见依据。用户没有要求选型时，内部比较后只交付一件。

“还是原来的好”先找上次满意的节点。若用户只否定开口，就只改开口。一轮收到多条意见，先说明一处保留和一处主要变化。确实冲突时只问影响最大的那个问题，如“封住这里会失去你想保留的月牙缝，要不要只收窄两端？”选择页备注由 Agent 在副本中执行，回建后才说“已改好”。

## 先选形，再做局部

沿用 [造型与精修](form93.md) 的 intent。复杂题的三案应改变承接方式、负空间或展开原理，旧稿留作额外对照。分别用 c.direction 实现，c.proxy 只降采样。比较时可以先不指定 selected。用尚不存在的输出目录。

    node scripts/genovate.mjs study-form --project DRAFT --out STUDY
    node scripts/genovate.mjs choose-form --project DRAFT --run STUDY --out PICK --id ID --shots hero,turn,peak --by agent --reason "实际画面中的取舍"

改造旧作时，给 study-form 增加 --baseline 原成品目录。原稿按相同尺度单列，若保留它，直接沿用原工程。intent.focus 的首个部位会另出正光和侧逆光局部图，不纳入全局评分。查看候选 PNG。缩小时先看到什么？动作途中有没有挤掉负空间？力或形变从哪里传过去？审片要看落选案。没有看图能力就保留待审状态。按画面定位最差的一处，针对性调整，最多两轮。用户点名方向时记录真实来源。单处局改或只需要一个明确形态时可省略三案，直接写设计意图。

- c.form.loft 的 align 取 nearest 可自动对齐截面起缝，corners 适用于角点按逆时针对应的多边形，默认 seam 尊重作者起点。c.form.sleeve({spine:t=>[0,t,0],sizes:[[.26,.14],[.18,.12],[.21,.13]],up:[1,0,0]}) 生成渐变的圆角承接体。它是实体，不能代替空心套筒。
- c.form.shell(path,t,{adaptive:true}) 在曲率变化处收窄壁厚以避免反折，t 可取随采样变化的函数。检查 geometry.userData.wall。保持孔口，异动部件不能焊死。自然分支可用 c.implicit 只融合相同运动域的根部。
- 投射组可加 mix，例如 {"normal":0.6,"ao":0.5,"color":0.8}。只调一个组。比较同光局部，去掉抢视觉重心的装饰，保留几何轮廓。通过 c.dynamics.response(t,{start:.2,rise:.7,hold:.3,fall:1,echo:.14,period:4}) 让同一动作在不同部位延迟触发。保持首尾兼容和重复拖动可逆。
- inspection 的 goal.joint 可写两个 {part,at:[x,y,z]} 或 {part,anchor}，位置为部件局部坐标。用 goal.reveal 指定需要打开的单个组名（字符串），goal.explain 一句提示用户看哪里。suggested 组可加 lift:[0,0,.06] 表示先沿局部正 Z 让出整件对角线的 6%，再到轴向终点。space 为 world 时用世界方向。只想看连接时可设 goal.task 为 locate。保留参照件，分别看半程、终点和反向，已有原位或剖面足以解释时别强行散开全部部件。

## 新作接入选育

有旧工程先运行 node scripts/genovate.mjs capabilities --project DIR。declared 仅表示有声明。创建时直接在 design.mjs 读取参数，例如 const g=c.genome??{reach:1,lag:.2}，在构造和动画中实际使用。旧自由脚本只在副本中提取，默认值应再现原作。不要把只有 GLB 的文件当可重建设计。

在工程外准备一份请求，替换示例动作、坐标、部件、范围和采样时刻。时间用秒，center 和 span 应容纳所有关键姿态。track 可省略。扁平对象可用 view 选 top，竖直薄面用 side 或 front。未指定时，若主视明显侧对着观者，会自动比较其它方向。

```json
{
  "adapter":"veil@1", "clip":"Breathe", "center":[0,0,0], "span":4.5,
  "stage":[0,0.45,1.3,2,3.1], "track":"tip",
  "traits":{
    "reach":{"label":"帆缘长度","value":1,"min":0.75,"max":1.2},
    "lag":{"label":"卷起延迟","value":0.2,"min":0,"max":0.5,"behavior":true}
  }
}
```

    node scripts/genovate.mjs prepare-evolve --project PICK --request RULES.json --out READY
    node scripts/genovate.mjs evolve --interactive --project READY --out ROUND

prepare-evolve 在可信工程上实际试变，保留能改变轮廓或轨迹的控制量。previewed 表示代理通过，partial 时查看 results，修正观察时刻或构造。不要把无效旋钮交给用户。用 [选育](selection.md) 的 choose 取返回的真实候选，在测试副本上完成 build 和 verify，核对原作、实际动作、保留项与可见差异。用户没选时交付 READY 的默认作品，别擅自替换成测试后代。若只是局部表面变化，改用已有表面观察器。能力不足时交付能用的部分并说明。

只在供体和受体都声明匹配端口时用 [融合](studio.md)。无法借来节奏时可以说“这件只能整体快慢变化，还不能让每片分别起动。我保留了原动作。”不要把调整速度说成继承完整节奏。
