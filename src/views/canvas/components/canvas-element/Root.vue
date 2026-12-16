<!-- ? 根组件 -->
<template>
  <div ref="rootEl" class="canvas-root" :class="[classes, { 'is-preview': isPreview }]" :id="data.id" :data-canvas-id="data.id" @click.stop="handleSelect">
    <component :is="CanvasElementComponentMap[child.type]" v-for="(child, index) in data.children" :key="child.id" v-model:data="data.children[index]"/>
  </div>
</template> 

<script lang="ts" setup>
import { ref, onMounted, onBeforeUnmount, watch } from 'vue';
import type { CanvasRootElement } from '@/types/canvas';
import { useElementClasses } from '@/hooks/useElementClasses';
import { CanvasElementComponentMap } from './index';
import { useDragEngine } from '@/hooks/useDragEngine';
import { nodeRegistry } from '@/utils/canvas/node-registry';
import { useElementVisibility } from '@/hooks/useElementVisibility';
import { useCanvasInteraction } from '@/hooks/useCanvasInteraction';
import { bindCanvasScroll } from '@/hooks/useCanvasScroll';

const data = defineModel<CanvasRootElement>("data", {
  required: true
});

/** 根 DOM 引用 */
const rootEl = ref<HTMLElement>();

/** 绑定画布滚动容器到共享滚动状态（供历史记录读取/恢复滚动位置） */
const unbindCanvasScroll = bindCanvasScroll(rootEl);

useElementVisibility(data.value.id);

/** 已启用的 class 名称列表 */
const classes = useElementClasses(data);

const { handleSelect, guard, isPreview } = useCanvasInteraction(data.value.id);
const { connectDroppable } = useDragEngine();

/** 解绑函数 */
let unbindDrop: (()=>void) | null = null;

/** 绑定可放置事件（已内置预览守卫） */
const bindDrop = guard(() => {
  if (!rootEl.value || unbindDrop) return;
  unbindDrop = connectDroppable(rootEl.value, data.value.id);
});

/** 解绑可放置事件 */
function unbindDropFn() {
  unbindDrop?.();
  unbindDrop = null;
}

onMounted(() => {
  /** 注册根画布到注册表 */
  nodeRegistry.register(data.value.id, rootEl.value!, true);
  /** 绑定可放置事件（预览模式下自动拦截） */
  bindDrop();
});

/** 预览模式切换时动态绑定/解绑 */
watch(isPreview, (preview) => {
  if (preview) {
    unbindDropFn();
  } else {
    bindDrop();
  }
});

onBeforeUnmount(() => {
  unbindDropFn();
  unbindCanvasScroll();
});
</script>
