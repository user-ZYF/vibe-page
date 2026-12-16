import type { CollabMember } from '@/api/model/collab';
import type { DropPositionEnum } from '@/constants/canvas';
import type { ResizeDirEnum } from '@/constants/style';
import type { CanvasInnerElementTypeEnum } from '@/types/canvas';

/** Layers拖拽落点目标 */
export interface LayersDropTarget {
  /** 拖拽目标落点 */
  position: DropPositionEnum;
  /** 目标父容器 id */
  parentId: string;
  /** 插入索引 */
  index: number;
}

/** 有效调整尺寸方向（排除 UNDEFINED） */
export type ValidResizeDirEnum = Exclude<ResizeDirEnum, ResizeDirEnum.UNDEFINED>;

/** 调整尺寸起始状态 */
export interface ResizeStartState {
  /** 拖拽方向 */
  dir: ResizeDirEnum;
  /** 起始鼠标 X 坐标 */
  startX: number;
  /** 起始鼠标 Y 坐标 */
  startY: number;
  /** 起始宽度（border-box） */
  startWidth: number;
  /** 起始高度（border-box） */
  startHeight: number;
  /** 最近一次拖拽出的宽度（border-box） */
  lastWidth: number;
  /** 最近一次拖拽出的高度（border-box） */
  lastHeight: number;
}

/** 组件分组配置 */
export interface ComponentGroup {
  /** 分组标识 */
  key: string;
  /** 分组标题 */
  header: string;
  /** 分组内组件列表 */
  components: CanvasInnerElementTypeEnum[];
}

/** 单个远程选中的展示矩形 */
export interface RemoteSelectionRect {
  /** 元素 ID */
  elementId: string;
  /** 距离画布容器左侧 */
  x: number;
  /** 距离画布容器顶部 */
  y: number;
  /** 宽度 */
  width: number;
  /** 高度 */
  height: number;
  /** 标记颜色 */
  color: string;
  /** 选中该元素的成员（昵称顿号拼接展示） */
  members: CollabMember[];
}
