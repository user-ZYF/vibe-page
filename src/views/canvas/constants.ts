import { CanvasElementTypeEnum } from "@/constants/canvas";
import { ResizeDirEnum } from "@/constants/style";
import type { ValidResizeDirEnum } from './types';

/** 调整尺寸方向列表 */
export const RESIZE_DIRS: ValidResizeDirEnum[] = [
  ResizeDirEnum.N,
  ResizeDirEnum.E,
  ResizeDirEnum.S,
  ResizeDirEnum.W,
  ResizeDirEnum.NE,
  ResizeDirEnum.NW,
  ResizeDirEnum.SE,
  ResizeDirEnum.SW,
];

/** 调整尺寸方向对应的 CSS class 后缀 */
export const RESIZE_DIR_CLASS_MAP: Record<ValidResizeDirEnum, string> = {
  [ResizeDirEnum.N]: 'n',
  [ResizeDirEnum.E]: 'e',
  [ResizeDirEnum.S]: 's',
  [ResizeDirEnum.W]: 'w',
  [ResizeDirEnum.NE]: 'ne',
  [ResizeDirEnum.NW]: 'nw',
  [ResizeDirEnum.SE]: 'se',
  [ResizeDirEnum.SW]: 'sw',
};

/** 当前选中元素是否有额外属性配置 */
export const EXTRA_CONFIG_TYPES = [
  CanvasElementTypeEnum.TABLE,
  CanvasElementTypeEnum.TABLE_DATA,
  CanvasElementTypeEnum.TABLE_HEADER_CELL,
  CanvasElementTypeEnum.TABLE_COL_GROUP,
];
