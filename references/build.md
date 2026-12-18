# 构建接口 0.7

连续曲面、柔性形变、双连杆、近看与离线审片见 [写实造型与审片](direction.md)。使用 review 需要 Chrome 和开发依赖，纯 CPU 构建与独立 GLB 回读无需浏览器。

此 Skill 由宿主 Agent 创作代码，Node 执行。CLI 不自行调用模型。安装包根目录记为 SKILL，项目工作目录记为 JOB，两者允许相隔多层和含空格。命令中的路径替换为真实路径。Node 22+，推荐 24。第一次使用在安装目录按锁安装 npm ci --ignore-scripts，已就绪时跳过。生成不需要 Chrome。

```bash
node "$SKILL/scripts/genovate.mjs" doctor --json
node "$SKILL/scripts/genovate.mjs" build --project "$JOB" --out "$OUT" --json
node "$SKILL/scripts/genovate.mjs" verify --dir "$OUT" --json
```

检查浏览器时在 verify 末尾加 --browser --shots "$SHOTS"，使用本机 Chrome，或设置 GENOVATE_CHROME 指向兼容的 Chromium。浏览器不可用时保留核心检查结果，不要把 skipped 写成通过。标准输出为 JSON，失败时诊断在 stderr。不要把 CLI 当作对任意上传脚本开放的公共服务。

曲面分片、自动安装点、步态和局部烘焙见[从整体到特写](workshop.md)。分件和行为接口见 [分件与动作验证](mechanisms.md)。design 可额外返回 relations。build 和 verify 都会回读已声明的规则，失败输出含具体片段、首个失败时刻和 details。verify 只读，不回写生成时的 validation.json。需要留档时，把这次 JSON 输出保存到独立的 verified.json。viewer.glow 可在 0 至 1 之间调节光源与光晕强度，0 关闭。若焦点会缩到消失，选一个跟随动作的独立锚点，避免强光挡住动作。

## 项目目录

局部修改优先运行 `node "$SKILL/scripts/genovate.mjs" revise --dir "$PREVIOUS" --out "$JOB" --change "用户的原话"`。它只在新目录准备可编辑副本，返回 ready_for_edit。由 Agent 对副本做最小修改，再构建到新的 OUT。旧版保持可打开。多个分支使用不同的目录。

brief.json、design.mjs 和可选 parts/。另存新目录做局部修改，复制上版 source 中的输入，不需要手动维护 viewer.json。revision 递增，parentRevision 填实际父版。保留 seed、用户原话、上版关键保留项与本轮变化。相同 OUT 不会被覆盖。

```json
{
 "schemaVersion":"1.0", "id":"small-moon", "revision":1, "parentRevision":null,
 "seed":41, "prompt":"一颗会打喷嚏的小月亮",
 "preserve":["打喷嚏"],"avoid":[], "design":{"assumptions":["点击触发"]},
 "behavior":{"verb":"打喷嚏","trigger":"sneeze","durationSec":4,"sampleHz":24},
 "delivery":{"profile":"standard","locale":"zh-CN"}
}
```

下面只演示接口。交付前请围绕提示词自己设计足够完整的造型、动作和材质。

```js
export async function build({T,root,mesh,mat,key},brief){
 const moon=mesh(root,'moon',new T.SphereGeometry(1,32,20),mat(0xffedbe))
 key(moon,'scale',(t,u)=>{
   const p=Math.sin(Math.PI*u)**8
   return [1+.2*p,1-.3*p,1+.2*p]
 })
 return {
  viewer:{title:'喷嚏月',name:'Small Moon',subtitle:'小心，它正憋着一口气。',
    stage:'dusk',accent:'#ffdaa8',camera:[.2,.2,1],focusId:'moon',defaultClip:'Sneeze',
    beats:[[0,'吸气'],[1.8,'阿嚏'],[2.4,'松一口气']],
    actions:[{id:'sneeze',clip:'Sneeze',label:'挠一挠',feedback:'它要打喷嚏了',startSec:1,effect:'pulse'}]},
  checks:[{part:'moon',path:'scale',axis:1,sign:-1,times:[0,2],min:.2}]
 }
}
```

## API

- T 为 Three.js 模块，root 是命名为 body 的 Group。随机数只用 ctx.random()，在造型前取值，禁止在采样函数里随机。无需从项目安装或导入 three。
- add(parent,id,object?) 返回已注册对象，缺省建一个 Group。mesh(parent,id,geometry,material) 返回 Mesh。ID 用英文字母开头，后接字母、数字、下划线和短横线。命名稳定、唯一。mat(color,metalness,roughness,emissive) 返回双面 MeshStandardMaterial。
- await forma(source,{scene:true}) 返回 Three 场景。单位为米。示例 `await forma('ring = torus(0.7,0.04) | smooth()')`。静态组合也要避免重名。不得读取主机秘密、添加网络请求或写项目以外的位置。
- key(obj,path,(t,u)=>array) 采样本地 position、scale 或 quaternion，t 为秒，u 从 0 到 1。q(x,y,z) 输入弧度，返回单位四元数数组。每个节点每个属性只绑定一次。首尾姿态一致。
- viewer 由设计脚本返回，界面中文或 en，标题、反馈和阶段短句由作者按用户语言写。支持 lagoon、eclipse、dusk 舞台。camera 为从中心指向相机的方向。主片段之外可按顺序追加动作，详见[多视图和骨骼](advanced.md)。beats 是按秒升序的状态短句。startSec 留出用户能看清的反应时间；peakSec 指定减少动态效果时展示的姿态，默认时长一半。effect 选 pulse、inward-wave 或不填。
- checks 至少一条，part 选有辨识度的活动部件。times 两个时刻以秒计。path 缺省 quaternion，min 为角度；position 和 scale 缺省比较欧氏距离，指定 axis 为 0/1/2 时比较有符号轴差，减小取 sign 为 -1。
- 成品含 model.glb、index.html、manifest.json、validation.json、notices.txt、source/。网页可离线打开。standard 支持烘焙关键帧、标准材质与顶点色，preview 标注为草稿。textured 增加 CPU 烘焙的嵌入式 PNG，见 [表面与节奏](texture.md)。支持蒙皮与多动作。实时音频输入和工程 CAD 不在本版范围内。
