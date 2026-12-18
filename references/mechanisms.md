# 分件与动作验证

先写一个肉眼能判断成败的句子。例如一足抬起时，另三只脚留在原地。优先测 GLB 中真正的接触点、活动件相对固定件的运动和先后关系。checks 是每段动作最小的局部变化检查。relations 在它之外，按声明测量相互作用。

## 分件

`const f=ctx.fab,p=ctx.art()`。长度均为模型单位，角度在建模时用弧度。返回的都是常规 Three.js 节点或几何，名称全局唯一。参见[叩岩者](../examples/vault/design.mjs)。

- `f.piece(parent,id,role)` 建立命名组和功能记录。`f.block(parent,id,[w,h,d],r,material,pos)` 圆角最多是最短边的一半。`f.hub(parent,id,r,width,p,pos,bolts)` 以 Z 为轴，含轴套、密封、端盖、螺栓。`f.drum(parent,id,r,h,mat,z,sides)` 是轴向圆柱。
- `f.mold([[x,半高,半宽,中心Y,中心Z,指数],...])` 以递增的 X 截面插值。`m.point(u,a,lift)` 取得贴合表面的坐标。`m.shell(parent,id,mat,{u:[0,1],a:[0,Math.PI],lift:0,thickness:.015,lip:.003,rows:30,cols:32})` 生成含内壁、收边的片壳，端口需另做堵头。留缝后再放内衬或管线。
- 用 `f.at(node,[x,y,z])` 声明局部安装点。`f.piston(id,A,B,{barrel:.38,rod:.37,radius:.03,palette:p,engagement:.015})` 自动检查两端与行程，长度要在 max(barrel,rod) 与 barrel+rod-engagement 之间。`f.hose(id,A,B,{sag:[0,-.15,.1],radius:.015,segments:10,material:p.joint})` 生成软管和独立骨骼。随动器从作者的基础层级求值，安装点请用普通节点，不串接另一个随动器。软管按曲线弯曲，长度可变。管端检查骨骼，不判断全管碰撞。
- 有分件时以首动作零秒作为默认姿态。assembly.json 保存角色与锚点，verify 复查层级。输出独立 GLB，静态预览也要检查。避免给根节点非均匀缩放。

## 声明与复查

build 返回 `{viewer,checks,relations}`。也可将 relations 放在 brief.behavior。`requireRelations:true` 放在 behavior 下，要求 allClips。没有声明或自动规则时状态为 not_declared。例子如下。

```js
const relations={hz:60,allClips:true,rules:[
 {id:'pin',clip:'*',kind:'bounds',metric:'distance',a:{part:'arm',at:[.4,0,0]},b:'elbow',max:.003},
 {id:'sweep',clip:'Scan',kind:'travel',metric:'angle',a:'head',b:'mast',min:30},
 {id:'contact',clip:'*',kind:'support',groups:[[{part:'foot',at:[0,-.12,0],axis:1,plane:0}]],minGroups:1,tolerance:.002,maxSlip:.005}
]}
```

每条规则有唯一 id 和 clip（名称或星号），from、to 可限制秒数。按 1–240 Hz 采样并包含边界。bounds 全程在 [min,max]，reach 至少一次进入，travel 对最大减最小值设限。端点可传节点名、{part,at} 或 {part,vertex}。distance 为两点世界距离。axis 读 a 在世界或 frame 中的 0/1/2 坐标。angle 为 a 相对 b 从检查窗口起点的无符号最短转角，单位度，反转方向请追踪偏心点。gap 比较两个不同刚性网格的三角面最短距离，设正 min 才能拦截交叉，closed:true 仅适用于各自单一闭实体的包容检查。对需要间隙的关键对单独指定，不要遍历所有网格。相交返回 0，不能测穿透深度。

support 每组所有探针同时满足才算支撑，组间计数，接触期间相对首次接触点计算平面滑移。sequence 的 events 每项使用一个 metric，配 when 为 above 或 below 和 level，按首次达阈值的时间排序，可在后项设 minDelay/maxDelay（秒）。见[稳像与遮光](../examples/umbra/design.mjs)。独立复检用 `node scripts/genovate.mjs audit --dir OUT --rules rules.json`。关系失败退出 4，查看 reports 中 first、message、failures。只能覆盖声明的部件、关系、容差及采样时刻。不会证明连续无碰撞、受力稳定或可制造。

## 动画与表面

`const s=ctx.score(6,[[0,0],[1,0],[2,1],[4,1],[5,0],[6,0]])` 建立首尾相等的循环。`s.main(t)` 为主动作，`s.layer({delay:.17,inertia:.23,damping:.58,anticipation:.2,lead:.26})` 返回按秒采样的函数。delay 推迟，anticipation 结合 lead 形成预备，inertia 控制衰减振荡响应时间，damping 介于 0 和 1。gain 与 bias 调幅，counter 传另一个函数，按 compensation 扣除其运动。用实际阈值验证先后、补偿和极限。它是动画信号，不是动力学仿真。

`ctx.sail({left:v=>[0,v,0],right:v=>[1,v,0],bow:v=>.1,twist:v=>v*.3,pleats:5,ripple:v=>.02})` 返回 geometry 与 point(u,v)。边界不能重合，up 默认 +Z，横截面不可平行 up。曲面默认无厚度，褶线可沿 point 放样。`ctx.finish('Glaze',{kind:'nacre',frequency:8,base:[.1,.2,.3],accent:[.4,.8,.9]})` 提供 nacre、brushed、vein 三种程序化表面，textured 档烘焙底色、法线和 ORM。色变在贴图中，随视角的真实干涉色不在保证范围内。

如果第二节护瓣在零秒已经半合，从零秒测 travel/angle 会把半合姿态当成角度零点。把 from 放在它完全展开的时刻，或增加刚性偏心点，用 axis 在相邻节点局部坐标系中测方向。左右往返分别设置测量窗口。
