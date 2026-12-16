<!-- ? 新建画布卡片 -->
<template>
  <div class="pages-create-shell">
    <me-tooltip
      content="支持拖拽 HTML 文件到此处创建画布"
      placement="top"
      effect="light"
      popper-class="comp-create-card-tooltip">
      <div
        ref="createCardRef"
        class="pages-create"
        :class="{ 'is-drag-over': isOverDropZone, 'is-importing': importing }"
        @click="handleClick">
        <LoadingOutlined v-if="importing" class="pages-create-icon"></LoadingOutlined>
        <PlusOutlined v-else class="pages-create-icon"></PlusOutlined>
        <span class="pages-create-text">{{ importing ? '正在导入 HTML……' : '新建画布' }}</span>
      </div>
    </me-tooltip>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useDropZone } from '@vueuse/core';
import { LoadingOutlined, PlusOutlined } from '@ant-design/icons-vue';
import { MeTooltip } from '@zyf_dsb/me-ui';

defineOptions({ name: 'CanvasCreateCard' });

const props = defineProps({
  /** 是否正在导入 HTML 文件 */
  importing: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits<{
  (e: 'create'): void;
  (e: 'dropFiles', files: File[]): void;
}>();

/** 卡片根元素 */
const createCardRef = ref<HTMLElement | null>(null);

/** 是否有文件拖拽悬停在卡片上 */
const { isOverDropZone } = useDropZone(createCardRef, {
  onDrop(files) {
    if (props.importing) return;
    emit('dropFiles', files ?? []);
  },
});

/** 点击卡片打开新建弹窗，导入中禁止重复触发 */
function handleClick() {
  if (props.importing) return;
  emit('create');
}
</script>

<style lang="less" scoped>
.pages-create {
  &-shell {
    min-height: 228px;
    display: flex;

    :deep(.me-tooltip__trigger) {
      flex: 1;
      display: flex;
      align-items: stretch;
    }
  }

  box-sizing: border-box;
  flex: 1;
  min-height: 228px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 20px;
  border: 1.5px dashed #d4d4d8;
  border-radius: 10px;
  color: #a1a1aa;
  cursor: pointer;
  transition: border-color 0.15s ease, color 0.15s ease, background-color 0.15s ease;

  &:hover,
  &.is-drag-over {
    border-color: var(--app-color-primary);
    color: var(--app-color-primary);
    background: rgba(22, 119, 255, 0.06);
  }

  &.is-importing {
    cursor: default;
  }

  &-icon {
    font-size: 20px;
  }

  &-text {
    font-size: 13px;
  }
}
</style>

<style lang="less">
.comp-create-card-tooltip.me-tooltip--light {
  background-color: #fff;
  border-color: #e4e4e7;
  color: #52525b;

  .me-tooltip__arrow::before {
    background-color: #fff;
    border-color: #e4e4e7;
  }
}
</style>
