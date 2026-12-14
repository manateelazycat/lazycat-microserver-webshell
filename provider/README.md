# LightOS WebShell 接入层

本包维护既有 Linux Provider：实例发现、鉴权、HTTP 路由、容器 agent 接入及外部资源。它不是供 PC 直接嵌入的终端核心。

## 入口与文件

- `server.go`：`Run(*core.Runtime)`、HTTP 监听与路由。根入口负责创建 Runtime。
- `instances.go`、`authorization.go`、`admin.go`、`publish.go`：实例列表、账号可见性、LightOS Admin 对接及服务发布。
- `instance_order.go`：`GET/POST /api/instance-order`，转发到管理端公开的 `/unsafe_api/instance-order`，沿用当前认证账号、Provider Origin 白名单和公开 selector，不引用管理端内部文件或 Go 包。只读/移动的是实例展示偏好，不改工作区与标签；新管理端未部署时返回真实错误，不冒充服务端保存成功。
- `assets.go`、`static_compression.go`：前端资源、缓存策略、内容版本和旧 Service Worker 兼容。
- `container_backend.go`、`container_activity.go`：实现 Core 的目标/队列后端接口，集中 `lightosctl` 命令与远程活动扫描。
- `agent_runtime.go`、`agent_protocol_update.go`：agent 安装、版本检查、复用、更新和原 attach 路径。
- `terminal_queue.go`：Unified WebSocket 的 HTTP 鉴权、升级、准备与控制分派；队列算法属于 Core。
- `workspace.go`、`workspace_recovery.go`：工作区 HTTP 接口与按账号/实例保存的可选重启恢复描述。
- `client_terminal.go`、`client_recovery.go`：PC 票据/Unified 转发与可选布局恢复，共用账号隔离的文档存储，不引用容器安装逻辑。
- `attachments.go`、`settings.go`、`devices.go`：原文件、设置和设备接口。
- `diagnostic_download.go`：Android 微服 WebView 的同源日志下载入口。按认证账号隔离，Markdown 只保留在内存中，下载链接有效期为两分钟。
- `dependencies.go`：显式列出沿用原调用形式的 Core/Unix/日志接口别名，便于审查跨包依赖。

## 边界与约束

本包依赖 Core、Unix 适配和内部公共模块；不得引用 lightos-admin 的内部 Go 包或私有实现。Core 不反向导入本包。

保留原账号、selector 与票据验证次序；HTTP 路径、头、状态码和 WebSocket 消息不因文件迁移改变。容器的用户名选择与用户切换脚本保持原有规则。

v35 显式兼容 v34/v33/v32/v31/v30/v29/v28/v27 及原容器兼容版本，版本升级不自动终止兼容的容器 agent。客户端的可选按需指标接口不改变容器入口和 v30 的 Local `queue-ready` 握手。二进制名、`agent` 子命令及 LPK 内的 `runtime/` 布局保持不变；Provider 不编入独立 SSH module。

版本是否最新、是否可 attach、是否支持工作区恢复、是否可导入内存快照是不同判断：v27/v28/v29/v30/v31/v32/v33/v34 继续提供标签排序和工作区恢复，v26/v27/v28/v29/v30/v31/v32/v33/v34/v35 使用同一快照 WASM；更早的兼容 agent 沿用字节回放。以后升级不能只修改版本常量而漏掉这些能力边界。

v70 的工作区动作可要求指定的 `workspace_generation`，创建会话可携带 `label`，并从同一次动作响应取得 `created_tab_id`。浏览器和 LightOS MCP 都使用现有的工作区和 Unified WebSocket 入口。v69 沿用已有 attach、工作区恢复和快照支持。

## 验证

根目录执行 `go build .`、`go vet ./...`、`npm run build`。既有 `lzc-build.yml` 和 lightos-admin 的 `lightos-build.sh` 继续使用同一构建入口及内嵌校验。

实际功能回归按 `spec-tests/ENVIRONMENT.md` 绑定设备/账号，检查容器列表、授权、工作区、文件、统一连接和重连；未在真实环境执行的内容不能标记通过。

Agent v59 沿用 v58 的 attach、工作区恢复和快照协议，补充 Linux 前台工具识别。v58 接入官方 Ghostty 图片核心，见 `core/README.md`。Provider 显式保留 v57 及既有 attach、工作区恢复兼容列表，也保留 v56/v57 的 GHOSTSNP 协商能力。图片会话仍使用原始历史回放；不会自动替换正在运行的旧 Agent 或重启用户进程。实际 WASM 摘要从随包分发清单读取，不在此维护独立兼容基线。

v52 在 v51 之上透传可选 `pane.agent {id,name,source}`（含通过 `di` 挂载的 agent，`source` 为 `di`；识别已安装的 Antigravity CLI `agy`）；旧客户端可忽略新增字段。身份不推断工作状态；无可靠进程身份时省略，继续显示普通命令。v52 同时撤回 OSC 133 语义区段的 agent 生命周期推断，并处理 CAN/SUB 取消控制字符串。帧、元数据和 `ghostty-snapshot-v1` 快照格式与 v51 相同，快照协商同时接受 v51 与 v52。Provider 与实例 daemon 需同时更新才有 agent 身份；已兼容的 v51 daemon 不会自动停止。只重启 Provider 不会停止独立实例 daemon；重启目标 daemon 会丢失其 shell/PTY 与内存历史，独立 DI 的 setsid daemon/子 PTY 可由 `di` 重新连接。

