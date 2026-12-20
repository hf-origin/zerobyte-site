# 站内作品预览

每个小游戏 / 工具放在单独的子目录中，例如：

```
public/previews/my-game/index.html
public/previews/my-game/（其余 js / css / 图片资源）
```

- 构建时 `public/previews/` 会原样复制到 `dist/previews/`
- 发布作品时，「站内预览目录」填写 `previews/my-game/`
- 作品卡片进入站内详情页，并在页面内用 `iframe` 直接预览
- 预览与主站同源，已预留 `localStorage` 能力（用于保存进度/最高分）；请只放置开发者信任的作品文件
- 如果以后需要与主站完全隔离（例如开放任意用户上传），再迁移到独立预览域名或 Cloudflare R2
