# dsh-home-sync

[English](README.md) | 简体中文

[![npm](https://img.shields.io/npm/v/dsh-home-sync)](https://www.npmjs.com/package/dsh-home-sync)
[![Node](https://img.shields.io/badge/node-%3E%3D20-informational)](#环境要求)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![GitHub](https://img.shields.io/badge/GitHub-OverDustD7%2Fdsh--home--sync-24292e)](https://github.com/OverDustD7/dsh-home-sync)

把 DSH 主目录（配置文件与 Mnemon 记忆数据）放进你自己控制的 Git 仓库，让几台机器共用一套配置；面板负责拉取、提交与推送，初始化在替换任何文件之前先做备份。

## 发布与维护状态

- 状态：维护中。
- 支持：提供 `webServer`、`timer`、`connection` 的 DSH web profile，宿主须支持鉴权路由或旧版 `connection.requestRejection` 接口。需要 Node.js 20 或更新版本、Git 和可访问的 Git 远端。
- 不支持：不提供上述服务的宿主或 profile；ACP、headless、SDK profile 未测试。
- 当前宿主适配层已通过 DSH 0.2.3-alpha.2 的隔离测试，旧版本曾在 DSH 0.1.2-rc.1 上验证。其他 DSH 版本未验证。
- 当前版本：见 [tags](https://github.com/OverDustD7/dsh-home-sync/tags) 或上方 npm badge，本文不写死版本号。
- 早期复核报告是本地内部资料，不随本仓库分发；`test/` 与 `npm test` 是公开可复现的验证入口。

## 环境要求

- Node.js 20 或更新版本。
- Git 在 `PATH` 中。
- 提供 `webServer`、`timer`、`connection` 且具有兼容鉴权路由的 DSH 宿主。

## 安装

### 从 npm 安装（推荐）

```powershell
dsh plugin --profile web add dsh-home-sync
```

装完重启 DSH web，刷新浏览器。已发布包无需构建，也没有第三方运行时依赖。

成功信号：重启后面板按钮出现在 Web 界面，打开后能看到当前分支与状态。

### 从 GitHub 安装

```powershell
dsh plugin --profile web add github:OverDustD7/dsh-home-sync
```

### 从本地源码安装

```powershell
dsh plugin --profile web add link:{{CHECKOUT_PATH}}
```

`{{CHECKOUT_PATH}}` 是你机器上的源码目录。`link:` 安装直接读取该目录：后端改动后重启 DSH web，界面改动刷新浏览器即可。

### 离线/隔离网络设备

```powershell
npm pack --pack-destination dist
```

把压缩包拷到目标机，在压缩包所在目录执行：

```powershell
dsh plugin --profile web add ./dsh-home-sync-{{VERSION}}.tgz
```

若目标机器的包管理器无法使用本地 tarball，可把包解压到任意持久目录，再将该目录中的 `package` 子目录以 `link:` 安装；不要把临时解压目录作为长期链接目标。

## 快速使用

1. 从面板按钮打开面板。面板显示当前分支、未提交文件、待推送与待拉取数量，以及最近一次操作结果。当前界面使用中文标签。
2. 设置分支、自动同步开关与间隔并保存。配置位于 `<DSH_HOME>/dsh-home-sync.json`。
3. 执行“拉取”，把本地仓库快进到远端。
4. 执行“同步到远端”，提交允许同步的本地改动、整合远端并推送。

看到操作 toast 报告成功、状态区不再有待提交、待推送或待拉取，说明这一轮完成。成功之后计数又回升，说明期间出现了新的本地文件或远端又有新提交。

## 配置、数据与权限

数据与权限摘要：

- 读取：只读下列白名单中的文件，全部在 DSH 主目录内。
- 写入：主目录 Git 仓库里的提交、`<DSH_HOME>/dsh-home-sync.json`、`<DSH_HOME>.home-sync-history.json`、`<DSH_HOME>.home-sync-lock`，以及主目录旁的初始化备份 `<DSH_HOME>.home-sync-backups/`。
- 收集：没有收集。不上报数据、不调用外部服务；网络流量只有针对你配置的远端的 Git 操作。
- 权限：需要读写 DSH 主目录及其旁路路径，并执行 `git` 子进程。数据接口经过宿主身份校验与 Host/Origin 校验。新版宿主在路由层鉴权，仅允许具备 owner 身份的连接操作数据；旧版沿用 `connection.requestRejection`。缺少兼容的鉴权路由时插件不启用。POST 只接受 JSON，界面脚本本身不含用户数据。
- 不进入提交：凭据、会话、附件、`node_modules`。已暂存或已跟踪的禁止文件会阻止同步。

### 设置

| 设置项 | 作用或约束 |
| --- | --- |
| `branch` | 同步分支 |
| `autoPullOnStartup` | 插件启动时拉取 |
| `autoSync` | 按间隔执行完整同步 |
| `syncIntervalSeconds` | 整数，15–86400 |
| `commitMessage` | 提交信息，1–1000 字符 |
| `sshBatch` | 使用 SSH 批处理模式 |

旧配置项 `autoSyncOnStartup` 会迁移为 `autoSync`；两者同时存在时以 `autoSync` 为准。

配置损坏时不会退回默认值，也不会开启自动任务。修复或恢复该 JSON 后重启 DSH。写入时先落盘临时文件再替换原文件，初始化另外保留一份配置备份。

### 允许同步的文件

- `.gitignore`、`settings.yaml`、根目录 `cordis.patch.yml`。
- `profiles/web/` 下的 `package.json`、`pnpm-lock.yaml`、`pnpm-workspace.yaml`、`cordis.yml`、`cordis.patch.yml`、`.dsh-market/state.json`。
- `mnemon/` 下非隐藏文件，但排除名称为 `data`、`state`、`credential`、`credentials`、`secret`、`secrets` 的路径段，以及 `.log`、`.wal`、`.shm` 文件。

### 推送前审计

推送前审计将要推送的提交及其树，上限 1000 个提交。唯一推送目标就是拉取目标时，只审计「远端跟踪引用..HEAD」这一段：更早的祖先已经在那个仓库里，本次推送不会让它们新增暴露。一旦配置了额外推送目标（它可能从未收到过这段历史），就退回审计 HEAD 可达的完整历史；取不到跟踪引用时同样退回。被审计范围内出现禁止文件时停止发布，即使该文件当前已被删除。范围超过上限时，先人工整理成干净的同步历史。

推送只更新所选分支，不自动跟随标签或镜像其他引用。多个远端之间不具备事务性，网络部分失败时需要重试。插件不对允许文件做字段级脱敏，因此不要在允许同步的配置或记忆里保存不希望上传的内容。

### 运行锁

跨进程锁目录为 `<DSH_HOME>.home-sync-lock`，其中 `owner.json` 记录持锁进程与起始时间，其修改时间兼作心跳。进程被强杀或系统异常关机留下的锁会被自动接管：持有人信息缺失或损坏、持锁进程已不存在、或心跳超过 15 分钟未更新时，旧锁会被改名为 `<DSH_HOME>.home-sync-lock.stale-<时间戳>` 并继续本次操作，接管情况写进操作消息。仍由存活进程持有的新鲜锁依然返回 busy。未完成的初始化应先按备份恢复。

### 设备初始化与备份

两种初始化模式都会先备份。`merge` 表示备份后手动合并，并不表示自动把两份记忆合并。

1. 从远端抓取到独立临时仓库，检查目标路径与文件类型。
2. 检查本机路径碰撞，备份所有可能被覆盖或删除的文件、原 Git 元数据与插件配置。
3. 验证备份期间本地文件没有变化，应用允许的文件，并设置目标分支、origin 与 upstream。
4. 成功后暂停自动同步与启动拉取，便于核对结果、手动挑拣需要的内容，再重新开启自动任务。

支持全新目录、已执行 `git init` 但尚无首次提交的独立仓库，以及把现有设置切换到历史不相关的远端。成功响应返回实际配置，界面立即刷新自动开关。初始化视为显式重置设置，当前表单以服务端配置为准。

备份位于主目录旁的 `<DSH_HOME>.home-sync-backups/init-*`，不在被同步的工作区内。默认主目录时类似 `~/.dsh.home-sync-backups/init-*`。

| 备份项 | 内容 |
| --- | --- |
| `files/` | 原文件 |
| `repository/` | 原 `.git`，包含本地历史、索引与远端配置 |
| `config.json` | 原插件配置（原先存在时） |
| `manifest.json` | 目标、阶段、原文件存在状态与校验值 |
| `MERGE.md` | 恢复说明 |

可捕获的执行错误会尝试恢复原状态。断电或强制结束进程不能保证自动恢复：先停止 DSH，按 manifest 恢复 `files/`，把 `repository/` 还原为 `.git`，恢复原配置，并移除清单中原先不存在的新文件。不要在 DSH 正写入记忆数据时执行恢复。初始化明确拒绝 Git worktree 与链接式 `.git`。初始化期间其他程序也应避免写入同步文件：插件锁只协调本插件实例，不能暂停别的插件或人工 Git 操作。

## 升级与卸载

升级：重新执行 npm 安装命令，然后重启 DSH web。设置、操作记录、备份与被同步的 Git 仓库都会保留。

卸载：从 web profile 的依赖中移除 `dsh-home-sync`（例如 `dsh plugin --profile web remove dsh-home-sync`），然后重启 DSH web。插件不会自动删除任何数据：`<DSH_HOME>/dsh-home-sync.json`、`<DSH_HOME>.home-sync-history.json`、`<DSH_HOME>.home-sync-lock` 与 `<DSH_HOME>.home-sync-backups/` 保留在原处，直到你自行删除；主目录 Git 仓库保持原样。

## 已知限制与排错

- 内容冲突时在推送前停止，撤销未完成的合并并保留本地提交。手动解决冲突后重试；插件不会 force push。
- 宿主被强杀写坏的跟踪引用（`refs/dsh-home-sync/branches/<分支>`）会在下一次同步时先删掉损坏的引用文件再重新抓取，接管情况写进操作消息。
- 配置损坏会暂停自动任务，而不是退回默认值：在配置恢复可读之前不会注册定时任务，读取配置的操作返回 `config-corrupt`。修复或恢复 JSON 文件后重启 DSH。
- 持锁进程已死亡时，最多 15 分钟没有心跳即被接管；仍存活的持锁者照常返回 busy，等这次操作结束即可。
- 只接受普通文件：符号链接、硬链接、子模块、越界路径、Windows 保留名称与大小写冲突都会被拒绝。Git hooks 与提交签名仍遵循你自己的 Git 配置，Git 子进程设置了超时与非交互凭据模式。
- 待推送历史超过 1000 个审计提交时阻断发布，需先人工整理历史。
- 审计对象是文件，不做字段级内容检查；提交进去的值会按原样发布。

常见错误：

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| 安装后看不到同步按钮 | 未重启 DSH web，或宿主不提供所需服务 | 核对宿主服务，重启 DSH web，刷新浏览器 |
| 状态显示读取失败 | 主目录还不是带远端的 Git 仓库 | 执行设备初始化并选择目标分支 |
| 操作返回忙碌 | 另一个同步或配置写入正在执行 | 等它结束；陈旧锁会自动接管 |
| HTTP 接口返回 401 | 请求没有宿主已登录会话 | 从 DSH Web 界面打开面板，不要直接调用接口 |

## 开发与详细文档

```powershell
npm run check
npm test
```

`npm run check` 检查三个库模块的语法与 README 正文和语言链接（`scripts/check-docs.mjs`）；同一项文档检查接入 npm 打包流程，打包时不要使用 `--ignore-scripts`。文档统一保存为 UTF-8，用脚本修改时读取与写入都显式指定 UTF-8，不依赖系统代码页。

测试使用系统临时目录、虚构文件与本地 Git 远端，不访问真实 DSH 主目录或真实账号；测试仓库保留在临时目录便于诊断。浏览器测试使用独立临时 Chrome/Edge 配置，没有可用浏览器时跳过，可用 `CHROME_PATH` 指定。宿主兼容性测试只在 `DSH_HOST_MODULES` 指向已安装 DSH 的 `node_modules/@deepseek-ai` 时运行，否则跳过。测试使用宿主路由与连接方法、虚构身份和独立 HTTP 服务，不启动实际使用的 DSH profile。

## 反馈与安全报告

- 问题反馈：https://github.com/OverDustD7/dsh-home-sync/issues
- 安全：当前暂不提供私密渠道。不要在公开 issue 里贴凭据、令牌或个人数据；描述受影响版本与文件即可，不要复述敏感值本身。

## 许可证与第三方说明

许可证：MIT，见 [LICENSE](LICENSE)。

第三方组件：无。本包没有运行时依赖。
