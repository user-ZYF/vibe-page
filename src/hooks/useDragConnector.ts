import { onMounted, onBeforeUnmount, watch } from "vue";
import type { Ref } from "vue";
import { nodeRegistry } from "@/utils/canvas/node-registry";
import { useDragEngine } from "./useDragEngine";
import { useCanvasInteraction } from "./useCanvasInteraction";

/**
 * 拖拽连接器配置项
 */
export interface DragConnectorOptions {
  /** 是否为可接收子元素的容器（注册为拖拽落点目标） */
  isContainer?: boolean;
  /** 实际注册到 registry 的内层 DOM（缺省时注册 el；选中框/落点以其实际盒模型为准） */
  registerEl?: Ref<HTMLElement | undefined>;
}

/**
 * 每个画布元素组件在 onMounted 调用，onUnmounted 清理
 */
export function useDragConnector(
  el: Ref<HTMLElement | undefined>,
  id: string,
  options: DragConnectorOptions = {}
) {
  const { isPreview, guard } = useCanvasInteraction(id);
  const { connectDraggable } = useDragEngine();

  let unbindDrag: (() => void) | null = null;

  /** 绑定拖拽事件（已内置预览守卫） */
  const bindDrag = guard(() => {
    if (!el.value || unbindDrag) return;
    unbindDrag = connectDraggable(el.value, id);
  });

  /** 解绑拖拽事件 */
  function unbindDragFn() {
    unbindDrag?.();
    unbindDrag = null;
  }

  onMounted(() => {
    if (!el.value) return;

    /** 1. 注册 DOM 到 registry（registerEl 存在时注册内层元素，选中框/落点以其实际盒模型为准） */
    nodeRegistry.register(id, (options.registerEl?.value ?? el.value), options.isContainer ?? false);

    /** 2. 绑定可拖拽（预览模式下自动拦截） */
    bindDrag();
  });

  /** 动态标签元素（heading level、general tagName）切换 :is 时 DOM 节点被重建，需重新注册与绑定 */
  /** flush: 'post' 保证回调在渲染完成后执行，此时 registerEl 等关联模板 ref 已指向新节点 */
  watch(el, (newEl, oldEl) => {
    if (newEl === oldEl) return;
    unbindDragFn();
    nodeRegistry.unregister(id);
    if (newEl) {
      nodeRegistry.register(id, (options.registerEl?.value ?? newEl), options.isContainer ?? false);
      bindDrag();
    }
  }, { flush: 'post' });

  /** 预览模式切换时动态绑定/解绑 */
  watch(isPreview, (preview) => {
    if (preview) {
      unbindDragFn();
    } else {
      bindDrag();
    }
  });

  onBeforeUnmount(() => {
    unbindDragFn();
    nodeRegistry.unregister(id);
  });
}
