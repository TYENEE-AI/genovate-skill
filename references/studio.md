# 用自然语言探索和融合

v0.8 多轮探索默认走[交互式选育](selection.md)。下文保留旧版单批命令，供旧任务、显式批量筛选和兼容测试使用。

普通 `build` 不需要基因。先把意图写进用户项目，再在项目副本中工作。首选最近的源工程或成品中的 `source/`。下面以技能根目录为工作目录，输出路径请改为用户工作区中尚不存在的目录。浏览器只做离线比较，不要求用户安装前端开发环境。

## 最短路径

```sh
node scripts/genovate.mjs concept --project examples/rift --out JOB/concepts
node scripts/genovate.mjs choose --run JOB/concepts --id C2 --out JOB/lamp
node scripts/genovate.mjs evolve --project JOB/lamp --request examples/rift/parts/evolve.json --out JOB/round1
node scripts/genovate.mjs choose --run JOB/round1 --id E04 --by agent --reason "保留轮廓，动作更从容" --out JOB/selected
node scripts/genovate.mjs build --project examples/brine-iii --out JOB/donor
node scripts/genovate.mjs breed --a JOB/selected --b JOB/donor --request examples/rift/parts/breed.json --out JOB/cross
node scripts/genovate.mjs choose --run JOB/cross --id B1 --out JOB/final
node scripts/genovate.mjs build --project JOB/final --out JOB/release
node scripts/genovate.mjs verify --dir JOB/release
```

每次按返回的 `choices` 取真实编号，E04 只是示意。先把 `page` 作为本地链接展示。使用 `--id parent` 回到母本，重新 choose 可从同一轮分叉。用户通过页面选择时用 `--choice FILE --by user` 替代 `--id`，也可直接按聊天偏好选并记录来源。阅读备注中尚未执行的修改，在选定项目副本中兑现，不能把保存意见说成完成修改。只想选型时到这里为止。需要成品才继续 build 和 verify。

## 如何把创意变成可调工程

不限制建模方式。先按 [构建接口](build.md) 写专属工程，提取确实会影响画面的少数自由量。现有作品用 revise 后添加下列文件。用原始值重建一次，确认主形和关键动作仍在。没有可调源文件时，先重建用户需要的局部或直接做新作。

- `parts/genome.json` 是纯数据，写 `{"schema":"genovate.genome/1","adapter":"my-lamp@1","bend":0.25,"width":1}`。在 `build(c,brief)` 里读取 `c.genome.bend` 等值驱动几何和运动，复用已有设计脚本。适配器版本由项目声明。不要执行用户提供的脚本、路径或字符串表达式。把外来模型和基因放进可信模板或受限作业容器，不要把本机 CLI 当作沙箱。
- `parts/traits.json` 里声明同名 adapter、可调数值、全项目共用的正交取景边长 span、中心 center、三个预览秒数 stage、三组候选。下例配合上面的基因。可加 `clip` 指定预览动作。`c.proxy` 为真时可降低分段、略去螺钉等，保留关键形状、各姿态和探针。禁止用不同造型代替。缩略图是小样，正式 GLB 独立复测。

```json
{
  "adapter":"my-lamp@1",
  "traits":{"bend":{"label":"弓高","min":0,"max":0.8,"kind":"number"},"width":{"label":"翼宽","min":0.5,"max":1.5,"kind":"number"}},
  "defaults":["bend","width"],"span":5,"center":[0,0,0],"stage":[0,1.2,2.5],
  "concepts":[["高拱","上缘提起","留意中心开口",{"bend":0.75}],["窄翼","向内收","侧视变薄",{"width":0.61}],["平盘","贴近水平面","顶部留白",{"bend":0.03,"width":1.45}]]
}
```

探索版 Create 用 `concept`，同一方向试两组比例，按姿态和轮廓差异筛选。通过 `--request FILE` 传入 intent、concepts、constraints 可覆盖本轮假设。已有对齐的局部参考按 [局部参考](advanced.md) 提供 views.json。用 `{"metric":"iou.comb8","min":0.95}` 约束指定部件并保留图外自由度。纯风格参考不要强制对齐。

## Evolve

