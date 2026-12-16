<!-- ? 表头单元格元素 -->
<template>
  <th ref="thEl" :class="classes" :id="data.id" :data-canvas-id="data.id" :colspan="data.colspan !== undefined && data.colspan > 1 ? data.colspan : undefined" :rowspan="data.rowspan !== undefined && data.rowspan > 1 ? data.rowspan : undefined" :scope="scopeAttr || undefined" @click.stop="handleSelect">
    <component :is="CanvasElementComponentMap[child.type]" v-for="(child, index) in data.children" :key="child.id" v-model:data="data.children[index]"/>
  </th>
</template>

<script lang="ts" setup>
import { ref } from 'vue';
import type { CanvasTableHeaderCellElement } from '@/types/canvas';
import { useElementClasses } from '@/hooks/useElementClasses';
import { CanvasElementComponentMap } from './index';
import { useCanvasInteraction } from '@/hooks/useCanvasInteraction';
import { useDragConnector } from '@/hooks/useDragConnector';
import { useElementVisibility } from '@/hooks/useElementVisibility';
import { TABLE_SCOPE_ATTR_MAP } from '@/constants/canvas';
import { computed } from 'vue';

const data = defineModel<CanvasTableHeaderCellElement>("data", {
  required: true
});

/** 已启用的 class 名称列表 */
const classes = useElementClasses(data);

/** 表头单元格 DOM 引用 */
const thEl = ref<HTMLElement>();

useElementVisibility(data.value.id);

/** scope 属性值 */
const scopeAttr = computed(() => data.value.scope ? TABLE_SCOPE_ATTR_MAP[data.value.scope] : '');

const { handleSelect } = useCanvasInteraction(data.value.id);
useDragConnector(thEl, data.value.id, { isContainer: true });
</script>
