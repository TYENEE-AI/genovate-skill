# 从工作位置开始创作

先让人知道作品在做什么、手该落在哪里、改变了什么。用用户自己的动词写一句可以亲手推翻的预期。只讨论就停在讨论。要作品就先交可玩的常规稿。下列文件均随包提供，使用者无需安装任何辅助 Skill。

## 先选身份，再决定细节

先在 brief.design 记录 identity、negativeSpace、readAt、worldRule、hero、quiet、materials、methods。hero 与 quiet 是实际节点名数组，影响细节排序。其余是给创作者的短句，落实到建模和镜头后再回看。约束很明确的旧作不重选轮廓。复杂新题先试两条真正不同的支撑或运动原理。用同一机位、灰模、背视、负空间、局部掠射、行程和同步转台淘汰一条。明确写出放弃的理由。只需展示胜者，用户想比较才展开另一条。

可在 [拱架实例](../examples/selene/design.mjs) 中看 c.direction 和 [意图](../examples/selene/parts/intent.json) 的配合。在工作区复制工程，修改方向、动作和接口，用全新输出目录。检查实际画面后才运行第二条命令，替换方向和理由。

```sh
node scripts/genovate.mjs study-form --project WORK --out FORMS --json
node scripts/genovate.mjs choose-form --project WORK --run FORMS --id arc --shots hero,rear,peak --reason "展开时入口仍通透，背面能看清受力路线" --out CHOSEN --json
node scripts/genovate.mjs build --project CHOSEN --out PRODUCT --json
```

手法可以混合。工业件从承重路径反推偏置接口。航天件保留薄壳、检修口和收纳净空。生物机械用刚柔过渡。连续有机体用曲率与分叉。陌生生命可改变对称性、感知方向和尺度。软体以接缝与局部张力带动周围。日常器具靠手的尺度与接触磨痕。抽象体可以只有拓扑、光场和节律。保留 fantasy、minimal 等旧用词，不要求用户选风格菜单。全景用大形识别，中景看连接，微距再放密封圈、刻线、紧固与磨损。安静区保持整洁。

## 四个可运行的入口

|从这里开始|替换什么|必须能看到的后果|
|---|---|---|
|[selene](../examples/selene/design.mjs)|把双轨换成自己的工作路径，重新给定铰轴、耳座候选和避让顺序|目标中途改址时先卸锁，工作面保留往返痕迹。可从末端反拖。|
|[halite](../examples/halite/design.mjs)|改承重站、偏心质量、末端和支撑边界|同一姿态增加负载或停用配平，重心补偿和负载分布会改变。|
|[veil](../examples/veil/design.mjs)|改传导分支、时滞、流差与感知面|触点先动，组织依次响应，介质痕迹影响返回过程。剥层时保持软连接。|
|[folio](../examples/folio/design.mjs)|改折页铰线、接触行程和承接物|纸面和刻度能指认进度。反向退出时书签留在原处。|

将一个实例复制到新目录，改 brief、parts/genome、parts/traits 和 design 一起改，重新命名 adapter 与 id。去掉不适用的旧 intent 和谱系，保留祖先的分支则走 story。例子提供局部方法，允许直接自编网格、着色工艺和场地。不能依据作品名在内核加分支。

## 由动作反推机构

先沿世界坐标标出接触点，转换到关节的静止局部坐标系。下例位于 build(c) 中，wing 是已注册的活动节点，joint 必须进入 drive.mechanisms，涂层变量均为当前配方的材质对象。

```js
const joint={type:'hinge',node:wing.name,input:'array',axis:[1,0,0],min:-1.34,max:.17}
const fit=c.actuator(wing,joint,{
  mounts:[.26,.39,.55,.65].map(y=>[.6,-y,.07]),
  pickups:[.18,.23,.34,.41].map(z=>[.6,-.046,z]),
  length:.42,overlap:.033,radius:.035,metal:ti,liner:black,paint:foil,
  avoid:[{at:[0,0,0],r:.06}]
})
const [,y,z]=fit.pickup,a=Math.atan2(z,y)
const plate=c.slottedPlate({radius:Math.hypot(y,z),width:.032,depth:.022,
  start:a+joint.min-.03,end:a+joint.max+.03,margin:.036})
```

把 plate 安装在轴向净空处，销半径小于槽半宽，给两侧真实承托。复查固定端、动端和线缆全程。CONTACT_RANGE 时换支座、改臂长或收窄行程。不能照旧绘制超程推杆。独立随动铰链可用 interval:[.7,1] 仅在最后一段动作。变比例后重算槽口、长度、代理、安装点和拆解路径。抽样能发现局部问题，不能证明任意姿态全局无碰撞。

拆解在 inspection.global 中固定一个参照，按安装关系组织功能组。留出松脱、让位、沿轴分离和回装的间隔，设置 phase、axis、lift 和 tether。把关节及 joint.outputs 放回同一可演示总成。拆中、拆完、反拖、回装都要看。柔性结构按附着次序剥开，不伪造硬关节。测试运动中和暂停时的现场、相机、已抓部位及播放状态恢复。

## 整机材质与光

