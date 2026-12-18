# 开发与部署指南

初次运行请先按 [README](../README.md) 打开叠露。这里按你准备修改的内容列出入口。

## 从哪里改

| 目标 | 入口 | 最小检查 |
| --- | --- | --- |
| 修改单件作品 | [示例](../examples/nymph19/) 中的 `brief.json`、`design.mjs` 和 `parts/` | 复制一份再改，构建到新目录 |
| 修改 Agent 的创作引导 | [SKILL.md](../SKILL.md) 和 [references/](../references/) | 用同一句描述重新体验操作 |
| 修改建模、运动或导出 | [CLI](../scripts/genovate.mjs) → [工程装配](../kit/project.mjs) → [场景与动画](../kit/scene.mjs) | `npm run smoke` 及目标作品的 `verify` |
| 修改网页和直接操作 | [页面打包](../kit/page.mjs)、[查看器](../kit/viewer/) 和 [共享行为](../kit/shared/) | 检查鼠标、触摸、撤销和拆解复原 |
| 修改进化与融合 | [版本管理](../kit/story.mjs) 和 [操作说明](../references/create10.md) | 检查原本保留、变体差异、选定后能续作 |
| 接入团队产品 | [Studio 示例](../scripts/studio.mjs)、[任务入口](../scripts/jobs.mjs)、[交付约定](../references/create14.md) | 验证不同工作区互不覆盖，工程可导出并恢复 |

### 做一次可回退的修改

以下命令接续 README 的 `artifacts/lotus`。在仓库根目录运行。

```sh
node scripts/genovate.mjs verify --dir artifacts/lotus
node scripts/genovate.mjs revise --dir artifacts/lotus --out work/lotus --change "保留开合动作，把花瓣改成淡蓝色"
```

`revise` 只准备带有修改要求的工程副本。打开 `work/lotus/design.mjs`，将花瓣使用的 `glaze` 颜色从 `0xf0bdaa` 改成 `0x8fc9ec`，保存后执行下面的命令。新作品里每隔三片就有一片淡蓝瓷瓣，开合节奏应与原作一致。

```sh
node scripts/genovate.mjs create --project work/lotus --out artifacts/lotus-2
node scripts/genovate.mjs verify --dir artifacts/lotus-2
node scripts/genovate.mjs export --dir artifacts/lotus-2 --format zip --out artifacts/lotus-2.zip
node scripts/genovate.mjs restore --file artifacts/lotus-2.zip --out work/restored
```

交互依赖网页运行时。GLB 可以单独回放烘焙动作，继续编辑需要工程。用户给出的外部 GLB 也不能直接恢复原作者的造物规则。

## 测试和打包

- `npm run doctor` 检查 Node 与 Forma 是否能完成一次基本构造。
- `npm run smoke` 覆盖构建、错误恢复、版本保护和模型回读。另用 `npm run examples -- artifacts/check-01` 检查三个小型示例，重跑时换目录。
- 改动机构后，可用 README 中的潮弧验证局部行程。运行 `node evals/v190/stroke.mjs artifacts/tide`，脚本会临时加入挡销、验证干涉、移除挡销并复核，报告写入 `artifacts/checks/stroke.json`。
- 需要真实网页交互检查时，保留开发依赖并安装 Chrome。在生成叠露之后，运行 `node evals/v190/controls.mjs artifacts artifacts/ui-check lotus lotus@`。带 `@` 的用例使用模拟手机视口。
- `node scripts/stage.mjs dist/genovate` 在新目录生成供 Agent 安装的精简源码副本，复制完整目录后在副本内安装依赖。团队二次开发使用本仓库，保留测试与开发文档。
- 仅在共享磁盘读小文件较慢时，可接着执行 `node scripts/bundle.mjs dist/genovate dist/worker` 合并命令行模块。使用刚生成的干净副本作为输入。在 `dist/worker` 内重新安装生产依赖并运行 `npm run doctor`。

## 服务器运行

生成进程需要 Node.js 22+。在干净的服务器目录使用 `npm ci --omit=dev` 安装生产依赖，再执行 `npm run doctor`。传入可信的工程目录和全新的输出目录。需要机器读取结果时添加 `--json`。若要浏览器审片，另备包含开发依赖和 Chrome 的工作机。

可选的 [Dockerfile](../Dockerfile) 提供命令行工作进程。下面的 Linux 示例将输出写入容器外的目录。请确保容器中的 `node` 用户有写权限。

```sh
docker build -t genovate:1.9.0 .
docker run --rm genovate:1.9.0
mkdir -p artifacts
docker run --rm --network none -v "$PWD/artifacts:/out" genovate:1.9.0 create --project examples/nymph19 --out /out/lotus-container --json
```

- 宿主负责用户、权限、对话、任务预算和取消。每次给生成进程分配单独的工作区。把成功输出交给宿主归档，或直接分发独立网页。
- `scripts/jobs.mjs` 的批处理入口只接受与内置示例相同的设计脚本。团队自写的可信工程可在隔离作业中使用 `scripts/genovate.mjs create`。示例 Studio 只监听本机地址。
- `design.mjs` 会执行 JavaScript。外部工程包先审查再运行。多用户部署时隔离作业、限制文件权限和可用资源，避免把密钥带入作业环境。请勿将本地 Studio 示例直接暴露到公网。
- [参考资料预览](../references/inputs.md) 是可选步骤。使用提取脚本需要 Python 3.10+，图片预览用 Pillow，PDF 预览用 Poppler 的 `pdftotext` 和 `pdftoppm`。核心示例无需安装 Python。
- 附件原件、私人提示词及评测记录放在仓库外。打包会复制示例和参考资料目录，添加示例前请同时检查 `brief.json`、`parts/` 和图片元数据。

## 版本范围

本目录是 v1.9.0 的团队开发副本，保留生成核心、当前创作指引、可运行示例、打包脚本和精选回归用例。`trial13/` 是示范工作区所用的配套工程。个人作品、历史展厅、私人评测、依赖缓存和生成结果不在仓库内。

真人同题盲评、5–8 位首次使用者完整流程、实体设备性能、Codex / Claude Code / OpenCode 三宿主端到端验收仍待完成。项目尚未指定对外发行许可证。第三方来源与条款见 [源码说明](../THIRD_PARTY_NOTICES.md) 和 [依赖说明](../THIRD-PARTY.txt)。
