# 交互式选育 · v0.9

先读[形态区分与筛选](diversity.md)。想看连续动作或只改反应时参照[动作与观察](interaction.md)。

在技能根目录执行，JOB 指用户工作区中独立新目录。已有成品可直接用含 source 的目录。没有可编辑性状时，先在副本提取真实影响轮廓、材料或动作的几个量，见[创作台](studio.md)。不强制进化，用户只要成品时直接 build。

## 一次只走一轮

```sh
node scripts/genovate.mjs evolve --interactive --project examples/rift --request examples/rift/parts/evolve.json --out JOB/session
node scripts/genovate.mjs evolve --run JOB/session --feedback JOB/pick.json
node scripts/genovate.mjs resume --run JOB/session
node scripts/genovate.mjs choose --run JOB/session --id E02 --by user --out JOB/selected
node scripts/genovate.mjs build --project JOB/selected --out JOB/release
node scripts/genovate.mjs verify --dir JOB/release
```

1. 第一条命令返回 page、parents、带序号的 choices 和已经填好身份字段的 feedback 对象。request 可省略。想只改一项就设 `{"mutable":["curl"],"preserve":["width"]}`。让用户看页，问“想沿哪件继续？” 当前稿不占编号。没有授权时停在这一步，不自动选。
2. 用户说“2”时，取**本轮** choices 的 number=2 对应的真实 id。把返回的 feedback 对象单独保存成 pick.json，填 `selected` 数组，例如 `["E02"]`。保留原始 shown、decisionId 等身份值。用第二条命令提交。也可以接收页面导出的文件。备注先映射为具体操作，未映射的内容不会自动执行。用户授权代选时 by 写 agent 并在 note 里记录理由。
3. action 默认 continue。点名两个亲本时两支各自繁衍，借特征才用 breed。继续时可加 `"lock":["width"],"vary":["curl"],"direction":{"curl":1}`。lock 继承到后代，unlock 主动释放，vary 限定范围。direction 为本轮增减，narrow 为本轮小改。检查返回的 observation.skip 和 deferred，不能说已改变未启用的性状。没有候选时保留当前稿并反馈具体原因。
4. 换一组把 action 设 reroll，回到上一轮设 back，两者 selected 均留空。任一返回都使用新 feedback。重复相同提交不会繁衍第二次。旧页过期时用 resume 查看当前代。中断后 resume 可重做未提交的一批。
5. 定稿设 finish 并选一件，再 choose 取实际编号导出。也能直接 choose 已知历史节点。单独的 E02 只在对应会话中有效。页面离线，保存选择不会自行生成模型。网页、自带的 GLB、重建源码、谱系记录一起交付。别让用户管理命令行和 JSON。

## 为新题适配

作品展厅附带已完成的 sessions 目录。从历史页下载选择后，执行 `node scripts/genovate.mjs evolve --run OLD_SESSION --feedback JOB/pick.json --out JOB/new-branch`。宿主会复制原会话并沿那一轮分叉，不改写展厅。只接受信任的本地工程，第三方源码放到隔离作业执行。

在 parts/observe.json 绑定可见证据。例如 `{"schema":"genovate.observe/1","adapter":"vault@1","traits":{"stride":{"clip":"Walk","view":"side","phases":[0,0.14,0.32,0.76],"track":"toeFL","evidence":["trajectory"]}}}`。视角 hero、front、side 或 top。phases 给 3–12 个归一化时刻，seconds 可改为绝对秒。track 是存在的节点，requires 是必须匹配的性状键值。多片段作品显式声明最可靠。未声明时会试探部分性状。开关没有打开时先告知用户，不擅自改锁。材质变化用 traits.json 的 fabric 选取有非空间 surface 材质的零件，并给观察规则声明 evidence 包含 material。按原稿、简化、完整和成品查看差别。

## 可用的新建模工具

候选页的“对比轮廓”按相同镜头和时间标色，可用任意候选作基准。剪影无法反映材质、内部动作与所有细微差别，遇到相似结果请换最能说明区别的时刻或视角。步骤结束后退出作业进程。资源受限的服务器优先按轮调用 CLI，避免常驻进程不断导入不同临时工程。

- `c.craft.routed([[0,0,0],[1,0,0],[1,1,0]],{bend:.15,radius:.025,steps:6})` 返回带圆角的路径管几何。可传 `section:(v,a)=>[.03*Math.cos(a),(.02+.03*v)*Math.sin(a)]` 做变截面。真实端头、管箍、边缘仍需几何。
- `c.craft.finishMap('brushed',{base:[.7,.5,.2],frequency:1,roughness:.4,metal:.7})` 返回给 c.surface 的采样函数。另有 turned、cast、knurl。不要给所有面铺同一种颗粒。
- `c.craft.zones({point,paint,height,group:'Shell',tiles:[2,1],grid:[28,24],high:[116,112],size:256,cage:.025,proxy:c.proxy})` 返回分区数组，逐个用 `c.mesh(parent,z.name,z.geometry,z.material)` 安装。point(u,v) 返回局部坐标数组，height(u,v) 返回法线方向的微位移。paint(u,v,seed) 返回颜色三项、高度、粗糙、金属、遮蔽七项。共用连续坐标。一个区域只投射自己的高模，薄壳背面另建。贴图用 textured。命中不足默认报错，明确允许基础材质替代时可传 allowFallback:true，查 bake-report.json 里的实际方法。不要声称已投射失败的表面。
