# Genovate.skill

**把一句造物想法变成能动、能操作、能继续修改的 3D 作品。**  
v1.9.0 · 团队开发候选版 · Node.js 22+ · Three.js

> “我想在书桌上放一朵睡莲。转动荷叶，花瓣依次张开，装回形针的小莲蓬跟着升起来。”

![叠露的实际交互画面，转动底座后花瓣张开，托盘升起](docs/images/nymph19.jpg)

Genovate 是供 AI Agent 调用的创作技能。Agent 理解对话、编写造型和动作，Genovate 把工程构建成可离线打开的网页和带动画的 GLB 模型。保留工程，就能指定“动作不变，换一种外壳”或从旧版本继续创作。

## 第一次运行

在仓库根目录执行以下命令。需要 Node.js 22 或更高版本和 npm。第一次复现示例无需配置模型密钥、Blender 或其他 Skill。

```sh
npm ci
npm run doctor
node scripts/genovate.mjs create --project examples/nymph19 --out artifacts/lotus
```

用浏览器打开 `artifacts/lotus/index.html`，**转动底部荷叶**，观察花瓣与托盘。再次生成时换个输出名，例如 `artifacts/lotus-2`，保留上一次的版本。

| 想做什么 | 用哪个文件 |
| --- | --- |
| 给别人试玩、观察拆解和场景互动 | `index.html` |
| 把模型、材质和烘焙动画带到其他 3D 工具 | `model.glb` |
| 接着改造、进化、融合 | 保留完整输出目录，包含 `source/`，或导出工程 ZIP |

## 用自己的想法创作

让能读写文件并执行 Node 命令的 Agent 加载仓库根部的 [SKILL.md](SKILL.md)。可以将完整仓库放在宿主的技能目录下，目录名用 `genovate`。在仓库工作区直接给 Agent 一段请求也可以。

> 请读取当前目录的 SKILL.md，使用 Genovate 在 artifacts/ice-01 里创作一台冰下勘探器。它有两层透明外壳，水压增大时收紧外壳，露出发光的探针。让我能拖动探针，看看里面的机构怎样跟着动。

用户可以补充[草图、图片、文档或 GLB 参考](references/inputs.md)。命令行的 `--project` 接收已经写好的工程。把自然语言转换为工程的步骤由宿主 Agent 完成。

| 创作模式 | 什么时候用 | 可以这样说 |
| --- | --- | --- |
| **Create · 创作** | 从想法做出第一件可玩的作品 | “做一台浮筒带动指针的潮汐记录仪。” |
| **Evolve · 进化** | 保留指定特征，比较几种变化，由人选择下一代 | “保留双层外壳，试两种完全不同的推进结构。” |
| **Breed · 融合** | 从两个有兼容部件或动作的可编辑工程中组合特征 | “以第二版为主体，借用第一版的展开动作。” |

想改一个部位，直接说改哪儿。选定满意的版本后，也可以指定范围和时间上限进行**深度精修**。精修单独确认，达标即停。Genesis 暂未开放。

## 再试两件作品

| [潮弧 · 机械与环境](examples/saltarc19/) | [盐沼驮镜兽 · 多足运动](examples/halite/) |
| --- | --- |
| ![潮弧的浮筒与刻度盘](docs/images/saltarc19.jpg) | ![盐沼驮镜兽的镜鼓与步足](docs/images/halite.jpg) |
| 提起浮筒，看摆臂怎样沿刻度转动。 | 转动镜鼓，观察偏载下的身体和步足。 |

```sh
node scripts/genovate.mjs create --project examples/saltarc19 --out artifacts/tide
node scripts/genovate.mjs create --project examples/halite --out artifacts/carrier
```

上面的截图来自仓库示例。可操作的部位、环境反馈和拆解方式由每件作品的工程定义。它们适合概念探索，不能代替工程仿真或实机验证。

## 部署与二次开发

- **本机体验 Studio**　运行 `node scripts/studio.mjs ./workspace 8788`，打开终端给出的网址。这个本地示范用关键词处理操作，完整对话由你接入的 Agent 提供。
- **服务器生成**　在独立目录执行 `npm ci --omit=dev` 和 `npm run doctor`，再由任务进程调用上面的命令。基础生成无需浏览器。每个用户使用独立的可写工作区，仅执行可信的工程代码。
- **开始改代码**　先读 [开发与部署指南](docs/DEVELOPMENT.md)，再从 [叠露的设计脚本](examples/nymph19/design.mjs) 入手。改完运行 `npm run smoke`。

[创作指引](references/create19.md) · [构建接口](references/build.md) · [交付与平台集成](references/create14.md) · [第三方来源](THIRD_PARTY_NOTICES.md) · [依赖说明](THIRD-PARTY.txt)
