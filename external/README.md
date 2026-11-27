# 外部可选工具挂载目录（External Tools）

本目录用于存放**非 MIT 协议**或需要用户自行获取授权的外部 TIA Portal MCP 工具（当前本地存放 `tiacommander-mcp` 文档与配置模板参考）。

## 合规说明
- `tiacommander-mcp` 为 **SIA A4 Studio 闭源商业软件（Proprietary EULA）**，其许可协议禁止修改、反编译、二次分发或用于开发竞品。
- 本仓库 `.gitignore` 已自动忽略 `external/tiacommander-mcp/`，确保你在推送到 GitHub 时不会误传任何受限内容。
- 如你在实际工程中需要维护 **TIA Portal V17–V19** 老版本项目并已自行合法获取 `TiaCommander` 运行时，可在可视化平台的“外部挂载”设置中手动指定其本地可执行文件路径独立运行。
