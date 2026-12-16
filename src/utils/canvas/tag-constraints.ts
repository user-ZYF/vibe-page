/**
 * 画布元素结构约束校验
 * 按 HTML 内容模型校验元素嵌套合法性（include/exclude 规则详见 TagConstraints）
 */

import { CanvasElementTypeEnum, ELEMENT_TYPE_TAG_MAP, HEADING_TAGS, TAG_CONSTRAINTS, TEXT_NODE_TAG } from '@/constants/canvas';
import { isVoidElement } from '@/utils/canvas/html-parser';
import type {
  CanvasElement,
  CanvasContainerElement,
  CanvasInnerElement,
  CanvasInnerElementTypeEnum,
  TagConstraints,
} from '@/types/canvas';

/** 判断元素是否允许包含子元素（根元素恒为容器） */
export function isParentElement(el: CanvasElement): el is CanvasContainerElement {
  /** 通用元素按标签判定：自闭合标签（br/hr 等）不可包含子元素 */
  if (el.type === CanvasElementTypeEnum.GENERAL) return !isVoidElement(el.tagName);
  return el.type === CanvasElementTypeEnum.ROOT || el.type === CanvasElementTypeEnum.DIV || el.type === CanvasElementTypeEnum.LINK || el.type === CanvasElementTypeEnum.FORM || el.type === CanvasElementTypeEnum.SPAN || el.type === CanvasElementTypeEnum.UNORDERED_LIST || el.type === CanvasElementTypeEnum.ORDERED_LIST || el.type === CanvasElementTypeEnum.LIST_ITEM || el.type === CanvasElementTypeEnum.TABLE || el.type === CanvasElementTypeEnum.TABLE_HEAD || el.type === CanvasElementTypeEnum.TABLE_BODY || el.type === CanvasElementTypeEnum.TABLE_FOOT || el.type === CanvasElementTypeEnum.TABLE_ROW || el.type === CanvasElementTypeEnum.TABLE_DATA || el.type === CanvasElementTypeEnum.TABLE_HEADER_CELL || el.type === CanvasElementTypeEnum.TABLE_CAPTION || el.type === CanvasElementTypeEnum.TABLE_COL_GROUP || el.type === CanvasElementTypeEnum.HEADER || el.type === CanvasElementTypeEnum.FOOTER || el.type === CanvasElementTypeEnum.ARTICLE || el.type === CanvasElementTypeEnum.SECTION || el.type === CanvasElementTypeEnum.ASIDE;
}

/**
 * 解析元素对应的有效 HTML 标签名
 * @param el 元素模型数据
 * @returns 有效标签名（纯文本为 '#text' 伪标签）
 */
export function resolveElementTag(el: CanvasElement): string {
  if (el.type === CanvasElementTypeEnum.TEXT) return TEXT_NODE_TAG;
  if (el.type === CanvasElementTypeEnum.GENERAL) return el.tagName;
  if (el.type === CanvasElementTypeEnum.HEADING) return `h${el.level}`;
  return ELEMENT_TYPE_TAG_MAP[el.type];
}

/** 按标签名 include/exclude 规则校验 */
function isTagAllowed(tag: string, include?: readonly string[], exclude?: readonly string[]): boolean {
  if (include !== undefined && !include.includes(tag)) return false;
  if (exclude !== undefined && exclude.includes(tag)) return false;
  return true;
}

/** 判断子元素是否满足父元素的子代和后代约束 */
function isChildTagAllowed(constraints: TagConstraints, tag: string): boolean {
  return isTagAllowed(tag, constraints.directIncludeTags, constraints.directExcludeTags)
    && isTagAllowed(tag, constraints.descendantIncludeTags, constraints.descendantExcludeTags);
}

/**
 * 判断子标签是否允许作为指定父标签的直接子元素
 */
function isChildPlacementAllowed(constraints: TagConstraints | undefined, childTag: string, parentTag: string): boolean {
  if (constraints && !isChildTagAllowed(constraints, childTag)) return false;
  const parentTags = TAG_CONSTRAINTS[childTag]?.directParentTags;
  return parentTags === undefined || parentTags.includes(parentTag);
}

/**
 * 判断元素类型是否允许作为指定父元素的直接子元素
 * @param parent 父元素模型数据
 * @param childType 待放入的子元素类型
 * @param ancestorConstraints 祖先链元素的约束
 */
