import type { CollabMsgTypeEnum, CollabOpTypeEnum } from '@/constants/collab';
import type { CanvasStorageData, CanvasElement } from '@/views/Canvas/types';
import type { StyleRuleTypeEnum } from '@/constants/style';

/** 新增元素操作（parentId 为空表示替换根元素，用于根元素 id 变更场景） */
export interface CollabAddOp {
  /** 操作类型 */
  type: CollabOpTypeEnum.ADD;
  /** 目标父元素 id */
  parentId: string;
  /** 插入到目标父元素 children 中的下标 */
  index: number;
  /** 新增元素（含完整子树；parentId 为空时为整棵根元素） */
  element: CanvasElement;
}

/** 删除元素操作（含子树） */
export interface CollabRemoveOp {
  /** 操作类型 */
  type: CollabOpTypeEnum.REMOVE;
  /** 元素 id */
  id: string;
}

/** 更新元素属性操作 */
export interface CollabUpdateOp {
  /** 操作类型 */
  type: CollabOpTypeEnum.UPDATE;
  /** 元素 id */
  id: string;
  /** 属性补丁（值为null表示被删除） */
  props: Record<string, unknown>;
}

/** 样式规则设置 */
export interface CollabStyleOp {
  /** 操作类型 */
  type: CollabOpTypeEnum.STYLE_SET;
  /** 选择器 */
  selector: string;
  /** 规则类型 */
  ruleType: StyleRuleTypeEnum;
  /** 完整规则文本 */
  ruleBlockText?: string;
  /** 样式声明（value为null表示删除该属性；对象缺省表示删除整条规则） */
  style?: Record<string, string | null>;
}

/** 协作语义操作 */
export type CollabOp =
  | CollabAddOp
  | CollabRemoveOp
  | CollabUpdateOp
  | CollabStyleOp;

/** 本地操作冲突裁剪结果 */
export interface FilterLocalOpsResult {
  /** 裁剪后的无冲突本地操作 */
  ops: CollabOp[];
  /** 是否有本地操作因冲突被丢弃 */
  dropped: boolean;
}

/** 变基后的结果 */
export interface RebaseLocalOpsResult extends FilterLocalOpsResult {
  /** 变基后的画布数据 */
  canvasData: CanvasStorageData;
}

/** 成员信息 */
export interface CollabMember {
  /** 用户 ID */
  userId: number;
  /** 昵称 */
  nickname: string;
}

/** 远程选中标记信息 */
export interface CollabSelectionInfo {
  /** 元素 ID */
  elementId: string;
  /** 选中该元素的成员列表 */
  members: CollabMember[];
}

/** 客户端提交修改 */
export interface CollabOpMsg {
  /** 消息类型 */
  type: CollabMsgTypeEnum.OP;
  /** 应用 ops 前的画布数据 */
  baseData: CanvasStorageData;
  /** 应用 ops 后的画布数据 */
  canvasData: CanvasStorageData;
  /** 语义操作列表 */
  ops: CollabOp[];
}

/** 客户端上报元素选中变化 */
export interface CollabSelectionMsg {
  /** 消息类型 */
  type: CollabMsgTypeEnum.SELECTION;
  /** 之前选中的元素 ID */
  prev: string | null;
  /** 当前选中的元素 ID */
  cur: string | null;
  /** 客户端基准画布数据 */
  baseData: CanvasStorageData;
}

/** 客户端发往服务端的消息联合 */
export type CollabClientMsg = CollabOpMsg | CollabSelectionMsg;

/** 服务端下发初始数据 */
export interface CollabInitMsg {
  /** 消息类型 */
  type: CollabMsgTypeEnum.INIT;
  /** 页面标题 */
  title: string;
  /** 页面所有者用户 ID */
  userId: number;
  /** 服务端基准画布 */
  canvasData: CanvasStorageData;
  /** 当前在线成员列表 */
  members: CollabMember[];
  /** 当前远程选中标记表 */
  selections: CollabSelectionInfo[];
}

/** 服务端确认修改 */
export interface CollabAckMsg {
  /** 消息类型 */
  type: CollabMsgTypeEnum.ACK;
}

/** 服务端拒绝修改 */
export interface CollabRejectMsg {
  /** 消息类型 */
  type: CollabMsgTypeEnum.REJECT;
  /** 服务器当前画布数据 */
  canvasData: CanvasStorageData;
}

/** 服务端广播其他成员的修改 */
export interface CollabOpBcastMsg {
  /** 消息类型 */
  type: CollabMsgTypeEnum.OP_BCAST;
  /** 应用后的服务端画布数据 */
  canvasData: CanvasStorageData;
  /** 语义操作列表 */
  ops: CollabOp[];
  /** 修改来源用户 ID */
  userId: number;
}

/** 服务端广播远程选中标记变化 */
export interface CollabSelectionUpdateMsg {
  /** 消息类型 */
  type: CollabMsgTypeEnum.SELECTION_UPDATE;
  /** 元素 ID */
  elementId: string;
  /** 选中该元素的成员列表（空数组表示标记已移除） */
  members: CollabMember[];
}

/** 服务端广播成员列表 */
export interface CollabMembersMsg {
  /** 消息类型 */
  type: CollabMsgTypeEnum.MEMBERS;
  /** 在线成员列表 */
  members: CollabMember[];
}

/** 服务端发往客户端的消息联合 */
export type CollabServerMsg =
  | CollabInitMsg
  | CollabAckMsg
  | CollabRejectMsg
  | CollabOpBcastMsg
  | CollabSelectionUpdateMsg
  | CollabMembersMsg;