delivery.profile 为 textured 时，正式构建会从没有贴图的标准 PBR 材质发现候选。自动材质不要替代作者明确写出的 surface、focusBake 或透明、发光、物理玻璃。需要有意留白用 material.userData.analytic=true，指定工艺可用 finishRole 的 coat、milled、cast、seal、fibre。先试无清单普通稿。检查 detail-budget.json 的估算等级、遮挡、区域、共用底材和解码成本。CPU 小图用于排序，最终判断依据在浏览器的实际画面。独立图集用 UV0，微纹尺度用 UV1。已有第二套坐标的网格保留原义。留意背面切线、镜像标字、窄边串色和远距离闪烁。对比法线、粗糙度和色层开关。不能用常量图和纹理数量证明细节。

把改变外轮廓、透空、传力和手势的部位留作实体。余下的重复内凹、压字和槽纹才走投射。保护下限不够时给出对应部件和退让选项。普通稿首选 1K 左右共享底材，授权精修必要时可设 delivery.precisionSize 为 4096，受宿主独立权限和总预算约束，工程不能自行授权。优先缩非焦点、轻页和局部分组。保留 GLB 母版。磨损从接触、朝向或使用历史产生。换环境时重算沉积，别复制旧地面足迹。

## 用空间讲规则

先定尺度物、工作面、近景遮挡、中景任务和远景方向。普通场景沿用 c.site。地形可用 c.terrain({height,extent,segments,material,seed})，从返回的 sample(x,z) 读取网格局部高度，scatter 用 allow 留出工作区。带 origin 时接触计算同步平移。既有解析工作面可用同一函数布置局部地形。以实际灯光方向布置窗框、反光、阴影和仪表。t.lighting 可配 direction、color、strength、ground、fill、bounce、reflection、exposure、sky、at、radius。t 为 sceneTask，sun 或 irradiance.direction 优先。自建地面声明 ownGround。真空保留黑天与硬影，水下按深度吸收，室内让窗格落在工作平面上。检查换向、去反射、物体抬起、转动和静置。操作时直接画，静置自动累积，有能力才提供高质取景，随时能回原机位。

已明确授权的 PNG 派生物用 [本地材质声明](../examples/folio/parts/Wood049.json) 和 c.localMaterial('Wood049',{repeat:[2,1],fallback})。fallback 为自制材质。尺寸、方向、缩放、作者、出处、处理和再分发权都要确认。缺件时明确提示，同位置验证回退。原始附件默认只读参考，拒绝未知路径、外部 URI 及脚本，见[输入规则](inputs.md)。

环境从可观察的任务出发。先用 responses 分段曲线绑定真实目标，再加最少的规则。以下例子的输入须已在 drive 中声明。

```js
t.relays=[{channel:'edge',source:'fold',lag:.12,feedback:-.15},
          {channel:'tip',source:'edge',lag:.18}]
t.trace={channel:'fold',affect:'edge',gain:-.25,decay:.8}
```

源通道每拍驱动下一段。trace 的持久轨迹可用 tracks 映回工作面。衰减型痕迹依写入速度变化。序列机构用 sequence 的 travel、clear、catch，推抵使用 push 的 object、channel、axis、start、end。承重体用 control.ballast 和 load。另有停靠 coupling、洞穴 debris 和风场 wake。只启用有意义的一条规则。相同输入跑一次、切断一次、恢复再跑一次。说明哪一点先动、是否留痕、何时消退。所有代理仅用于创作。

## 界面、创作记录与探索

一个主手势，一句反馈。interaction 的 at 绑定真实局部锚点。presentation.readout 按真实物理量选 travel、load、pulse、fold 或旧表型。让工具自己说明动作。背面、出屏、受阻、释放、取消、首次发现和键盘都要有去路。检查桌面、390 宽和嵌入，保留 reduced-motion。Studio 使用同一控制器和版本，独立 HTML 不依赖服务器。GLB 携带材质及动画，现场规则留在页面或工程。选择新版走 story 的 prepare、choose。单项变化绑定稳定实例，换代后看接合、拆解、工艺与录制。异构移植用端口映射方向、范围和释放，无法恢复的录制要说明。

先交普通稿。收到明确授权后，可信宿主才可调用 [exploration](../kit/exploration.mjs)。保留原稿、主体身份、指定动作、当前分支与时限。精修最多 120 分钟，达标立即停。确认一次只用于指定作品。取消、换目标、范围冲突时停下，恢复使用同一截止时刻。无浏览器或无法读图时不声称完成自主视觉精修。

1. 固定普通稿，capture 实拍基线。先看小图、背面、去色、侧光、局部、交互、拆解与窄屏，再写主要缺口和反例。
2. propose 交代 location、defect、hypothesis、counter、method、mechanism 和 changes。至少两种不同机制分别从同一普通稿出发。只改复制出的 recipe。build 后 capture。换布光或相机时附加 variable 为 lighting 或 camera 的艺术镜头，仍用锁定组判读。
3. 实际读取图片后 assess。每个目标写 shot、location、effect、cost、judgment，允许持平、变差、看不清。保留动作、录制、保护项和技术检查。当前最佳已变化时另给 baselineReview。再用 run.revisit 写 identity、readability、close、value、light、motion、assembly、coupling 八项 inspection。新缺陷写明位置与原因，repair 只能关联已批准目标，受保护和越界分别记 protected 和 outside。授权内未达就继续，不为耗时空转。
4. 预留交付时间。finish 重开独立页，试主手势、拆装和简化。失败回退到上个能打开的版本。只采用已确认分支。交付可玩页、完整模型、可恢复原稿与取舍，不暴露宿主权限或私有路径。部署、旧作和接口见[交付约定](create14.md)。
