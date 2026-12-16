import { useEventListener } from '@vueuse/core';
import type { Ref } from 'vue';
import { useCanvasStore } from '@/store/modules/canvas';
import { canvasHistoryApi } from './useCanvasHistory';

/** 判断事件目标是否在可编辑元素内 */
function isEditingText(event: KeyboardEvent) {
  /** 获取事件的真实目标元素（穿透 Shadow DOM 的事件重定向） */
  const target = event.composedPath().find((node) => node instanceof HTMLElement) ?? event.target;
  return target instanceof HTMLElement &&
    (target.matches('input, textarea, select') || target.isContentEditable);
}

/** 仅在画布编辑模式下响应删除、撤销和重做。 */
export function useCanvasShortcuts(isPreview: Readonly<Ref<boolean>>) {
  const canvasStore = useCanvasStore();
  /** 键盘快捷键处理 */
  useEventListener(document, 'keydown', (event) => {
    /** 预览模式下禁用一切画布操作 */
    /** 在可编辑元素中不处理画布快捷键 */
    if (isPreview.value || isEditingText(event)) return;
    if (event.key === 'Delete' && canvasStore.selectedElementId) {
      // delete: 删除
      canvasStore.removeElement(canvasStore.selectedElementId);
      return;
    }
    if (!event.ctrlKey && !event.metaKey) return;
    if (event.key === 'z') {
      // ctrl + z: 撤销
      event.preventDefault();
      canvasHistoryApi.undo();
    } else if (event.key === 'y') {
      // ctrl + y: 重做
      event.preventDefault();
      canvasHistoryApi.redo();
    }
  });
}
