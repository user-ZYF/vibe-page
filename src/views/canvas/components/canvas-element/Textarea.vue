<!-- ? 画布多行文本框元素 -->
<template>
    <textarea ref="textareaEl" :id="data.id" :value="data.value" :data-canvas-id="data.id" :class="classes" :placeholder="data.placeholder" :rows="data.rows" :required="data.required" :readonly="!isPreview" :disabled="data.disabled" @click.stop="handleSelect"></textarea>
</template>

<script lang="ts" setup>
import { ref } from 'vue';
import type { CanvasTextareaElement } from '@/types/canvas';
import { useElementClasses } from '@/hooks/useElementClasses';
import { useCanvasInteraction } from '@/hooks/useCanvasInteraction';
import { useDragConnector } from '@/hooks/useDragConnector';
import { useElementVisibility } from '@/hooks/useElementVisibility';

const data = defineModel<CanvasTextareaElement>("data", {
    required: true
});

const { handleSelect, isPreview } = useCanvasInteraction(data.value.id);

/** 已启用的 class 名称列表 */
const classes = useElementClasses(data);

/** 多行文本框 DOM 引用 */
const textareaEl = ref<HTMLElement>();

useElementVisibility(data.value.id);

useDragConnector(textareaEl, data.value.id);
</script>
