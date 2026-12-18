# 主动作、现场操控和拆解

> 0.9.3 新作请先看 [造型、投射与局部拆解](form93.md)，本页保留既有工程接口。

大多数作品沿用 [片段控制](interaction.md)。给有明确操作意图的作品加一个可发现的手柄，其他输入放在模拟环境中。默认直接交付，不让用户填写状态图。可运行样例见 [折昼](../examples/foldlight/design.mjs) 的 [部件文件](../examples/foldlight/parts/artifact.json) 和 [潮汐肺](../examples/nautilus-live/design.mjs)。前者沿现有 GLB 时间轴，后者把代表输入编成 22 条姿态轨道。

## 模型声明

用 c.describe({id,node,role,layer,anchors:{tip:[x,y,z]},inspect:{label,explode:[x,y,z],order:0}}) 登记。node 是实际 Three 节点名，id 是稳定身份。透视、隔离和拆解按登记关系生成。inspect.explode 是世界方向的展示偏移，子件未指定时随父级移动。需要独立展开的子件可用 inspect.independent。固定支架可设 [0,0,0]。部件用有意义的中文短名。薄膜不声明刚性剖面，蒙皮跨组不拆。剖面只为 lab.section 中经过检查的闭合凸截面提供。

另调用 c.describe({schema:'genovate.artifact/1',controls:[{id:'dial',clip:'Answer'}],handles:[{part:'wheel',anchor:'tip',control:'dial',mode:'rotate',axis:[0,0,1],sweep:-2.09,label:'转动阀芯'}]})。同片段只登一个主时钟，单位为秒、弧度和模型长度。actions[0].control 可设 input:[[0,0],[1,3],[0,8]]、default:0.5、branch:1，后者是初始区间下标。明确的一次性动作设 loop:false。初次切换时，非零默认值优先，再次点击为触发。不要在 viewer 和声明中给出冲突单位。

- rotate 绕父坐标轴转，sweep 为带符号总转角。非线性映射用 lookup:[[0,.5,1],[0,.2,1.3]]，第二行是单调的角位移绝对值。slide 的 axis 和 travel 指沿父坐标的全程位移。
- morph 或 pull 拖动触点，指定屏幕投影所用轴 axis 和 travel。由插值曲线或行为图负责真实形变。边界挂点在设计的形变目标中保持不变。
- ik 手柄登记在末端，input、inputY 指向下述链的 x、y 输入，轴为 [0,0,1]。手柄默认保持。行为手柄 release:'spring' 在松手后恢复代表输入，减少动画模式保留手动结果。
- lab.markers 使用实际节点名，at 是节点局部坐标。actions.control.events 是作者提供的时间叙述，实际测量和控制器越阈值事件另列。播放与复位、选中后方向键微调、Home / End、Esc 撤销和看内部都要试。

## 可选行为图

在 build 的返回值里与 viewer、checks 并列给出 behavior，也可用 parts/behavior.json。仅驱动主片段。不要同时用 c.key 写同一对象同一属性。用 c.flex(mesh,[shape],null) 只建立形变目标。每个片段仍需至少一项真实 checks。按下面的 JS 对象改写，节点和部件要先创建。

```js
const behavior={
 schema:'genovate.behavior/1',tickHz:60,
 inputs:[{id:'wind',label:'模拟风压',source:'manual',defaultU:0,
   track:[[0,0],[1,0],[2,1],[4,1],[5,0],[8,0]]}],
 states:[{id:'bow',op:'lag',from:'wind',riseSec:.2,fallSec:.65}],
 outputs:[{part:'sail',property:'rotation.z',from:'bow',range:[0,.8]}],
 events:[{signal:'bow',threshold:.5,part:'sail',text:'帆面偏转过半'}]
}
```

可用 30、60、120 Hz，时长对应整数步。输入为 0 到 1，track 时间从 0 递增，初值与 defaultU 一致。source 另有 oscillator（periodSec）和 host。宿主只允许同页 CustomEvent('genovate-input',{detail:{channel,seq,tSec,u}})，tSec 是模拟时钟，只收有限、递增、时间相近的数据。默认无传感器、无消息桥。超时回归用 timeoutSec、returnSec，可加 smoothSec。面板可保存接管记录。接管时其他手动通道保持当前值，可设 continue:true 跟随原曲线。需要烘焙时先 revise，将同一作品、种子、时钟与时长内的完整记录复制为 parts/take.json 再构建。录制太长、缺失事件或未满足原动作检查时会拒绝，保留原成品。GLB 为固定代表动作，实时材质和观察偏移只在网页显示。

states 顺序计算，previous:true 读取上一步。lag 支持升降时间，delay 用 delaySec，gate / fsm 为 low、high 两阈值的两态开关。wave / oscillator 用 periodSec、phase，可用 with 和 coupling 耦合。map 用 gain、bias，mix 用 with、weight。输出绑定 position.x、rotation.z、scale.y、morph.0 等，light 为独立网格的网页自发光强度。旋转叠加在绑定姿态上。重复属性需显式 combine 为 add、blend（正 weight）或 exclusive（when 指向互斥开关）。关节限幅用已声明的 joint.limits。

平面末端链写在 behavior.chains 中。例 {x:'reach',y:'lift',xRange:[.35,1.5],yRange:[-.5,.8],joints:['upper','lower'],lengths:[.8,.75],bend:1}。从根关节父级原点起算，关节静态旋转为零，第二节沿第一节局部 X 正向放置，末端网格在最后一节的末尾。两段解析求解，长链限次迭代。另有独立主体输出时把它放在 outputs。用真实工作面核对输入方向和不可达目标。

## 交付

```sh
node scripts/genovate.mjs build --project PROJECT --out JOB/product
node scripts/genovate.mjs verify --dir JOB/product
node scripts/genovate.mjs explain --dir JOB/product --out JOB/guide
```

需要结构图时再运行 explain。交付 guide/index.html、plate.svg 与 plain.svg，保留旁车 explanation.json。编号来自可见表面采样。主模型是 CPU 栅格底图，文字与引线是矢量。作品页可直接双击，推荐操作从手柄或主滑杆开始，展开分层选项后才出现镜头与事件。制作服务器无需浏览器。复杂工程可按 [设计说明](design91.md) 使用增强预算。

## 部署、关闭增强与恢复

在受限、无网、无密钥的独立容器内使用 `node scripts/jobs.mjs jobs.json OUTPUT_ROOT`。批次示例为 [{"id":"first","action":"build","project":"examples/nocturne","profile":"extended"}]。一个工作进程同一时刻只构建一件，记录排队时长，重试相同 ID 会复核已有结果。新版本、源文件、开关或请求变化时使用新 ID。标准单任务构建上限 45 秒，增强构建上限 120 秒。供外部用户执行的 design.mjs 仍需独立容器隔离，进程队列不提供代码沙箱。

构建前设置 GENOVATE_DISABLE，逗号分隔 semantics、structure、live、handles、layers、guide。关闭语义增强会连带关闭基于语义的编辑与交互功能，保留源声明和保护检查。关闭实时交互仍会计算并导出代表动作。旧包和原快照保留用于回退。可先用 examples/foldlight、nautilus-live、hushfold、mellow-orbit、nocturne、moonrelay 复验不同题材。更多部署权衡见 [设计与预算](design91.md)。
