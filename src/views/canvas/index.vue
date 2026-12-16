<!-- ? 编辑器主页布局 -->
<template>
  <a-layout class="editor-layout" has-sider>
    <a-layout class="editor-left">
      <EditorHeader
        :title="pageTitle"
        :is-preview="isPreview"
        :is-mine="isMine"
        :can-undo="canvasHistoryApi.canUndo.value"
        :can-redo="canvasHistoryApi.canRedo.value"
        @back="handleBack"
        @toggle-preview="togglePreview"
        @undo="canvasHistoryApi.undo()"
        @redo="canvasHistoryApi.redo()"
        @code="handleCode"
        @clear="handleClear"
        @share="shareModalVisible = true"
      />
      <CodeEditModal v-model:open="codeModalVisible" />
      <ShareModal v-model:open="shareModalVisible" :page-id="pageId" />
      <a-layout-content class="editor-canvas">
        <!-- 首次 init 前不渲染画布；断线重连期间保留画布，支持离线编辑 -->
        <CanvasMain v-if="canEdit" />
      </a-layout-content>
    </a-layout>
    <EditorSider v-if="canEdit" :is-preview="isPreview" />
  </a-layout>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, provide } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { MeModal } from '@zyf_dsb/me-ui';
import EditorHeader from './components/header/index.vue';
import EditorSider from './components/sider/index.vue';
import CanvasMain from './components/main/index.vue';
import CodeEditModal from './components/header/CodeEditModal.vue';
import ShareModal from './components/header/ShareModal.vue';
import { canvasHistoryApi } from '@/hooks/useCanvasHistory';
import { useCanvasShortcuts } from '@/hooks/useCanvasShortcuts';
import { HIDDEN_KEYS, TOGGLE_SHOW_KEY, IS_PREVIEW_KEY } from '@/constants/canvas-context';
import { useCanvasStore } from '@/store/modules/canvas';
import { useCollabStore } from '@/store/modules/collab';
import { useAuthStore } from '@/store/modules/auth';
import { storeToRefs } from 'pinia';

defineOptions({
  name: 'EditorHome',
})

/** 是否处于预览模式 */
const isPreview = ref(false);

/** 代码预览弹窗是否开启 */
const codeModalVisible = ref(false);

/** 隐藏元素id列表 */
const hiddenKeys = ref<string[]>([]);

const canvasStore = useCanvasStore();
const collabStore = useCollabStore();
const authStore = useAuthStore();
useCanvasShortcuts(isPreview);
const { pageTitle, pageUserId, canEdit } = storeToRefs(collabStore);
const route = useRoute();
const router = useRouter();

/** 当前画布 ID */
const pageId = Number(route.params.id);
/** 协作分享令牌（通过分享链接进入时携带） */
const shareToken = String(route.query.share ?? '');
/** 是否画布所有者（决定分享入口与成员管理权限） */
const isMine = computed(() => Number(pageUserId.value) === Number(authStore.userInfo?.id));
/** 分享弹窗是否打开 */
const shareModalVisible = ref(false);

/** 返回画布列表 */
function handleBack() {
  router.push('/');
}

/** 切换显示/隐藏 */
function toggleShow(id: string){
  const found = hiddenKeys.value.includes(id);
  // 切换显示隐藏可能导致所选中元素的尺寸/位置受到影响，进而影响toolbar显示，这里暂时做取消选中处理
  canvasStore.selectElement(null);
  if(found){
    showElement(id);
  }else {
    hideElement(id);
  }
}

/** 显示元素 */
function showElement(id: string) {
  hiddenKeys.value = hiddenKeys.value.filter((item)=>item !== id);
}

/** 隐藏元素 */
function hideElement(id: string) {
  if(!hiddenKeys.value.includes(id)){
    hiddenKeys.value.push(id);
  }
}

/** 切换预览模式 */
function togglePreview() {
  isPreview.value = !isPreview.value;
  if (isPreview.value) {
    canvasStore.selectElement(null);
  }
}

/** 查看代码 */
function handleCode() {
  codeModalVisible.value = true;
}

/** 清空画布 */
function handleClear(){
  MeModal.confirm({
    title: '确认清空画布？',
    content: '将删除画布中除根元素外的所有元素，此操作可通过撤销恢复。',
    confirmText: '确认',
    cancelText: '取消',
    onConfirm() {
      canvasStore.clearAllElements();
    },
  });
}

provide(HIDDEN_KEYS, hiddenKeys);
provide(TOGGLE_SHOW_KEY, toggleShow);
provide(IS_PREVIEW_KEY, isPreview);

onMounted(() => {
  /** 加入协作房间 */
  collabStore.join(pageId, shareToken);
});

onUnmounted(() => {
  collabStore.leave();
});
</script>

<style scoped lang="less">
.editor-layout {
  height: 100%;
  width: 100%;
  background: var(--editor-bg);
}

.editor-left {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--editor-bg-canvas);
}

.editor-canvas {
  background: var(--editor-bg-canvas);
  transition: background 0.3s ease;
}
</style>