<!-- ? 表体元素 -->
<template>
  <tbody ref="tbodyEl" :class="classes" :id="data.id" :data-canvas-id="data.id" @click.stop="handleSelect">
    <component :is="CanvasElementComponentMap[child.type]" v-for="(child, index) in data.children" :key="child.id" v-model:data="data.children[index]"/>
  </tbody>
</template>

<script lang="ts" setup>
import { ref } from 'vue';
import type { CanvasTableBodyElement } from '@/types/canvas';
import { useElementClasses } from '@/hooks/useElementClasses';
import { CanvasElementComponentMap } from './index';
import { useCanvasInteraction } from '@/hooks/useCanvasInteraction';
import { useDragConnector } from '@/hooks/useDragConnector';
import { useElementVisibility } from '@/hooks/useElementVisibility';

const data = defineModel<CanvasTableBodyElement>("data", {
  required: true
});

/** 已启用的 class 名称列表 */
const classes = useElementClasses(data);

/** 表体 DOM 引用 */
const tbodyEl = ref<HTMLElement>();

useElementVisibility(data.value.id);

const { handleSelect } = useCanvasInteraction(data.value.id);
useDragConnector(tbodyEl, data.value.id, { isContainer: true });
</script>
