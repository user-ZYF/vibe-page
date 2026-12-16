import type { CanvasRootElement } from './element';
import type { ParsedCssRule } from './style';

export type * from './element';
export type * from './style';

/** 服务端持久化的画布数据结构 */
export interface CanvasStorageData {
  /** 根元素（含整棵子元素树，与普通元素一样参与协作同步） */
  root: CanvasRootElement;
  /** 样式规则清单 */
  styleRules?: ParsedCssRule[];
}