`program_status` 是可选对象，转发旧终端响应时必须保留字段缺失，不能补成零值对象，否则浏览器会误以为旧核心已经提供应用状态而关闭实时信号兼容。旧核心的当前连接由浏览器旁路观察实时生命周期控制序列；后台实例完整状态需要核心提供 v48 元数据。

`workspace_inspection.go` 提供 `GET /api/workspace?name=<selector>&inspect=1`，沿用容器/物理机的授权和账号隔离。容器使用支持检查的 Agent `inspect`，按实际版本补齐已有排序能力；物理机通过 `client_workspace_inspection.go` 优先读取 `/workspace/inspect`，仅当终端服务的这个路由确实返回 404/405 时兼容读取既有 `/workspace`。票据服务的 404/405、认证失败和其他请求错误不能被误判成客户端版本问题。

物理机兼容路径不调用重启恢复，不发送激活、尺寸、滚动历史修改或重建动作；旧核心保留原有首次读取默认工作区的初始化语义。这里只按 Provider、账号及 selector 缓存一分钟的路由选择，不缓存票据或会话内容；记录在兼容读取之前建立，避免慢请求每次重试都重复探测缺失路由。过期后重新检查专用接口，服务升级或重启后可以自行恢复。不得仅凭检查路由缺失要求更新 PC 客户端，也不自动替换正在工作的客户端进程。

`settings.go` 的 `GET /api/settings` 返回 `terminal_cursor_style`；既有字段级更新入口 `PUT /api/settings` 接受 `block`、`bar`、`underline`，未提供或传入 `null` 时不修改该字段，其他值返回 400。设置沿用字体目录内的原子存储，光标样式不下发 PTY、不触发重放。手工验证样式保存、刷新、修改其他设置后保留样式，以及无效值不会覆盖已有配置。

容器 Unified 转发复用 Core 的 `LogCheckpointDiagnostic`；原 attach 转发也在收到结构化故障时调用同一去重入口，因此首次解析故障进入应用汇总日志，不要求浏览器开启调试。不转发整个 Agent 日志文件，也不更改消息、ACK、尺寸边界或 PTY 生命周期。

v44 增加 `mobile_pre_input_enabled` 设置：GET 返回布尔值，PUT 支持字段级修改，缺失或 null 保持原值，旧配置默认关闭。它仅控制移动端预输入显示，不下发 PTY。显式保留 v43 及既有版本的 attach、工作区恢复和内存快照兼容；无须更新旧 Agent 即可使用此界面能力。

客户端 launcher v5 / host_protocol 1 通过限实例接入 API 登记、续权和准备更新，运行及目标版本跟随 LightOS LPK，产物摘要用于完整性与缓存。物理机 PTY 在进程内复用 hportal 的独立薄库，不增加 PTY RPC。

票据中的 `terminal_certificate` 存在时，clienttransport 在原 SDK gRPC 流内固定信任 worker 证书并建立 TLS，业务仍验证用途票据；缺少该字段的旧客户端保留 HTTP 兼容路径。

Agent v60 引入终端点击接管协议。Provider 保留 v59 的工作区、快照和 attach 兼容性。更新后的入口可拒绝旧页面的无授权尺寸声明，已运行的兼容 Agent 保持原有生命周期。

Agent v62 支持 Mac 物理机通过签名校验后的本机 Unix IPC 接入既有 Unified 队列。Provider 保留 v61 的协议和快照兼容能力。

Agent v61 沿用 v60 的终端帧、工作区和快照能力。Provider 使用非登录 shell 检查、安装和启动容器 Agent，通过退出码和标准输出中的完整回执判断执行结果，标准错误进入诊断记录。

Agent v65 随实例目录权限提示发布。Provider 使用实例用户检查目录权限，通过文件列表脚本输出识别权限拒绝并返回 HTTP 403。v64 继续支持 attach、工作区恢复和快照协商。

Provider 为 v66 工作区声明 `move_pane_to_existing_tab`。v65 继续支持原有 attach、恢复和快照协商。

`GET /api/settings` 随设置快照返回 `desktop_shortcut_presets`。`PUT /api/settings` 通过 `desktop_shortcut_preset` 更新一个预设，字段为 `id`、`name` 和 `shortcuts`。`{"id":"custom-…","delete":true}` 删除指定自定义预设，重复请求仍成功。`require_existing: true` 将编辑限于已有预设，避免较旧的页面恢复已删除的预设。内置 MacOS/Linux 的 `shortcuts: null` 恢复初始配置，`[]` 保存空配置。默认预设沿用 `desktop_shortcuts`。

v71 随快捷键预设删除发布，v70 继续支持 attach、工作区恢复和快照。

v72 在现有 `/api/attachments/download` 上支持网页下载进度。浏览器按随机 ID 查询当前账号和实例的传输状态，Provider 统计普通文件和 ZIP 流写入的实际字节。v71 继续支持 attach、工作区恢复和快照。
