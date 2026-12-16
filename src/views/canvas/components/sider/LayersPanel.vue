<!-- ? 组件层级面板 -->
<template>
  <div class="comp-layers-panel">
    <div class="comp-layers-panel-body">
      <me-tree
        :data="treeData"
        node-key="id"
        :field-map="treeFieldMap"
        :indent="16"
        draggable
        :allow-drag="allowDrag"
        :allow-drop="allowDrop"
        v-model:expanded-keys="expandedKeys"
        v-model:current-node-key="currentNodeKey"
        @node-drop="handleNodeDrop"
      >
        <template #default="{ data }">
          <span
            class="comp-layer-node"
            :class="{ 'is-hidden': isHidden(data.id) }"
          >
            <span
              class="comp-layer-node-visibility"
              @click.stop="toggleShow(data.id)"
            >
              <EyeOutlined v-if="!isHidden(data.id)" />
              <EyeInvisibleOutlined v-else />
            </span>
            <span class="comp-layer-node-label">{{ getNodeLabel(data) }}</span>
            <DeleteOutlined
              v-if="data.id !== rootId"
              class="comp-layer-node-delete"
              @click.stop="deleteElement(data.id)"
            />
          </span>
        </template>
      </me-tree>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, inject, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useCanvasStore } from '@/store/modules/canvas';
import { CanvasElementTypeEnum, getElementDisplayName } from '@/constants/canvas';
import { isParentElement, isSubtreeAllowed } from '@/utils/canvas/tag-constraints';
import { findElementInTree, getAncestorConstraints } from '@/utils/canvas/tree-traversal';
import type { CanvasElement, CanvasInnerElement, CanvasParentElement, CanvasRootElement } from '@/types/canvas';
import { HIDDEN_KEYS, TOGGLE_SHOW_KEY } from '@/constants/canvas-context';
import { scrollElementToCanvasTop } from '@/hooks/useCanvasScroll';
import { DeleteOutlined, EyeOutlined, EyeInvisibleOutlined } from '@ant-design/icons-vue';
import { MeTree } from '@zyf_dsb/me-ui';
import type { AllowDragFunction, AllowDropFunction, AllowDropType, NodeDropType, TreeNodeData, TreeNodeModel } from '@zyf_dsb/me-ui/tree';

defineOptions({
  name: 'LayersPanel',
});

const canvasStore = useCanvasStore();
const { root, selectedElementId } = storeToRefs(canvasStore);

/** 根元素id（代码编辑可能改写根元素 id，使用 computed 保持同步） */
const rootId = computed(() => root.value.id);

/** 隐藏元素id列表 */
const hiddenKeys = inject(HIDDEN_KEYS)!;
/** 切换元素显示/隐藏 */
const toggleShow = inject(TOGGLE_SHOW_KEY)!;

/**
 * 树数据
 */
const treeData = computed<CanvasElement[]>(() => [root.value]);

/** 树节点显示名称（标题元素按级别显示 h1~h6，通用元素显示原始标签名） */
function getNodeLabel(data: TreeNodeData): string {
  return getElementDisplayName(data as CanvasElement);
}

/** 树字段映射配置 */
const treeFieldMap = {
  children: 'children',
  label: getNodeLabel,
};

/** 展开元素id列表（默认展开根元素） */
const expandedKeys = ref<string[]>([rootId.value]);

/** 画布中选中元素时，自动展开其所有祖先节点，保证选中节点在树中可见 */
watch(selectedElementId, (id) => {
  if (!id) return;
  /** 收集选中元素的全部祖先 id */
  const ancestors: string[] = [];
  let parentId = canvasStore.getParentElementId(id);
  while (parentId) {
    ancestors.push(parentId);
    parentId = canvasStore.getParentElementId(parentId);
  }
  expandedKeys.value = [...new Set([...expandedKeys.value, ...ancestors])];
});

/** 当前选中节点 key（双向绑定 canvasStore.selectedElementId） */
const currentNodeKey = computed<string | undefined>({
  get: () => selectedElementId.value ?? undefined,
  set: (val) => {
    canvasStore.selectElement(val ?? null);
    /** 点击面板元素时将对应画布元素滚动到可视区域顶部 */
    if (val) scrollElementToCanvasTop(val, rootId.value);
  },
});

/** 判断元素是否隐藏 */
function isHidden(id: string): boolean {
  return hiddenKeys.value.includes(id);
}

/** 删除元素 */
function deleteElement(id: string) {
  canvasStore.removeElement(id);
}

