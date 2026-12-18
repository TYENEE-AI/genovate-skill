# 参考轮廓、骨架、工业细节和复审

完整示例见[汐瓷设计](../examples/tide/design.mjs)、[视图配置](../examples/tide/parts/views.json)及[随动分件](../examples/tide/parts/details.mjs)。仅在用户的作品需要时选用相应方法。无图项目不读 PNG，普通构建无需浏览器。

## 生成参考板与局部比对

在 brief.design.board 指定 subject、detail、part、length、detailWidth、center。后两项使用节点局部单位，center 是三个数。运行 `node scripts/genovate.mjs board --project JOB --out NEW`。把生成的 prompt.txt 交给宿主图像工具或画师。CLI 自身不发起外部调用。没有工具时允许跳过该步。核查同一物件、同一姿态、方向、背景和分格，按实际尺寸修订 1024 方图模板，复制到项目 parts/views.json，图放 parts/board.png。不要把透视图硬当正交图。

可选 details 数组最多 12 项，每项除通用裁剪参数外需要 part、view、width、center。view 为 side、top 或 front。以节点局部坐标的中心和图宽固定配准，只投影该节点及其子树，各版保持一致。`ctx.reference.details[part].profile(v)` 从下到上返回图像横向两界和高度 [左,右,高]，适合侧视叶片。用于其他朝向时按视图轴自行映射。`fit.json` 的 details 与整体 views 分开，clipped 表示投影越界，须先检查再评价。轮廓交并比衡量同一参考的拟合，不能代表纹理、深度、创意或独立泛化。可复现示例见[夜航梭](../examples/vesper/design.mjs)。

## 参考图驱动

`parts/views.json` 指定正数 length 和 views。side、top 必需，front 可选。每项 file 相对 parts，使用 PNG，可选 rect 为像素 [左,上,宽,高]。每张最多 800 万像素，文件最多 20 MB。默认 alpha 至少 128 且最暗 RGB 通道低于 threshold（默认 232）为前景。透明底可设 alpha 为 true。浅色实心物件可设 fill 为 true 填合封闭高光，保留真实孔洞时关闭。先由 Agent 看图识别方向、透视和部件。姿态差异大、背景复杂或单张透视图改用普通设计与 review --reference，告知哪些结构属推断。

侧视向右为 +X、向上为 +Y。顶视向右为 +X、向下为 +Z。正视从负 X 看，向右为 +Z，向上为 +Y。侧顶以长轴长度配准，正视以侧视高度配准。读取 `ctx.reference`，有 length、height、width、可选 frontWidth。`at(u)` 给出 {x,y,z,ry,rz}，u 为 0 到 1 的长轴位置。`row(v,minU=0)` 给出侧视由上至下某行的长轴范围，可跳过 minU 之前的主体。使用这些测量值实际生成几何，不能只放一张图在页面里。

```js
const r=ctx.reference
const g=ctx.sweep(80,32,u=>[r.at(u).x,0,0],(u,a)=>{
  const p=r.at(u)
  return [p.y+p.ry*Math.cos(a),p.z+p.rz*Math.sin(a)]
})
```

外包络会填平凹口或把鳍误算作身体。对复杂轮廓分件、换扫描方向，再判断第三视图对宽度的约束。工具不自动推断隐藏结构。每次带图 build 都从最终 GLB 的绑定姿态生成 fit.json 和 fit-side、fit-top、可选 fit-front 的 PNG。青绿为重合、橙为漏建、蓝为多建。clipped 为 true 时先查配准和出界。检查逐视图，改几何后同掩膜重建。绑定姿态可能与动画零时刻不同。参考只存作者项目与 source，公开交付时不要把整个工作目录一起分享。

## 骨骼与动作

1. 根节点保持单位变换。`ctx.bone(parent,id,[x,y,z])` 依次建立局部骨链。软表面用 `ctx.skin(ctx.root,id,geometry,material,bones,(x,y,z,index)=>[[jointIndex,weight],...])`。几何用绑定姿态的模型坐标，权重函数返回 1–4 对非负权重，总和必须大于零，工具归一化。关节索引以传入的骨列表为准。先定静止姿态，再绑定，不要复用另一张蒙皮的几何。硬件按局部坐标附在骨节点下。
2. 直接 key 注册默认轨道。`ctx.motion('Coil',3,()=>{ ctx.key(bone,'quaternion',(t,u)=>ctx.q(0,0.5*Math.sin(Math.PI*u)**2,0)) })` 同步注册额外片段。同片段同属性只注册一次，各段首尾闭合。不同动作设计不同发力顺序。clips 按注册顺序导出。
3. viewer.actions 按主片段、附加片段排序，每项都有唯一 id、clip、label、feedback、startSec、peakSec 和 beats。主动作可沿用 viewer.beats。每段至少一个 checks，例 `{clip:'Coil',part:'mantle',path:'skinVertex',vertex:5782,times:[0,1.5],min:.13}`。按本作品实际顶点编号选点。测局部变形，另查固定端和附着点。旧单片段可省略 clip。
4. 播放中切换有 0.24 秒过渡，暂停时切换仍暂停，减少动态效果时直接定位峰值。GLB 含各段动画，过渡、灯光和按钮归网页。验证导出后单独执行 verify，再验证窄屏与下载。

## 结构与表面

`ctx.panel(cols,rows,(u,v,offset)=>[x,y,z],depth=.01,bevel=.04)` 在归一参数域加回折边，offset 沿自己定义的外法线移动。`ctx.rail(t=>[x,y,z],radius,steps=32,sides=8)` 沿连续曲线生成包边。`ctx.cap(radius,height,segments=24)` 生成绕 Y 轴的倒角轴帽。三个函数返回几何，交给 mesh，并随所归属的骨节点运动。尽量用同一截面函数生成外壳、内层、收边，避免共面。检查最弯姿态和反面。

## 从复看到选择

```bash
node scripts/genovate.mjs compare --dir out/a --candidate out/b --candidate out/c --out study
node scripts/genovate.mjs select --dir study --pick 2 --reason "近景能分开三片鳃，弯身时铜边仍连续" --out decision
```

compare 读 2–3 个已构建的同作品版本，片段名和时长必须一致。每个版本先独立回读，沿用首版舞台和相机，采样时刻优先用最后版本的 studyTimes。每版给出整组画面、各动作峰值、边距和曝光提示。可用 --reference 追加本地参考图。打开 index.html 并实际看各版的 sheet.png 与局部，编号从 0 开始。若只改灯光或镜头，另用各版本的 review 查看自身设置。无视觉条件时保留 awaiting_review。select 重新回读所选 GLB，写出 decision.json，不移动或覆盖作品。选择完成后从该版 source 重建交付并验证。
