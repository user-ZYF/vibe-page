import { createPinia, setActivePinia } from 'pinia';
import { effectScope, nextTick, ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCanvasStore } from '@/store/modules/canvas';
import { canvasHistoryApi } from '@/hooks/useCanvasHistory';
import { useCanvasShortcuts } from '@/hooks/useCanvasShortcuts';

describe('useCanvasShortcuts', () => {
  const isPreview = ref(false);
  let scope: ReturnType<typeof effectScope>;

  beforeEach(async () => {
    setActivePinia(createPinia());
    isPreview.value = false;
    scope = effectScope();
    scope.run(() => useCanvasShortcuts(isPreview));
    await nextTick();
  });

  afterEach(() => {
    scope.stop();
    vi.restoreAllMocks();
  });

  it('仅编辑时删除选中元素，离开画布后停止监听', () => {
    const store = useCanvasStore();
    const remove = vi.spyOn(store, 'removeElement').mockImplementation(() => {});
    store.selectedElementId = 'selected';
    isPreview.value = true;
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete' }));
    expect(remove).not.toHaveBeenCalled();
    isPreview.value = false;
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete' }));
    expect(remove).toHaveBeenCalledWith('selected');
    scope.stop();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete' }));
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('保留 Shadow DOM 输入框的撤销操作，画布仍可撤销', () => {
    const undo = vi.spyOn(canvasHistoryApi, 'undo').mockImplementation(() => {});
    const host = document.body.appendChild(document.createElement('div'));
    try {
      const input = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('input'));
      const options = { key: 'z', ctrlKey: true, bubbles: true, composed: true, cancelable: true };
      expect(input.dispatchEvent(new KeyboardEvent('keydown', options))).toBe(true);
      expect(undo).not.toHaveBeenCalled();
      expect(document.dispatchEvent(new KeyboardEvent('keydown', options))).toBe(false);
      expect(undo).toHaveBeenCalledTimes(1);
    } finally {
      host.remove();
    }
  });
});
