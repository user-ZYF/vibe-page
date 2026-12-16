<!-- ? 画布单选框元素 -->
<template>
    <!-- readonly 仅支持文本类 input，编辑态由 handleClick 拦截选中切换 -->
    <input ref="radioEl" :id="data.id" :data-canvas-id="data.id" :class="classes" type="radio" :name="data.name" :value="data.value" :checked="data.checked" :required="data.required" :disabled="data.disabled" @click.stop="handleClick" />
</template>

<script lang="ts" setup>
import { ref } from 'vue';
import type { CanvasRadioElement } from '@/types/canvas';
import { useElementClasses } from '@/hooks/useElementClasses';
import { useCanvasInteraction } from '@/hooks/useCanvasInteraction';
import { useDragConnector } from '@/hooks/useDragConnector';
import { useElementVisibility } from '@/hooks/useElementVisibility';

const data = defineModel<CanvasRadioElement>("data", {
    required: true
});

const { handleSelect, isPreview } = useCanvasInteraction(data.value.id);

/** 已启用的 class 名称列表 */
const classes = useElementClasses(data);

/** 单选框 DOM 引用 */
const radioEl = ref<HTMLElement>();

useElementVisibility(data.value.id);

useDragConnector(radioEl, data.value.id);

/** 点击处理：编辑模式下阻止默认行为（选中状态切换）并选中元素，预览模式下允许默认交互 */
function handleClick(e: MouseEvent) {
  if (!isPreview.value) {
    e.preventDefault();
    handleSelect();
  }
}
</script>