export function isChildTypeAllowed(
  parent: CanvasElement,
  childType: CanvasInnerElementTypeEnum,
  ancestorConstraints: readonly TagConstraints[] = []
): boolean {
  const parentTag = resolveElementTag(parent);
  const constraints = TAG_CONSTRAINTS[parentTag];
  // 通用类型元素在输入标签名称时再校验
  if (childType === CanvasElementTypeEnum.GENERAL) return true;
  if (childType === CanvasElementTypeEnum.HEADING) {
    return HEADING_TAGS.some((tag) =>
      isChildPlacementAllowed(constraints, tag, parentTag)
      && ancestorConstraints.every((c) => isTagAllowed(tag, c.descendantIncludeTags, c.descendantExcludeTags))
    );
  }
  const tag = childType === CanvasElementTypeEnum.TEXT ? TEXT_NODE_TAG : ELEMENT_TYPE_TAG_MAP[childType];
  return isChildPlacementAllowed(constraints, tag, parentTag)
    && ancestorConstraints.every((c) => isTagAllowed(tag, c.descendantIncludeTags, c.descendantExcludeTags));
}

/**
 * 判断拖拽元素及其所有后代是否均允许作为指定父元素的子元素
 * @param parent 目标父元素模型数据
 * @param child 待放入的子元素（含其后代子树）
 * @param ancestorConstraints 祖先链元素的约束
 */
export function isSubtreeAllowed(
  parent: CanvasElement,
  child: CanvasInnerElement,
  ancestorConstraints: readonly TagConstraints[] = []
): boolean {
  const parentTag = resolveElementTag(parent);
  const constraints = TAG_CONSTRAINTS[parentTag];
  const childTag = resolveElementTag(child);
  if (!isChildPlacementAllowed(constraints, childTag, parentTag)) return false;
  if (constraints) {
    // 校验child子树中的后代元素
    const hasDescendantRules = constraints.descendantIncludeTags !== undefined || constraints.descendantExcludeTags !== undefined;
    if (hasDescendantRules && isParentElement(child)) {
      if (!child.children.every((descendant) => isDescendantTagAllowed(constraints, descendant))) return false;
    }
  }
  // 校验祖先级后代约束：被放入的子树整体都是祖先的后代节点
  if (ancestorConstraints.length && !ancestorConstraints.every((c) => isDescendantTagAllowed(c, child))) {
    return false;
  }
  return true;
}

/** 递归检查后代元素是否满足constraints约束 */
function isDescendantTagAllowed(constraints: TagConstraints, descendant: CanvasInnerElement): boolean {
  const tag = resolveElementTag(descendant);
  if (!isTagAllowed(tag, constraints.descendantIncludeTags, constraints.descendantExcludeTags)) return false;
  if (isParentElement(descendant)) {
    return descendant.children.every((child) => isDescendantTagAllowed(constraints, child));
  }
  return true;
}

/**
 * 按结构约束就地修剪子元素列表，返回过滤后的数组
 * 用于代码导入等入口保证画布树满足嵌套规范，每个子元素需同时满足：
 * 1. 直接父级的子代/后代约束（directInclude/directExclude/descendantInclude/descendantExclude）
 * 2. 自身的直接父级白名单（directParentTags）
 * 3. 所有祖先级的后代约束（descendantInclude/descendantExclude）
 * 修剪语义为整体丢弃非法子树，不做合法后代提升
 * @param children 待修剪的子元素列表
 * @param parentTag 直接父元素标签名
 * @param ancestorConstraints 祖先级后代约束链（递归内部传递）
 */
export function normalizeChildren(
  children: CanvasInnerElement[],
  parentTag: string,
  ancestorConstraints: readonly TagConstraints[] = []
): CanvasInnerElement[] {
  const constraints = TAG_CONSTRAINTS[parentTag];
  return children.filter((child) => {
    const tag = resolveElementTag(child);
    if (!isChildPlacementAllowed(constraints, tag, parentTag)) return false;
    /** 校验所有祖先级的后代约束 */
    if (ancestorConstraints.some((c) => !isTagAllowed(tag, c.descendantIncludeTags, c.descendantExcludeTags))) return false;
    if (isParentElement(child)) {
      const hasDescendantRules = constraints !== undefined
        && (constraints.descendantIncludeTags !== undefined || constraints.descendantExcludeTags !== undefined);
      const nextAncestors = hasDescendantRules ? [...ancestorConstraints, constraints] : ancestorConstraints;
      child.children = normalizeChildren(child.children, tag, nextAncestors);
    }
    return true;
  });
}
