/// <reference types="vite/client" />

/** 环境变量类型声明 */
interface ImportMetaEnv {
  /** 接口请求前缀 */
  readonly VITE_API_BASE_URL: string;
  /** 开发环境接口代理目标 */
  readonly VITE_API_PROXY_TARGET: string;
  /** 协作 WebSocket 服务地址（缺省走当前站点 /ws） */
  readonly VITE_WS_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<Record<string, unknown>, Record<string, unknown>, unknown>
  export default component
}

declare module 'postcss/lib/tokenize' {
  /** 分词单元：[类型, 原文, 起始偏移?, 结束偏移?]（符号类 token 仅含起始偏移） */
  export type CssToken = [string, string, number?, number?]
  /** CSS 分词器 */
  export interface CssTokenizer {
    /** 读取下一个 token，结束时返回 undefined */
    nextToken(): CssToken | undefined
  }
  export default function tokenize(input: { css: string; error?: (...args: unknown[]) => unknown }): CssTokenizer
}

declare module 'postcss/lib/parse' {
  import type { Root } from 'postcss'
  export default function parse(css: string): Root
}
