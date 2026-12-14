# Attachments 模块

## 职责

本目录负责附件弹层、主动剪贴板导入、文件选择上传、原生粘贴文件上传、上传进度面板、远端文件浏览、排序、选择和下载。上传仍限制为单批最多 32 个文件、单文件最大 2GB；下载最多 64 个条目。文件浏览器通过当前终端目录确定项目，按当前目标和项目 Git root（无法识别时使用首次目录的父目录）恢复上次成功打开的目录和排序方式。打开、导航和刷新后列表从顶部开始。修改时间距当前不超过 5 分钟时显示“刚刚”，实际时间仍保留在悬停提示中。

桌面与移动端的文件管理菜单从工具栏按钮处展开。有侧栏时沿用侧栏列宽，菜单保持在当前可视区域内。点击外侧或按 Escape 即可关闭，选择下载后打开目录浏览器。

从左上角文件管理选择「上传文件」时，Android 和桌面端直接打开系统文件选择器，可选择任意文件类型。iOS 移动端直接打开「照片图库」使用的系统选择面板。通过快捷键打开的移动端来源菜单提供照片图库、相机和本地文件。在 Android 容器内，单独选择「照片图库」时通过 `android_window.PreferPhotoPickerForNextInput()` 打开系统照片和视频选择器。

本模块不负责实例权限、账号鉴权、远端路径解析、符号链接安全或归档实现。浏览器只调用 Provider 的 `/api/attachments`、`/api/attachments/files` 和 `/api/attachments/download` 路由；目标可见性、路径授权和客户端票据仍由服务端校验。

通过 LightOS 内置入口下载时，Android 可用的 HTTP 下载链接附带建议文件名。LightOS 将该链接交给同一个 Provider 下载接口处理。

网页下载通过原有附件链接发起，由浏览器或宿主保存文件。附件模块按传输 ID 读取 Provider 的流式发送进度，关闭文件面板或切换会话后提示仍可见。传输完成的卡片停留两秒后关闭。iOS 内嵌网页在准备系统分享文件时从响应体读取实际接收进度。可得总长度时显示百分比，打包目录等未知长度的响应显示已传输字节数。

## 公开入口

外部只能从 `index.js` 导入。`createAttachmentsAPI()` 和 `validateAttachmentFiles()` 提供无界面的上传传输与文件校验能力，可由全局运行时注入独立预输入模块；草稿、上传事务和发送由该模块拥有。`createAttachmentsController()` 管理原文件管理入口。控制器公开 `start()`、`dispose()`、`openDialog()`、`closeDialog()`、`openBrowser()`、`closeBrowser()`、`closeAll()`、`importFromClipboard()`、`uploadPastedFiles()`、`selectFiles()`、`isFileInputTarget()`、`handleEscape()`、`handleTargetChange()`、`handleTabRemoved()`、`refreshUploadPanels()`、`isAnyOpen()` 和只读 `snapshot()`。

`uploadPastedFiles(files, { targetName, tabId })` 返回可等待的完成结果，结果固定携带创建时的实例、tab、上传 ID、状态和远端路径。它不拥有原生 paste 或文件拖放事件，也不直接向终端发送路径；应用级 paste controller 消费粘贴、拖放和移动端文件选择结果并负责原 pane fence。拖放入口由 `app/file_drop` 命中 pane 后调用 paste；移动端「上传文件」由注入的 `ingestSelectedFiles` 交给同一条 paste 链路。

`global-runtime.js` 只转发快捷键和菜单动作，在 tab 激活、搜索面板变化、实例切换、tab 删除、全局 Escape、启动和销毁时调用这些公开方法。外部不得读取或修改附件内部状态。

## 状态所有权

`attachments_controller.js` 是以下状态的唯一 owner：

- 附件选择弹层和文件浏览器开关。
- 当前浏览目标、路径、父路径、entries、排序、选择集合和请求 generation。
- 当前项目的目录记忆分区和 localStorage 持久化状态。
- 上传记录、XHR、进度、结果路径、完成回调、自动关闭 timer 和创建时绑定的实例/tab。
- 打开文件选择器时记录回填方式、实例和终端，选完文件后沿用该次操作的目标。手机及触摸布局（含展开态折叠屏、平板）直接写入上传结果，桌面手动上传复制路径。
- 剪贴板读取 generation 与文件选择前建立的 ClipboardItem reservation。
- 移动端边缘返回手势和延迟聚焦 generation。

