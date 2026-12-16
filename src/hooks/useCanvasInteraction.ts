import { inject, ref } from 'vue';
import { useCanvasStore } from '@/store/modules/canvas';
import { IS_PREVIEW_KEY } from '@/constants/canvas-context';

/** 画布元素交互 composable */
export function useCanvasInteraction(
  id: string,
) {
  const canvasStore = useCanvasStore();
  const isPreview = inject(IS_PREVIEW_KEY, ref(false));

  /** 画布操作守卫（预览模式下自动拦截） */
  function guard<T extends (...args: any[]) => any>(fn: T): (...args: Parameters<T>) => ReturnType<T> | undefined {
    return (...args: Parameters<T>) => {
      if (isPreview.value) return;
      return fn(...args);
    };
  }

  /** 点击选中元素（已内置预览守卫） */
  const handleSelect = guard(() => canvasStore.selectElement(id));

  return { guard, handleSelect, isPreview };
}
