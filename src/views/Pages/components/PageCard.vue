<!-- 画布卡片 -->
<template>
  <div class="page-card" @click="emit('open', page.id)">
    <div class="page-card-window">
      <div class="page-card-window-bar">
        <span class="page-card-window-dot page-card-window-dot--red"></span>
        <span class="page-card-window-dot page-card-window-dot--yellow"></span>
        <span class="page-card-window-dot page-card-window-dot--green"></span>
      </div>
      <div class="page-card-window-body">
        <div class="page-card-wireframe">
          <div class="page-card-wireframe-nav">
            <span class="page-card-wireframe-dot"></span>
            <span class="page-card-wireframe-pill"></span>
          </div>
          <div class="page-card-wireframe-hero"></div>
          <div class="page-card-wireframe-row">
            <span class="page-card-wireframe-block"></span>
            <span class="page-card-wireframe-block"></span>
            <span class="page-card-wireframe-block"></span>
          </div>
        </div>
      </div>
    </div>
    <div class="page-card-footer">
      <div class="page-card-info">
        <div class="page-card-title">{{ page.title }}</div>
        <div class="page-card-time">更新于 {{ formatTime(page.updatedAt) }}</div>
      </div>
      <div class="page-card-actions" @click.stop>
        <me-tooltip content="重命名" effect="light">
          <span class="page-card-action" @click="emit('rename', page)">
            <EditOutlined />
          </span>
        </me-tooltip>
        <me-tooltip content="删除" effect="light">
          <span class="page-card-action page-card-action--danger" @click="emit('delete', page)">
            <DeleteOutlined />
          </span>
        </me-tooltip>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { DeleteOutlined, EditOutlined } from '@ant-design/icons-vue';
import { MeTooltip } from '@zyf_dsb/me-ui';
import type { PageListItem } from '@/api/model/page';

defineOptions({ name: 'PageCard' });

defineProps({
  /** 画布信息 */
  page: {
    type: Object as () => PageListItem,
    required: true,
  },
});

const emit = defineEmits<{
  (e: 'open', id: number): void;
  (e: 'rename', page: PageListItem): void;
  (e: 'delete', page: PageListItem): void;
}>();

/** 格式化时间 */
function formatTime(value: number) {
  const date = new Date(value);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
</script>

<style lang="less" scoped>
.page-card {
  border-radius: 10px;
  background: #fff;
  border: 1px solid #e4e4e7;
  overflow: hidden;
  cursor: pointer;
  transition: box-shadow 0.2s ease, border-color 0.2s ease;

  &:hover {
    border-color: #d4d4d8;
    box-shadow:
      0 1px 2px rgba(0, 0, 0, 0.04),
      0 8px 16px -8px rgba(0, 0, 0, 0.08);

    .page-card-actions {
      opacity: 1;
    }
  }

  /* mac 风格窗口 */
  &-window {
    border-bottom: 1px solid #f0f1f3;
  }

  &-window-bar {
    height: 30px;
    padding: 0 12px;
    display: flex;
    align-items: center;
    gap: 6px;
    background: #fafafa;
    border-bottom: 1px solid #f0f1f3;
  }

  &-window-dot {
    width: 9px;
    height: 9px;
    border-radius: 50%;

    &--red { background: #ff5f57; }
    &--yellow { background: #febc2e; }
    &--green { background: #28c840; }
  }

  &-window-body {
    height: 140px;
    padding: 14px;
    background: #fafafa;
  }

  /* 微型线框图：模拟真实页面缩略 */
  &-wireframe {
    height: 100%;
    padding: 8px;
    display: flex;
    flex-direction: column;
    gap: 6px;
    background: #fff;
    border: 1px solid #eceef0;
    border-radius: 6px;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03);
  }

  &-wireframe-nav {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  &-wireframe-dot {
    width: 14px;
    height: 5px;
    border-radius: 2px;
    background: #d4d4d8;
  }

  &-wireframe-pill {
    width: 22px;
    height: 5px;
    border-radius: 2px;
    background: #e4e4e7;
  }

  &-wireframe-hero {
    height: 34px;
    border-radius: 3px;
    background: #f0f0f1;
  }

  &-wireframe-row {
    flex: 1;
    display: flex;
    gap: 5px;
    min-height: 0;
  }

  &-wireframe-block {
    flex: 1;
    border-radius: 3px;
    background: #f4f4f5;
    border: 1px solid #f0f0f1;
  }

  &-footer {
    position: relative;
    padding: 12px 14px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  &-info {
    min-width: 0;
  }

  &-title {
    font-size: 14px;
    font-weight: 500;
    color: #18181b;
    letter-spacing: -0.01em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &-time {
    margin-top: 2px;
    font-size: 12px;
    color: #a1a1aa;
  }

  &-actions {
    flex-shrink: 0;
    display: flex;
    gap: 2px;
    opacity: 0;
    transition: opacity 0.15s ease;
  }

  &-action {
    width: 26px;
    height: 26px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 6px;
    color: #71717a;
    font-size: 14px;
    cursor: pointer;
    transition: background-color 0.15s ease, color 0.15s ease;

    &:hover {
      background: #f4f4f5;
      color: #18181b;
    }
  }

  &-action--danger:hover {
    color: #dc2626;
  }
}
</style>
