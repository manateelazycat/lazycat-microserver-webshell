---
id: REQ-APP-DESKTOP-SHORTCUT-PRESETS-001
status: draft
---

# WebShell 桌面快捷键预设

## 背景

用户在 macOS 和 Omarchy 上使用同一个 WebShell。两套系统和浏览器占用的组合键不同。

## 需求目标

设置提供「默认」「MacOS」「Linux」三个预设。默认沿用现有 Web 快捷键及保存的自定义设置。MacOS 沿用原生客户端的绑定。Linux 沿用 Omarchy 的方向键操作习惯，组合键避开窗口和工作区操作。Command、Super 与 Windows 键在快捷键编辑器中统一显示为 Command。

用户可从当前配置添加有名称的新预设，也可切换预设、分别编辑其绑定。预设和绑定由服务端保存。每个浏览器独立记住上次启用的预设。

## 范围

覆盖同一个 WebShell 服务的桌面快捷键设置和浏览器间同步。系统或浏览器优先处理的按键可以在预设中更换。

## 非目标

移动端软件快捷键栏和原生客户端继续使用各自的设置入口。
