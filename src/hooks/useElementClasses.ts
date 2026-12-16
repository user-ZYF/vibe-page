import { computed, type Ref } from 'vue';
import type { CanvasElementBase } from '@/types/canvas';

/**
 * 计算画布元素已启用的 class 名称列表
 * @param data 元素数据的响应式引用
 * @returns 已启用的 class 名称列表
 */
export function useElementClasses<T extends CanvasElementBase>(data: Ref<T>) {
  /** 已启用的 class 名称列表 */
  const classes = computed(() => data.value.classes.filter((c) => c.enabled).map((c) => c.name));
  return classes;
}