/** 允许拖拽判断（根元素不可拖拽） */
const allowDrag: AllowDragFunction = (node: TreeNodeModel) => {
  return node.data?.id !== rootId.value;
};

/** 允许放置判断（基于元素嵌套规则 isSubtreeAllowed） */
const allowDrop: AllowDropFunction = (
  draggingNode: TreeNodeModel,
  dropNode: TreeNodeModel,
  type: AllowDropType,
) => {
  const draggedId = draggingNode.data?.id as string | undefined;
  const dropId = dropNode.data?.id as string | undefined;
  if (!draggedId || !dropId) return false;
  const draggedEl = findElementInTree(root.value, draggedId);
  if (!draggedEl || draggedEl.type === CanvasElementTypeEnum.ROOT) return false;
  const dragElement = draggedEl as CanvasInnerElement;

  /** 禁止放置到根节点同级位置（before/after 根节点） */
  if (dropId === rootId.value && type !== 'inner') return false;

  if (type === 'inner') {
    /** 放入容器内部：检查目标容器是否允许接收该子树（含祖先链后代约束） */
    const dropEl = findElementInTree(root.value, dropId);
    if (!dropEl) return false;
    if (!isParentElement(dropEl)) return false;
    return isSubtreeAllowed(dropEl, dragElement, getAncestorConstraints(root.value, dropId));
  }

  /** before / after：检查目标元素的父容器是否允许接收该子树（含祖先链后代约束） */
  const parentId = canvasStore.getParentElementId(dropId);
  if (!parentId) return false;
  const parentEl = findElementInTree(root.value, parentId);
  if (!parentEl) return false;
  return isSubtreeAllowed(parentEl, dragElement, getAncestorConstraints(root.value, parentId));
};

/** 获取元素在父容器 children 中的索引 */
function getElementIndex(id: string, parent: CanvasRootElement | CanvasParentElement): number {
  return parent.children.findIndex((c) => c.id === id);
}

/** 拖拽放置成功，同步移动到 canvasStore */
function handleNodeDrop(
  draggingNode: TreeNodeModel,
  dropNode: TreeNodeModel,
  dropType: Exclude<NodeDropType, 'none'>,
) {
  const id = draggingNode.data?.id as string | undefined;
  if (!id) return;
  let targetParentId: string;
  let index: number;

  if (dropType === 'inner') {
    /** 放入容器内部：追加到末尾 */
    const innerDropId = dropNode.data?.id as string | undefined;
    if (!innerDropId) return;
    targetParentId = innerDropId;
    const target = findElementInTree(root.value, targetParentId);
    if (!target) return;
    if (!isParentElement(target)) return;
    index = target.children.length;
  } else {
    /** before / after：插入到目标元素前/后 */
    const dropId = dropNode.data?.id as string | undefined;
    if (!dropId) return;
    /** 根节点无父级，before/after 落在根节点上视为与根同级，拒绝处理 */
    if (dropId === rootId.value) return;
    targetParentId = canvasStore.getParentElementId(dropId) || rootId.value;
    const parent = findElementInTree(root.value, targetParentId);
    if (!parent) return;
    const dropIndex = getElementIndex(dropId, parent as CanvasRootElement | CanvasParentElement);
    if (dropIndex < 0) return;
    index = dropType === 'after' ? dropIndex + 1 : dropIndex;
  }

  canvasStore.moveElement(id, targetParentId, index);
  /** 拖入容器内部时自动展开目标节点，让用户看到落点反馈 */
  if (dropType === 'inner' && !expandedKeys.value.includes(targetParentId)) {
    expandedKeys.value.push(targetParentId);
  }
}
</script>

<style scoped lang="less">
.comp-layers-panel {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.comp-layers-panel-body {
  flex: 1;
  overflow-y: auto;
  padding: 4px 0;
}

.comp-layer-node {
  display: flex;
  align-items: center;
  flex: 1;
  align-self: stretch;
  padding: 6px 8px 6px 0;

  &.is-hidden {
    opacity: 0.5;
  }

  &-visibility {
    display: flex;
    align-items: center;
    margin-right: 4px;
    color: var(--editor-text-tertiary);
    cursor: pointer;

    &:hover {
      color: var(--editor-text-secondary);
    }
  }

  &-label {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &-delete {
    margin-left: 4px;
    color: var(--editor-text-tertiary);
    cursor: pointer;

    &:hover {
      color: var(--editor-text-secondary);
    }
  }
}
</style>
