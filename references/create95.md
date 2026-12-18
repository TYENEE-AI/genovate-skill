# 创作复杂造物与整机观察

从用户原话中确定外形记忆点、环境、动作和不可丢失的特征。只要求简单物品时沿用 [创作与续作](create94.md)。不用把物品改成动物。参考 [造型比较](form93.md) 和 [选育流程](selection.md)。交付前亲自看照明下的网页和动态片段，别把指标当作审美判断。

## 从身体到表面

按承架、驱动、功能器官、外壳、纹理顺序创建。想象三个身体组织方向，变化受力方式或空间关系。需要时在 design.mjs 的 build(c) 内读 c.direction，用 study-form 与 choose-form 比较真实剪影。转动看背面，再看半展开和关节。轴、轴座、空腔、限位、开口、膜和线束保持真实几何。只为近景中能分辨的局部投射细节。使用 [投射例](../examples/helios/parts/finish.json) 隔离刚性域，避免把另一个组的影子烘在活动件上。细节预算 regions 的 screenPx 可填单值，或分别给 normal、expanded、close 三种像素估计，取最大值。生成阶段可读 c.proxy 降低细分，保留构造、相位、节点名和宏观比例。

- c.mech.part(parent,id,label,xyz,layer,anchors) 创建和登记部件，默认轴心 axis 为原点。c.mech.group 创建纯节点。c.mech.place 放置几何。所有名字在单件中唯一。
- c.mech.plate(parent,id,material,(u,v,d)=>[x,y,z],thickness,rows,cols) 生成双面封边曲板。d 是法向偏移量，必须实际加进坐标，首尾截面要留非零宽度。armor 生成带厚度的弧甲，pod 生成可偏弯的渐缩体。joint 生成轴肩、轴座、法兰与紧固件。gear、pipe、bolts、spring 返回几何。alloy(name,kind,rgb,metalness,roughness) 生成局部着色，kind 选 turned、cast、brushed、knurl。rgb 是三个 0 到 1 的数。用 textured 配置构建。
- c.body.step(cycle,{duty,phase,height,stride}) 在 Y 向上、沿 Z 前进的随动系给出 stance、z、lift 和 travel。将身体运动从目标中扣除。c.body.limb([x,y,z],[base,upper,lower],bend,limits) 给出绕 Y 的 yaw 与局部 Z 的 pitch、elbow。每条腿固定弯折分支。越界先调安装位或步长。[攀附](../examples/mooring/design.mjs) 和 [倒挂](../examples/loom/design.mjs) 展示两种接触面。
- c.body.bridge 用两圆交点求连杆，先检查 reachable。c.body.wave(u,i,count,{cycles,lag,closed}) 的闭环 lag 必须为整数。蒙皮权重用 c.skin，骨链和表面共属一组。[游动](../examples/pelagos/design.mjs) 与 [环体](../examples/annulus/design.mjs) 均从一个相位求值。c.body.relay(points,seed,speed,neighbors) 计算邻接传播的到达时刻。不可达者保留静止。群体可参考 [传播](../examples/midnight/design.mjs)。
- 一个动作仍用 c.key。额外动作 c.motion(name,seconds,()=>{...}) 按相同顺序填写 viewer.actions、beats 和 checks。可选 parts/body.json 参见 [示例](../examples/loom/parts/body.json)。返回 motions 对象也可按片段名注册函数，和 c.motion 二选一。同步动作共用 sync 字符串，单次响应 loop 为 false 且可指定 returnTo。contacts 仅给两节刚性肢体，按父、子、末端顺序写三个节点名。为实时输入继续使用已有 behavior。切换时在 0.24 秒内从当前画面过渡，减弱动态或暂停时直接定位。

## 一键爆炸和局部连接

“全拆开、一键爆炸、看整机”指首屏一次显示整体，保留中央参照，按装配关系释放。不要让用户先选部件。“这里怎么连”进入具体连接。普通单体、连续软组织、光场或群落可只用 layers 或 relation。没有内部结构时解释行为，不虚构齿轮。

在已有部件声明上返回 inspection，或写 parts/inspection.json。以下最小示例假定已登记 frame、shell、leaf 及 shell 下名为 cap 的独立网格。

```json
{"schema":"genovate.inspection/1","global":{"reference":"frame","strategy":"bilateral","direction":[0.4,0.7,1],"groups":[
  {"id":"frame","parts":["frame"],"label":"承架","fixed":true},
  {"id":"shell","parts":["shell"],"label":"外盖","axis":[0,1,0]},
  {"id":"pin","nodes":["cap"],"label":"轴帽","axis":[0,1,0],"travel":[0.35,0.45]},
  {"id":"blade","parts":["leaf"],"label":"叶片","axis":[1,0,0],"after":["pin"]}
],"labels":["pin","blade"]}}
```

默认使用主片段峰值，必要时在 global.pose 指定 clip 和 time 秒。parts 引用语义部件，nodes 引用场景节点，最内层登记接管其子树，每个网格恰有一个拥有者。连接边从安装件指向活动件，两端登记 part 和 anchor。axis 默认为世界方向，space 可选 part 或 parent。travel 是总包围盒对角线的比例区间。after 是释放顺序，lift 是初段让位向量。局部模式和 global 可并列，参考 [霜鳐](../examples/frost-ray/parts/inspection.json)。没有 groups 时由登记部件和边推断。strategy 可选 auto、chain、bilateral、radial、axial、cluster。事先确定关键功能组，默认全是关键组。若图太挤，先改方向和相机。透明膜和细线另做画面复核。检查 inspection-report.json 的 global、路径首个冲突和被挡住的组。不得为过关临时改 key 或淡出。离散检查不能证明连续无碰撞。

## 接到下一句话

用户指定外观变化时保留身体组织。腿长同步重算 IK、落足范围和安装间隙。鳍展同步重算弧面、腕轴、振幅与构图。仅改材质时保留动作和端口。用同种子做一轮可见选育，观察候选图再选，选中后完整 build 并 verify，重新检查运动和展开。构建失败保留亲本并指出具体受影响的组。旧会话只读，可用反馈加 --out 创建新分支。部署时 GENOVATE_DISABLE=global95 或 body95 可分别关闭整机入口或新动作过渡，原 GLB 仍可播放。