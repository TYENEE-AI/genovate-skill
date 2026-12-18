# 1.7 变更来源

沿用 [固定版本清单](upstream-map.json) 与根目录 THIRD-PARTY.txt 的 MIT 声明。本轮另按下表中的上游分支和原始文件 SHA-256 固定所读的源码快照。文件指纹只用于追溯上游，不参与创作或回放。

|上游与文件|使用方式与撤回边界|行为对照|
|---|---|---|
|wheresryan22/anatomy main · kit/tube.mjs · bcb3cc360f6d83e6a5753f4c464b4587ab7965028b05a5d58e285abce58667c9|直接提取 runsOf，kit/viewer/leader-route.mjs 将屏幕投影遮挡转成互补可见区间|拆到半程，引线经过其他组时断开。无法可靠投影时退回边缘文字|
|apekshik/anymachine main · stilt/clash_check.py · 5399156c276df5e092b49b12e185d7ef5d1f964b4ec42013ad575e6bbedbee1a|scan_action 改写为 kit/inspection/scan-action.mjs。三角对 BVH 只遍历指定部位。记录首帧及最差帧，保留初始数，细销改用比初始更多即报。检修窗口及线路独立建模，未移植 Blender 管线|在有风险的局部设计上用 scanAction，传入网格对、设置姿态的回调和采样数。直拔和偏拔各 25 帧。离散结果不保证连续无碰撞|
|elvarofficial/teardown main · sims/kit/director.js · 212507760f382f483a1969a967854890032449fa1f5147a71913279dc6b8375f|取 pre 的事件乘性取景思想，overview.mjs 导览以聚焦阶段代替节拍，取消持续漂移。纯手动和减弱动态跳过|放大期间手动介入，回装回到操作者机位|
|AirsupHQ/machine-skill main · kit/lab-kit.js · 6b6bf13e2f146eb725547538ce9700b0926b63885528cf8ed5f7b85cadb7f236|复用已随包移植的 math.mjs 积分和渐近函数。用于 shared/support-task.mjs 悬挂、exchange.mjs 局部反馈|关掉 suspension 或 exchange.write 对照原动作|
|d3fc/d3fc master · packages/d3fc-label-layout/src/greedy.js · 839a9a3227c5d43e8f75fc0bc25f9f4d49e6dad57fb8f1f5b84a34ef9318f79c 及 util/placements.js · 569fdeb1b259a847fc9b8be169a5a2e31cb1a1e2ee4cc188beba69dbe2a3b8f5|借鉴贪心候选位置与重叠代价，改写为两侧栏、上一位置和控件占位，无 D3 运行依赖|窄屏中途反拖优先主链，标签避开选择控件|

没有引入额外运行时、上游演示或外部字体。保留原始 GLB、现有轻图集、刚体批次、脚底接触阴影和键盘替代入口。未将压缩解码器、整屏后处理或网页布局框架变成必需项。