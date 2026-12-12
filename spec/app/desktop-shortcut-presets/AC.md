# 场景 1：浏览器独立选择，预设内容跨端同步
ID: SC-DESKTOP-SHORTCUT-PRESETS
Profile: draft
Gate: required
Given 用户在两个浏览器访问同一个 WebShell 服务，一个启用 MacOS，另一个启用 Linux
When 用户在第一个浏览器添加命名预设并修改一个快捷键，再在第二个浏览器重新打开快捷键设置
Then 第二个浏览器仍启用 Linux，也能看到该预设及修改后的快捷键
And 两个浏览器刷新后分别恢复各自上次启用的预设

# 场景 2：默认预设沿用现有配置
ID: SC-DESKTOP-SHORTCUT-DEFAULT-COMPATIBILITY
Profile: draft
Gate: required
Given 用户已在升级前保存 WebShell 的桌面快捷键
When 用户安装新版本后在同一浏览器打开 WebShell
Then 默认预设显示并执行升级前保存的快捷键
And 编辑其他预设后，切回默认预设仍可使用原先保存的配置
