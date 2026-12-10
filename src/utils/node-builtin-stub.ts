/**
 * Node 内置模块浏览器桩
 * 供 vite resolve.alias 使用，替代 PostCSS 浏览器版不需要的 fs/path/url/source-map-js，
 * 与 postcss package.json browser 字段的 false 等价，避免 Vite 刷屏 externalized 警告
 */
export default {};
