import type { CanvasElement, CanvasInnerElement, CanvasRootElement, TagConstraints } from '@/views/Canvas/types';
import { isParentElement, resolveElementTag } from '@/views/Canvas/tag-constraints';
import { TAG_CONSTRAINTS } from '@/constants/home';

/**
 * 在元素列表（含子孙）中查找指定 id 的元素
 * @param list 元素列表
 * @param id 目标元素 id
 */
export function findElementInList(list: CanvasInnerElement[], id: string): CanvasInnerElement | null {
  for (const el of list) {
    if (el.id === id) return el;
    if (isParentElement(el)) {
      const found = findElementInList(el.children, id);
      if (found) return found;
    }
  }
  return null;
}

/**
 * 在元素树中查找指定 id 的元素（根元素也参与匹配）
 * @param root 根元素
 * @param id 目标元素 id
 */
export function findElementInTree(root: CanvasRootElement, id: string): CanvasElement | null {
  if (id === root.id) return root;
  return findElementInList(root.children, id);
}

/**
 * 在元素列表（含子孙）中查找指定 id 元素的父元素 id（未找到返回 ''）
 * @param list 元素列表
 * @param id 目标元素 id
 * @param parentId 当前列表所属的父元素 id
 */
export function findParentIdInList(list: CanvasInnerElement[], id: string, parentId: string): string {
  for (const el of list) {
    if (el.id === id) return parentId;
    if (isParentElement(el)) {
      const found = findParentIdInList(el.children, id, el.id);
      if (found) return found;
    }
  }
  return '';
}

/**
 * 在元素树中查找指定 id 元素的父元素 id（根元素的直接子元素返回根元素 id，根元素自身或未找到返回 ''）
 * @param root 根元素
 * @param id 目标元素 id
 */
export function findParentIdInTree(root: CanvasRootElement, id: string): string {
  if (id === root.id) return '';
  return findParentIdInList(root.children, id, root.id);
}

/**
 * 收集指定元素祖先链上的后代约束
 * @param root 根元素
 * @param id 目标元素 id
 * @returns 存在后代约束的祖先约束列表
 */
export function getAncestorConstraints(root: CanvasRootElement, id: string): TagConstraints[] {
  const constraints: TagConstraints[] = [];
  let currentId = findParentIdInTree(root, id);
  while (currentId) {
    const el = findElementInTree(root, currentId);
    if (el) {
      const c = TAG_CONSTRAINTS[resolveElementTag(el)];
      if (c && (c.descendantIncludeTags !== undefined || c.descendantExcludeTags !== undefined)) {
        constraints.push(c);
      }
    }
    currentId = findParentIdInTree(root, currentId);
  }
  return constraints;
}

/**
 * 遍历元素列表中的所有元素（含子孙）
 * @param list 元素列表
 * @param callback 对每个元素执行的回调
 */
export function forEachElementInList(list: CanvasInnerElement[], callback: (el: CanvasInnerElement) => void): void {
  for (const el of list) {
    callback(el);
    if (isParentElement(el)) {
      forEachElementInList(el.children, callback);
    }
  }
}

/**
 * 遍历元素树中所有元素（含根元素自身）
 * @param root 根元素
 * @param callback 对每个元素执行的回调
 */
export function forEachElementInTree(root: CanvasRootElement, callback: (el: CanvasElement) => void): void {
  callback(root);
  forEachElementInList(root.children, callback);
}
