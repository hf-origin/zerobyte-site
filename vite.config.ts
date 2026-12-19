import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// 生产构建把 JS/CSS 全部内联进一个 index.html，因此 `file://` 直接打开可用。
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  build: {
    target: 'es2020',
  },
});
