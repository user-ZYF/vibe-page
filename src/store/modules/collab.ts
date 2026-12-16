import { computed, ref, shallowRef } from 'vue';
import { defineStore } from 'pinia';
import { cloneDeep } from 'lodash';
import { useWebSocket } from '@vueuse/core';
import { message } from 'ant-design-vue';
import router from '@/router';
import { useCanvasStore } from '@/store/modules/canvas';
import { useAuthStore } from '@/store/modules/auth';
import { CollabCloseCodeEnum, CollabMsgTypeEnum, CollabStatusEnum } from '@/constants/collab';
import type { CanvasStorageData } from '@/types/canvas';
import { deriveOps, applyOps, filterLocalOps, rebaseLocalOps } from '@/utils/collab-ops';
import { findElementInTree } from '@/utils/canvas/tree-traversal';
import type {
  CollabInitMsg,
  CollabOpBcastMsg,
  CollabServerMsg,
  CollabClientMsg,
  CollabMember,
  CollabOp,
} from '@/api/model/collab';

/** 协作状态 store */
export const useCollabStore = defineStore('collab', () => {
  /** 连接状态 */
  const status = ref(CollabStatusEnum.UNDEFINED);
  /** 连接失败的关闭码（status 为 FAILED 时有效） */
  const failReason = ref(CollabCloseCodeEnum.UNDEFINED);
  /** 在线成员列表 */
  const members = ref<CollabMember[]>([]);
  /** elementId -> 选中该元素的成员列表 */
  const selections = ref(new Map<string, CollabMember[]>());
  /** 自己的用户 ID */
  const selfUserId = ref<number | null>(null);
  /** 页面标题 */
  const pageTitle = ref('');
  /** 页面所有者用户 ID */
  const pageUserId = ref<number | null>(null);

  const canvasStore = useCanvasStore();

  /** 服务器确认过的画布数据 */
  const baseData = shallowRef<CanvasStorageData | null>(null);
  /** 所有的本地修改 */
  let allLocalOps: CollabOp[] = [];
  /** 已发送但未确认的本地修改 */
  let pendingLocalOps: CollabOp[] = [];
  /** WebSocket 实例 */
  let socket: ReturnType<typeof useWebSocket> | null = null;

  /** 是否已加入协作房间 */
  const isConnected = computed(() => status.value === CollabStatusEnum.CONNECTED);
  /** 是否允许编辑画布 */
  const canEdit = computed(
    () =>
      // 收到过画布数据后才允许编辑
      baseData.value !== null && status.value !== CollabStatusEnum.FAILED && status.value !== CollabStatusEnum.UNDEFINED,
  );
  /** 除自己外的在线成员 */
  const otherMembers = computed(() => members.value.filter((m) => m.userId !== selfUserId.value));
  /** 是否有其他协作者在线 */
  const hasOthers = computed(() => otherMembers.value.length > 0);

  /** 提交消息 */
  function commit(payload: CollabClientMsg) {
    // ws只允许传输字符串或二进制数据
    socket?.send(JSON.stringify(payload));
  }

  /** 发送本地操作 */
  function sendLocalOps() {
    if (!baseData.value || !allLocalOps.length || pendingLocalOps.length || !isConnected.value) return;
    pendingLocalOps = allLocalOps;
    commit({ type: CollabMsgTypeEnum.OP, baseData: baseData.value, canvasData: localCanvasData(), ops: pendingLocalOps });
  }

  /** 本地画布快照 */
  function localCanvasData(): CanvasStorageData {
    return canvasStore.getCanvasData();
  }

  /** 连接断开处理 */
  function handleFail(code: number) {
    switch (code) {
      case CollabCloseCodeEnum.ROOM_FULL:
        message.warning('协作人数已满，暂时无法加入');
        break;
      case CollabCloseCodeEnum.DUPLICATE_USER:
        message.warning('该画布已在其他窗口打开');
        break;
      case CollabCloseCodeEnum.SHARE_DISABLED:
        message.warning('分享已关闭，协作已结束');
        break;
      case CollabCloseCodeEnum.FORCE_OFFLINE:
        // 会话失效：清理登录态并跳登录页
        status.value = CollabStatusEnum.FAILED;
        failReason.value = code as CollabCloseCodeEnum;
        message.error('账号已在其他设备登录，请重新登录');
        useAuthStore().clearAuth();
        router.push('/login');
        return;
      default:
        // pageId非法、JWT无效、shareToken无效等
        if (!baseData.value) {
          status.value = CollabStatusEnum.FAILED;
          failReason.value = code as CollabCloseCodeEnum;
          message.error('无法加入协作');
          router.push('/');
          return;
        }
        status.value = CollabStatusEnum.CONNECTING;
        return;
    }
    status.value = CollabStatusEnum.FAILED;
    failReason.value = code as CollabCloseCodeEnum;
    router.push('/');
  }

  /** 远程同步触发的画布加载 */
  function remoteLoad(base: CanvasStorageData, canvasData: CanvasStorageData) {
    baseData.value = cloneDeep(base);
    canvasStore.loadCanvasData(canvasData);
  }

  /** 重发本地修改请求和选中消息 */
  function resend() {
    // 补发修改
    pendingLocalOps = [];
    allLocalOps = baseData.value ? deriveOps(baseData.value, localCanvasData()) : [];
    sendLocalOps();
    // 补发选中
    const cur = canvasStore.selectedElementId;
    if (cur && baseData.value && isConnected.value) {
      commit({ type: CollabMsgTypeEnum.SELECTION, prev: null, cur, baseData: baseData.value });
    }
  }

  /** 初始化 */
  function handleInit(msg: CollabInitMsg) {
    // 重连前的画布数据
    const prevBaseData = baseData.value ? cloneDeep(baseData.value) : null;

    // 保存状态信息
    selfUserId.value = useAuthStore().userInfo?.id ?? null;
    pageTitle.value = msg.title;
    pageUserId.value = msg.userId;
    members.value = msg.members;
    selections.value = new Map(msg.selections.map((s) => [s.elementId, s.members]));

    if (prevBaseData) {
      rejoinCanvas(prevBaseData, msg.canvasData);
    } else {
      remoteLoad(msg.canvasData, cloneDeep(msg.canvasData));
    }
  }

  /** 断线重连后的画布同步 */
  function rejoinCanvas(prevBaseData: CanvasStorageData, remoteCanvasData: CanvasStorageData) {
    // 重连前的选中元素
    const selected = canvasStore.selectedElementId;
    const rebased = rebaseLocalOps(prevBaseData, localCanvasData(), remoteCanvasData, pendingLocalOps);

    pendingLocalOps = [];
    allLocalOps = rebased.ops;
    remoteLoad(remoteCanvasData, cloneDeep(rebased.canvasData));
    if (rebased.dropped) {
      message.warning('你的部分修改与协作者冲突，已同步为最新版本');
    }
    sendLocalOps();
    // 恢复选中
    if (selected && findElementInTree(canvasStore.root, selected)) {
      canvasStore.selectElement(selected);
      commit({ type: CollabMsgTypeEnum.SELECTION, prev: null, cur: selected, baseData: remoteCanvasData });
    }
  }

  /** 处理协作者操作 */
  function handleRemoteOp(msg: CollabOpBcastMsg) {
    if (!baseData.value) return;
    // 最新的本地操作列表
    const localOps = deriveOps(baseData.value, localCanvasData());

    // 过滤掉冲突的本地操作
    const { ops: survivingOps, dropped } = filterLocalOps(localOps, msg.ops, baseData.value, msg.canvasData);
    if (dropped) {
      message.warning('你的部分修改与协作者冲突，已同步为最新版本');
    }

    const newBase = msg.canvasData;
    const newLocal = survivingOps.length ? applyOps(newBase, survivingOps) : newBase;

    allLocalOps = survivingOps;

    // 选中处理
    const selected = canvasStore.selectedElementId;
    remoteLoad(newBase, cloneDeep(newLocal));
    if (selected && findElementInTree(canvasStore.root, selected)) {
      canvasStore.selectElement(selected);
    }
    // 在飞的包必然被拒收，尝试重发无冲突操作
    sendLocalOps();
  }

  /** 消息分发 */
  function onMessage(msg: CollabServerMsg) {
    switch (msg.type) {
      case CollabMsgTypeEnum.INIT:
        handleInit(msg);
        return;
      case CollabMsgTypeEnum.ACK:
        if (pendingLocalOps.length && baseData.value) {
          baseData.value = applyOps(baseData.value, pendingLocalOps);
        }
        resend();
        return;
      case CollabMsgTypeEnum.REJECT:
        // 本地画布基于旧基准，需要rebase并丢掉冲突操作，可视为迷你版断线
        if (baseData.value) {
          // 被拒的操作确定未被服务端应用，不应视作远程基准的一部分
          pendingLocalOps = [];
          rejoinCanvas(baseData.value, msg.canvasData);
        } else {
          remoteLoad(msg.canvasData, cloneDeep(msg.canvasData));
        }
        return;
      case CollabMsgTypeEnum.OP_BCAST:
        handleRemoteOp(msg);
        return;
      case CollabMsgTypeEnum.SELECTION_UPDATE:
        // 服务端下发该元素当前的完整标记状态，空成员列表即清除
        if (msg.members.length) {
          selections.value.set(msg.elementId, msg.members);
        } else {
          selections.value.delete(msg.elementId);
        }
        return;
      case CollabMsgTypeEnum.MEMBERS:
        members.value = msg.members;
        return;
    }
  }

  /**
   * 加入协作房间
   * @param pageId 页面 ID
   * @param shareToken 分享令牌
   */
  function join(pageId: number, shareToken = '') {
    const authStore = useAuthStore();

    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    const url =
      `${proto}://${location.host}/ws?pageId=${pageId}` +
      `&token=${encodeURIComponent(authStore.accessToken)}` +
      `&share=${encodeURIComponent(shareToken)}`;

    status.value = CollabStatusEnum.CONNECTING;
    socket = useWebSocket(url, {
      // 连接建立
      onConnected: () => {
        status.value = CollabStatusEnum.CONNECTED;
      },
      // 自动重连配置
      autoReconnect: {
        // 服务器主动拒绝时不自动重连
        retries: () => failReason.value === CollabCloseCodeEnum.UNDEFINED,
        // 重连尝试间隔（ms）
        delay: 2000,
      },
      // 消息接收
      onMessage: (_ws, event) => {
        try {
          onMessage(JSON.parse(event.data));
        } catch {}
      },
      // 连接失败&断开
      onDisconnected: (_ws, event) => {
        // 客户端主动断开
        if (status.value === CollabStatusEnum.UNDEFINED) return;
        handleFail(event.code);
      },
    });
  }

  /** 画布变化时，重算未确认操作并发送 */
  function syncLocalOps() {
    if (!baseData.value) return;
    allLocalOps = deriveOps(baseData.value, localCanvasData());
    sendLocalOps();
  }

  /** 选中变化，发送最新选中 */
  function syncSelection(id: string | null, prev: string | null) {
    if (!baseData.value || !isConnected.value) return;
    commit({ type: CollabMsgTypeEnum.SELECTION, prev, cur: id, baseData: baseData.value });
  }

  /** 离开协作房间 */
  function leave() {
    socket?.close();
    socket = null;
    allLocalOps = [];
    pendingLocalOps = [];
    reset();
  }

  /** 重置协作状态 */
  function reset() {
    status.value = CollabStatusEnum.UNDEFINED;
    failReason.value = CollabCloseCodeEnum.UNDEFINED;
    members.value = [];
    selections.value = new Map();
    selfUserId.value = null;
    pageTitle.value = '';
    pageUserId.value = null;
    baseData.value = null;
  }

  return {
    status,
    failReason,
    members,
    selections,
    selfUserId,
    pageTitle,
    pageUserId,
    baseData,
    isConnected,
    canEdit,
    otherMembers,
    hasOthers,
    join,
    leave,
    reset,
    syncLocalOps,
    syncSelection,
  };
});
