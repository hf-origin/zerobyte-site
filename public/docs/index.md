# 惊澜技术文档

所有技术文档均为纯 Markdown / JSON，可直接 HTTP GET，无需 JavaScript 或登录。

| 文档 | 纯文本地址 | 机器可读 Schema / 清单 |
| --- | --- | --- |
| 主题编写技术文档 | [theme-authoring.md](https://jl0.cc.cd/docs/theme-authoring.md) | [theme-authoring.schema.json](https://jl0.cc.cd/docs/theme-authoring.schema.json) |
| 作品接口技术文档 | [works-bridge-api.md](https://jl0.cc.cd/docs/works-bridge-api.md) | — |
| 文档清单（JSON） | [index.json](https://jl0.cc.cd/docs/index.json) | — |
| 站点级索引 | [llms.txt](https://jl0.cc.cd/llms.txt) | — |

在线页面：

- 主题编写文档：`https://jl0.cc.cd/#/docs/theme-authoring`
- 作品接口文档：`https://jl0.cc.cd/#/docs/works-bridge`
- 文档索引：`https://jl0.cc.cd/#/docs`

AGENT 建议读取顺序：`llms.txt` → `index.json` → 目标 `.md` / `.json`。主题包提交前可用 `theme-authoring.schema.json` 做静态校验，最终以服务端校验为准。
