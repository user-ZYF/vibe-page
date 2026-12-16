<!-- ? 画布纯文本元素 -->
<template>
  <span
    ref="textEl"
    class="canvas-text"
    :id="data.id"
    :data-canvas-id="data.id"
    v-editable="{ id: data.id, isPreview, getText: () => data.text, onSave: (v: string) => data.text = v, onEmpty: () => canvasStore.removeElement(data.id) }"
    @click.stop="handleSelect"
  >{{ data.text }}</span>
</template>

<script lang="ts" setup>
import { ref } from 'vue';
import type { CanvasTextElement } from '@/types/canvas';
import { useCanvasStore } from '@/store/modules/canvas';
import { useCanvasInteraction } from '@/hooks/useCanvasInteraction';
import { useDragConnector } from '@/hooks/useDragConnector';
import { useElementVisibility } from '@/hooks/useElementVisibility';

const canvasStore = useCanvasStore();

const data = defineModel<CanvasTextElement>("data", {
  required: true
});

/** 纯文本 DOM 引用 */
const textEl = ref<HTMLElement>();

const { handleSelect, isPreview } = useCanvasInteraction(data.value.id);

useDragConnector(textEl, data.value.id);

useElementVisibility(data.value.id);
</script>
