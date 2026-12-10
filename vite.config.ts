import { fileURLToPath, URL } from 'node:url'

import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd());
  return {
  plugins: [
    vue()
  ],
  server: {
    proxy: {
      [env.VITE_API_BASE_URL]: {
        target: env.VITE_API_PROXY_TARGET,
        changeOrigin: true,
      },
      /** 协作 WebSocket 代理 */
      '/ws': {
        target: env.VITE_API_PROXY_TARGET,
        changeOrigin: true,
        ws: true,
      },
    },
  },
  resolve: {
    // 强制 vue 及其运行时核心解析到同一份副本，避免 me-ui 引入另一份 vue 导致类型/实例不一致
    dedupe: ['vue', '@vue/runtime-core'],
    alias: [
      { find: '@', replacement: fileURLToPath(new URL('./src', import.meta.url)) },
      /** PostCSS 浏览器端打包时剔除 Node 专用依赖（等价于其 package.json browser 字段的 false），消除 externalized 警告 */
      ...['fs', 'path', 'url', 'source-map-js'].map((mod) => ({
        find: new RegExp(`^${mod}$`),
        replacement: fileURLToPath(new URL('./src/utils/node-builtin-stub.ts', import.meta.url)),
      })),
    ],
  },
  };
});