View 只维护实际 DOM 节点及上传面板节点映射；API 只执行白名单 HTTP/XHR 请求；clipboard 只适配浏览器剪贴板能力；lifecycle 只注册和移除静态事件。它们都不能修改 controller 状态。

## 生命周期

- `start()` 幂等注册附件弹层、浏览器、触摸和文件输入 listener。
- 浏览器请求同时校验目标、browser generation、打开状态和 dispose 状态，确保实例切换或关闭弹层后的响应失效。首次列表响应确定记忆分区，记忆目录无法打开时使用首次列表。请求期间显示加载指示，成功返回空列表时显示空目录，当前目录读取失败时显示错误。
- 每个上传绑定创建时的实例和 tab。关闭 tab、切换目标或 `dispose()` 会先从 owner map 移除，再取消 XHR、timer、ClipboardItem reservation 和 DOM 面板，迟到回调只能成为空操作。
- 原生 paste 上传不再次复制路径；上传完成结果只发布给应用级 paste controller。桌面手动上传继续复制路径；移动端文件选择上传不复制路径，成功后由 paste 链路把路径写入当前终端。文件选择完成/取消后释放隐藏 file input 焦点并通过注入命令恢复终端输入目标。
- 剪贴板读取使用独立 generation；读取期间切换实例或销毁页面后不能继续发起上传。
- `navigator.clipboard.read()` 失败原因不得被吞掉；若文本降级也无法提供内容，权限边界必须作为可操作反馈返回。
- `dispose()` 幂等移除全部 listener、RAF、timer、XHR、剪贴板 reservation、body class 和动态上传面板。

## 文件清单

- `index.js`：模块唯一公开入口。
- `attachments_controller.js`：状态 owner、浏览/上传事务和跨层编排。
- `attachments_api.js`：Provider 附件白名单 URL、列表 fetch 和上传 XHR。
- `attachments_downloads.js`：浏览器下载交接、状态轮询和通知生命周期。
- `attachments_clipboard.js`：剪贴板文件读取、文本降级和延迟 ClipboardItem reservation。
- `attachments_model.js`：路径、entry、排序、大小、下载文件名和上传限制的纯逻辑。
- `attachments_view.js`：弹层、文件列表、面包屑、排序控件、下载触发和上传面板 DOM 适配。
- `attachments_lifecycle.js`：静态 listener 的注册与清理。

## 依赖方向

`global-runtime.js -> attachments/index.js -> attachments_controller.js`，以及 `app/paste -> 注入的 uploadPastedFiles 命令`。Controller 可以依赖本目录 API、clipboard、model、view 和 lifecycle；内部文件不得反向导入 `global-runtime.js`、应用 paste、工作区、终端 transport、历史或渲染实现。

当前目标、cwd、tab ID、活动 tab 和搜索面板状态通过只读 `getContext()` 进入模块；上传面板通过 `getTabHost(tabId)` 获取指定 tab 的挂载节点。模块不得修改 workspace 或 terminal session 对象。

## 测试与回归

- `attachments_controller_test.mjs`：目标切换迟到响应、客户端根路径、排序/选择/下载、上传进度与路径复制、paste 上传完成结果、file input 焦点、tab/dispose 清理和真实 listener 移除。
- `attachments_clipboard_test.mjs`：图片 Blob 命名、文本降级和主动读取权限错误保留。
- `runtime_shortcuts_test.go`：公开入口、README、`global-runtime.js` 边界、版本化静态资源和旧实现移除契约。
- `attachments_test.go`：服务端账号与实例授权、客户端代理、32 文件/2GB 上传限制、64 条下载、路径和归档安全。

最小回归步骤：运行 `spec-tests/app/paste/`，从系统剪贴板和文件选择器分别上传；确认原生图片/文件只上传一次、路径只进入原 pane 一次且没有 Enter，桌面手动上传仍复制路径并恢复焦点；再验证进度、手动关闭和 5 秒自动关闭、上传中关闭 tab/切换实例的迟到拒绝，以及文件浏览器的目录导航、排序和下载。桌面拖放上传运行 `spec-tests/app/file-drop/`。移动端文件选择上传运行 `spec-tests/app/mobile-upload-path/`。
