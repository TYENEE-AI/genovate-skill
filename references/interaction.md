# 动作与观察

每个动作继续提供 id、clip、startSec、peakSec、beats、feedback。按准备、响应、峰值、恢复写出节拍，采用秒。普通工程自动获得线性动作进度。在 viewer 增加 lab 开启主控和内部观察。参见 [小憩](../examples/siesta/design.mjs) 和 [潮汐肺](../examples/nautilus/design.mjs)。

```js
lab:{markers:[{part:'heart',label:'灯芯',at:[0,0,0]}],shells:['shell']}
// viewer.actions[0] 中的可选字段，片段时长 8 秒
control:{label:'模拟压力',range:[0,100],unit:'%',input:[[0,0],[1,3],[0,8]],events:[[0,'等待'],[1,'压缩'],[3,'释压'],[7,'恢复']]}
```

input 每对是归一化输入和秒数。达到峰值后回拖进入释放段，半途回拖沿原分支返回。点击输入名称可改用秒。以真实时间写动作函数，所有次级动作写入 GLB。相同事件只声明一次，未写 events 时沿用 beats。lab.markers 可绑定局部坐标，shells 可填组名。只有在封闭刚性凸件上才可声明 section 数组，局部 z=0 剖切。薄膜只淡化。模拟量不读取设备。

交互选育时先按用户的轮廓要求列 traits、defaults 和可比较的观察点。把纯动作参数名列入 parts/traits.json 的 behaviorTraits。工程需声明 parts/observe.json，给这些性状相同的 clip、view、track，stage 覆盖动作发生前后。第一代可直接在请求中传 {"behaviorOnly":true}。用户看过第一代后想锁住身体，继续时在反馈中加 "behaviorOnly":true，下一代只变动作，保留原锁。要恢复造型编辑传 false。身体网格或静态装配变化会淘汰该项。用户偏好轻微变化时给 narrow:true。

想看连续动作对比时运行 node scripts/genovate.mjs playground --run SESSION --round R2。离线 motion.html 先看一件，点“全部同看”可在同一镜头按秒或归一化进度比较。依赖可信工程代码，额外生成简化 GLB，只在需要时开启。默认页始终保留完整精度静帧与选择。定稿仍然执行 choose、build、verify。