读取用户项目的 traits 和 genome。新建一次性的请求 JSON，无需用户填写。`intent` 保存原话。`mutable` 是唯一允许变动的性状列表，未列出的默认固定。`locks` 检查已有值。`constraints` 约束画面结果。`ranges` 限定变异区间，`prefer` 给出可测软目标。参数不等于意图，需要用画面或动作复核。示例仅改弯度和接力时间。

```json
{
  "intent":"还是五片，只把弧线拉开，动作慢一点",
  "seed":708,"mutable":["curl","lag"],"locks":[{"path":"count","value":5}],
  "ranges":{"curl":[0.15,0.44],"lag":[0.32,0.37]},
  "constraints":[{"metric":"coreVisibleAtPeak","min":0.6}],
  "axes":[["restAspect",0.1,0.7,4],["relayFraction",0.06,0.18,4]],
  "budget":{"proposals":32,"proxies":12,"motionChecks":6}
}
```

选择有差异的轴，如 `openAspect`、`restAspect`、`openWidth`、`fill`、`midHeight`、`poseChange`、`relayFraction`。`coreVisibleAtPeak` 需 traits.core 指定部件。传播需 `relay` 的 prefix、level、window 及按编号排列的旋转轨迹。参数档案保存在 archive.json。`--limit 3` 在本轮试算三件后暂停，`resume --run DIR` 继续。用新的运行目录开始下一代。后代会沿用既有的 locks、preserve 和 constraints。只有用户明确改变要求时才通过 `unlock` 提供要释放的键名或指标名。冲突时说明不能同时保持的内容，别自动放宽。

隙光的 `wave` 驱动固定 CPPN，`pattern` 取 0、1、2 分别为原纹、CA、反应扩散。`detail=1` 为首瓣投射，`sound=1` 改为按钮模拟回声。这些选项需在副本里启用并同步修改 brief 描述。盐帆的 `reverse=1` 反向传递，`flex=1` 烘焙柔性鳃片。叩岩者的 `side=1` 增加横移，`detail=1` 投射肩壳。模型没有实现的特性要先改脚本，再声明可变。

## Breed

使用两个有使用权的可信工程，或有可重建源码的发行目录。A 为主体。只给 B 的 GLB 时，先提取需要的非执行数据并由 Agent 写可信适配器。`preserve` 使用 A 中的键名。`transfer` 只列实际请求的特征。

- 同族数值混合用 `{"transfer":[{"from":"curl"}],"amounts":[0.35,0.75]}`，整数整项继承。
- 传播节奏见 `examples/rift/parts/breed.json`。将正向单调的逐片响应转成 A 的启动时刻。比较的是各部件相对初始姿态越过指定角度（隙光 25°，盐帆 60°）的时刻，隙光保持原有收拢时序。反向、重复、多峰和不兼容对象不能强行套用。比较 `lineage.json` 中的 proof.before 和 exportError。
- 纹样用 `{"transfer":[{"from":"surface"}]}`，转移 pattern 和 scale，保留受体配色。末梢用 `{"transfer":[{"from":"fringe"}],"repairLimit":1}`，仅限声明的 fan 插槽和允许尺寸。它会重建子部件、局部坐标与控制，不能任意拼接 GLB。
- 选中后 `source/parts/` 内保留完整参数与来源，`lineage.json` 记录导出后测量。别把供体的其他内容带进用户交付。原稿对照等同于关闭本次迁移。若孩子几乎没变，不声称继承成功。

## 新的建模工具

参照 `examples/rift` 和 `examples/vault-iii` 的 `craft.front / relief / bakeDetail`。对同一局部坐标下的独立前表面及高模作投射，后壁和真实开口留在原网格，贴图只用 textured 档。按 `bake-report.json` 和 coverage 图片核对命中和降级。不要把背面与前面放在同一个 UV 岛中。

`c.movement.twoBone([x,y,z],L1,L2,pole,previousPole,[min,max])` 返回局部 +X 伸展链的三组四元数、肘点与下一帧参考方向。`chain(points,target,{angles})` 输出受限长链关节点、残差和 reached。`center([[xyz,weight],...])` 给出加权中心，`relay(count,duration,{power,reverse})` 生成启动时刻。`c.movement.rhythm(n,period,{offset,cycles})` 可生成邻接耦合的周期跟随信号，按 `(i,t)` 采样。它们服务于动画，不代表动力学验证。
