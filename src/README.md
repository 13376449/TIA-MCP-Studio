# TIA MCP Studio 核心开发目录（src）

本目录预留用于后续开发 **TIA MCP Studio** 可视化集成平台：
- `detector/`：博途版本与 Openness 注册表/进程自动探测引擎
- `gateway/`：统一 MCP 路由、分级权限闸门（`read-only` / `read-write` / `full`）、`preflight_scl` 预检与单项目写会话锁
- `ui/`：可视化控制面板（环境体检、版本映射、交互式调试台、日志流、客户端配置同步）

详细架构与里程碑请参阅 [../docs/TASK_SPEC.md](../docs/TASK_SPEC.md)。
