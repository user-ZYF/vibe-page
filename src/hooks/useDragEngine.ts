import { nodeRegistry } from "@/utils/canvas/node-registry";
import { useDragStore } from "@/store/modules/drag";
import { useCanvasStore } from "@/store/modules/canvas";
import type { CanvasInnerElementTypeEnum, CanvasInnerElement } from "@/types/canvas";
import { CanvasElementTypeEnum, DropPositionEnum } from "@/constants/canvas";
import { findElementInTree } from "@/utils/canvas/tree-traversal";

/**
 * DragEngine 事件协调中心
 * 管理所有拖拽事件的注册与清理
 * 画布和组件面板通过 Pinia 共享拖拽状态，各自管理 DOM 绑定。
 */
export function useDragEngine() {
  const dragStore = useDragStore();
  const canvasStore = useCanvasStore();

  /** 绑定「可拖拽」事件，返回解绑函数 */
  function connectDraggable(el: HTMLElement, id: string) {
    return bindSource(el, id);
  }

  /** 绑定「组件面板」新组件的拖出事件，返回解绑函数 */
  function connectCreate(el: HTMLElement, type: CanvasInnerElementTypeEnum) {
    return bindSource(el, type);
  }

  /** 元素 ID 为字符串，面板组件类型为数字枚举（包含 0）。 */
  function bindSource(el: HTMLElement, source: string | CanvasInnerElementTypeEnum) {
    // 设置允许拖拽
    el.setAttribute("draggable", "true");

    /** 拖拽开始 */
    function handleDragStart(e: DragEvent) {
      e.stopPropagation();
      if (typeof source === "string") {
        if (e.dataTransfer) e.dataTransfer.effectAllowed = "move";
        dragStore.startDrag(source);
      } else {
        if (e.dataTransfer) e.dataTransfer.effectAllowed = "copy";
        dragStore.startNewDrag(source);
      }
    }

    /** 拖拽结束 */
    function handleDragEnd(e: DragEvent) {
      e.stopPropagation();
      const { indicator, draggingId, dragNewType } = dragStore;
      try {
        if (!indicator || indicator.error) return;
        const index = indicator.index + (indicator.where === DropPositionEnum.AFTER ? 1 : 0);
        if (draggingId) {
          /** 执行已有元素落点逻辑 */
          canvasStore.moveElement(draggingId, indicator.parentId, index);
        } else if (dragNewType !== null) {
          /** 执行新组件落点逻辑 */
          canvasStore.addElementToContainerAt(dragNewType, indicator.parentId, index);
        }
      } finally {
        /** 清理拖拽状态 */
        dragStore.endDrag();
      }
    }

    el.addEventListener("dragstart", handleDragStart);
    el.addEventListener("dragend", handleDragEnd);

    return () => {
      el.removeAttribute("draggable");
      el.removeEventListener("dragstart", handleDragStart);
      el.removeEventListener("dragend", handleDragEnd);
    };
  }

  /** 绑定「可接收」事件，返回解绑函数 */
  function connectDroppable(el: HTMLElement, id: string) {
    /** 拖拽悬停 */
    function handleDragOver(e: DragEvent) {
      e.preventDefault();

      if (!dragStore.isDragging) {
        if (e.dataTransfer) e.dataTransfer.dropEffect = "none";
        return;
      }

      // 当前拖拽元素的类型
      let dragType: CanvasInnerElementTypeEnum | null = null;
      let dragElement: CanvasInnerElement | null = null;
      if (dragStore.draggingId) {
        const draggedEl = findElementInTree(canvasStore.root, dragStore.draggingId);
        // 根元素不能拖拽
        if (draggedEl && draggedEl.type !== CanvasElementTypeEnum.ROOT) {
          dragType = draggedEl.type;
          dragElement = draggedEl;
        }
      } else if (dragStore.dragNewType !== null) {
        dragType = dragStore.dragNewType;
      }

      // e.target可能并不是画布元素，而是画布元素的一部分
      const targetReg = nodeRegistry.getNodeFromElement(e.target as HTMLElement);
      const dropTargetId = targetReg ? targetReg.id : id;

      /** 落点位置计算器 */
      const indicator = canvasStore.positioner.compute(
        dropTargetId,
        e.clientX,
        e.clientY,
        canvasStore.root,
        nodeRegistry,
        dragStore.draggingId,
        dragType,
        dragElement
      );

      // 非法落点显示 not-allowed 光标
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = indicator && !indicator.error
          ? (dragStore.dragNewType !== null ? "copy" : "move")
          : "none";
      }

      dragStore.setIndicator(indicator);
    }

    /** 拖拽离开画布区域 */
    function handleDragLeave(e: DragEvent) {
      e.stopPropagation();
      if (!dragStore.isDragging) return;

      const relatedTarget = e.relatedTarget as HTMLElement | null;
      if (relatedTarget && el.contains(relatedTarget)) return;

      dragStore.setIndicator(null);
    }

    /**
     * 边界瞬间的 not-allowed 闪烁修复：
     * 浏览器判定「可放置」要求 dragenter 也被 preventDefault，
     * 跨元素边界时 dragenter 先于 dragover 到达，未取消会闪一帧禁止光标
     */
    function handleDragEnter(e: DragEvent) {
      e.preventDefault();
    }

    el.addEventListener("dragenter", handleDragEnter);
    el.addEventListener("dragover", handleDragOver);
    el.addEventListener("dragleave", handleDragLeave);

    return () => {
      el.removeEventListener("dragenter", handleDragEnter);
      el.removeEventListener("dragover", handleDragOver);
      el.removeEventListener("dragleave", handleDragLeave);
    };
  }

  return { connectDraggable, connectDroppable, connectCreate };
}
