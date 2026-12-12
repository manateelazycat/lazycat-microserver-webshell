# 终端鼠标协议模块

## 职责

本目录负责终端鼠标协议的工具无关责任域：读取 Ghostty mouse mode、Legacy/SGR 字节编码、桌面 press/move/release/wheel、为触控适配编码滚轮和点击、移动事件去重、本地 TUI 事件所有权，以及 listener 的 session 生命周期。

本模块不负责 TUI 身份识别、选择范围、Clipboard、输入队列、WebSocket、history replay、resize owner 或 Canvas presentation。桌面工具身份由 `terminal/tui_adapters/` 判定，通用触控的事件归属也在该模块处理。

## 公开入口与契约

外部只能从 `terminal/mouse/index.js` 导入：

- `createTerminalMouseController()`：唯一状态与编排入口，公开 `start()`、`trackingState()`、`hasTracking()`、`claimEvent()`、`encode()`、`sendWheel()`、`sendClick()`、`installSession()`、`disposeSession()` 和 `dispose()`。
- `createTerminalMouseLifecycle()`：session listener 与 cleanup 的幂等生命周期。
- `mouse_model.js` 导出的 mode、button、touch event 和 Legacy/SGR 编码函数：无 DOM、无 session registry 的纯协议模型。

TUI adapter 只能通过 controller 的 `hasTracking()`、`claimEvent()`、`sendWheel()` 和 `sendClick()` 协作；不得直接读取 controller 私有 `WeakSet` 或复制协议编码。

## 状态所有权

`mouse_controller.js` 管理本地事件所有权 `WeakSet`、每个会话的活动按键、最近移动序列和桌面滚轮余量。调用方注入窗格激活、选区清除、尺寸重申和输入发送。触控适配调用 `sendClick()` 和 `sendWheel()`。普通鼠标按下和抬起成对发送。

`mouse_lifecycle.js` 独占 shell/document listener 和清理函数。`mouse_model.js` 不持有 DOM、timer、session、socket 或可变全局状态。

桌面 `wheel` 在 controller 内按 session 累计位移：像素使用 renderer 当前 CSS 行高，行和页按终端行高及行数换算，每满一行编码一次滚轮输入，余量保留。方向、主轴、位移单位或鼠标跟踪模式变化时清理余量；有余量时通过现有 render 通知观察鼠标模式退出，session 销毁时取消订阅并清理。未满一行也必须消费事件，避免落入 Ghostty 的历史回滚或方向键路径。`momentum === true` 的事件只消费并清理余量，不转发；没有该标记时不猜测惯性。协议编码仍负责方向、坐标和修饰键，移动端传入的离散 `sendWheel()` 步数保持原语义。

## 生命周期与事件顺序

`installSession()` 幂等并按调用顺序安装 capture listener；session 销毁时 `disposeSession()` 必须移除 shell 与 document listener并清空临时状态。应用销毁时 `dispose()` 清理所有 session，后续编码、发送和事件认领全部失效。

安装顺序依次为输入焦点、默认选区、通用 TUI 触控、工具桌面适配、鼠标事件和桌面剪贴板。工具 adapter 先调用 `claimEvent()` 后，通用 mouse 的 down/move/up/click-like 路径必须跳过同一事件。移动端双击键盘请求必须继续在同步 `touchend` 调用栈内完成，不得使用 RAF、timeout 或 Promise。

## 文件清单

- `index.js`：单一公开入口。
- `mouse_controller.js`：事件所有权、桌面/触摸状态机、TUI 命令适配和 session 编排。
- `mouse_model.js`：Ghostty mode、button/modifier、touch event 与 Legacy/SGR 编码。
- `mouse_lifecycle.js`：session listener 和幂等清理。

## 依赖、guard 与最小回归

允许依赖 Ghostty mode 读取、selection 的 point-to-cell 公开 API，以及注入的输入、尺寸和焦点命令。禁止创建/关闭 WebSocket、修改 history cursor、触发 replay/reset、拥有 resize epoch，或提交 Canvas presentation。

最小回归覆盖 Legacy/SGR 按下、抬起、移动和滚轮，桌面拖动跨出窗格、右键与点击认领，以及通用触控发送滚轮和点击。

任何 mouse 操作都不得清空终端、触发或显示 history replay、snapshot、resize 或重连中间过程。

`terminal/wheel-reporting` 的手工回归使用 MacBook 触控板和真实终端鼠标上报，比较累计位移与收到的 CSI 数量，并在 pi 中确认精细滚动。检查明确标记的惯性、慢速/快速/反向滚动、普通鼠标、字号变化、会话隔离及退出 TUI 后的历史回滚；构建检查不代表这些场景已通过。
