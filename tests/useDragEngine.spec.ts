import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CanvasElementTypeEnum, DropPositionEnum } from '@/constants/canvas';
import { useCanvasStore } from '@/store/modules/canvas';
import { useDragStore } from '@/store/modules/drag';
import { useDragEngine } from '@/hooks/useDragEngine';

describe('useDragEngine', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('面板和画布共享落点，支持枚举值为 0 的新组件', () => {
    const canvas = useCanvasStore();
    const panel = document.createElement('div');
    const root = document.createElement('div');
    const unbindCreate = useDragEngine().connectCreate(panel, CanvasElementTypeEnum.DIV);
    const unbindDrop = useDragEngine().connectDroppable(root, canvas.root.id);
    vi.spyOn(canvas.positioner, 'compute').mockReturnValue({
      parentId: canvas.root.id,
      index: 0,
      where: DropPositionEnum.BEFORE,
      rect: { top: 0, left: 0, width: 100, height: 1 },
      error: '',
    });

    panel.dispatchEvent(new Event('dragstart'));
    root.dispatchEvent(new Event('dragover'));
    panel.dispatchEvent(new Event('dragend'));

    expect(canvas.root.children.map((item) => item.type)).toEqual([CanvasElementTypeEnum.DIV]);
    expect(useDragStore().isDragging).toBe(false);
    unbindCreate();
    unbindDrop();
  });

  it('已有元素落在目标之后时修正索引，解绑后不再触发拖拽', () => {
    const canvas = useCanvasStore();
    const move = vi.spyOn(canvas, 'moveElement').mockImplementation(() => {});
    const el = document.createElement('div');
    const unbind = useDragEngine().connectDraggable(el, 'item');
    el.dispatchEvent(new Event('dragstart'));
    useDragStore().setIndicator({
      parentId: canvas.root.id,
      index: 2,
      where: DropPositionEnum.AFTER,
      rect: { top: 0, left: 0, width: 100, height: 1 },
      error: '',
    });
    el.dispatchEvent(new Event('dragend'));
    expect(move).toHaveBeenCalledWith('item', canvas.root.id, 3);
    expect(useDragStore().indicator).toBeNull();

    unbind();
    el.dispatchEvent(new Event('dragstart'));
    expect(useDragStore().isDragging).toBe(false);
  });
});
