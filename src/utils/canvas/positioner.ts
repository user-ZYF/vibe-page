import type { CanvasInnerElement, CanvasRootElement, CanvasInnerElementTypeEnum } from "@/types/canvas";
import { DropPositionEnum } from "@/constants/canvas";
import { isParentElement, isChildTypeAllowed, isSubtreeAllowed } from "@/utils/canvas/tag-constraints";
import { findElementInTree, findParentIdInTree, getAncestorConstraints } from "@/utils/canvas/tree-traversal";
import type { NodeInfo, DropIndicator, PlaceholderLine, DropPositionResult, LayoutClassification } from "@/types/canvas/drag";
import type { NodeRegistry } from "./node-registry";
import { DisplayStyleEnum, FlexDirectionEnum, FloatStyleEnum, LayoutModeEnum, PositionStyleEnum } from "@/constants/style";

/**
 * 根据子元素维度数组和鼠标坐标计算插入位置
 */
export function findDropPosition(
  /** 子元素维度数组 */
  dims: NodeInfo[],
  /** 鼠标 X 坐标（视口坐标） */
  posX: number,
  /** 鼠标 Y 坐标（视口坐标） */
  posY: number
): DropPositionResult {
  // 定位元素不能作为锚点
  const anchors = dims.filter((d) => d.mode !== LayoutModeEnum.FREE);

  // 无参考锚点，直接作为插入到开头
  if (anchors.length === 0) {
    return { anchor: null, where: DropPositionEnum.BEFORE };
  }

  const anchor = nearestAnchor(anchors, posX, posY);
  const where = isBeforeAnchor(anchor, posX, posY)
    ? DropPositionEnum.BEFORE
    : DropPositionEnum.AFTER;
  return { anchor, where };
}

/** 取矩形边缘距鼠标最近的元素 */
function nearestAnchor(dims: NodeInfo[], posX: number, posY: number): NodeInfo {
  let anchor = dims[0];
  let minDist = Infinity;

  for (const dim of dims) {
    const dx = Math.max(dim.left - posX, 0, posX - dim.right);
    const dy = Math.max(dim.top - posY, 0, posY - dim.bottom);
    // 相对距离更近的做为锚点
    const dist = dx * dx + dy * dy;
    if (dist <= minDist) {
      minDist = dist;
      anchor = dim;
    }
  }

  return anchor;
}

/**
 * 判断鼠标是否位于锚点「之前」
 */
function isBeforeAnchor(anchor: NodeInfo, posX: number, posY: number): boolean {
  // 锚点的中心坐标
  const center =
    anchor.mode === LayoutModeEnum.HORIZONTAL
      ? anchor.left + anchor.outerWidth / 2
      : anchor.top + anchor.outerHeight / 2;
  const pos = anchor.mode === LayoutModeEnum.HORIZONTAL ? posX : posY;

  return anchor.reversed ? pos > center : pos < center;
}

/**
 * Positioner 负责计算拖拽过程中的落点 Indicator
 */
export class Positioner {
  static BORDER_OFFSET = 10;

  /**
   * 计算落点 Indicator
   * @param dropTargetId 放置位置的目标元素 id
   * @param x 鼠标 clientX
   * @param y 鼠标 clientY
   * @param elements 全量 CanvasElement 树
   * @param registry DOM 注册表
   * @param draggingId 当前被拖拽的元素 id（null = 新组件）
   * @param dragType 当前被拖拽的元素类型（null = 新组件）
   * @param dragElement 当前被拖拽的元素（null = 新组件）
   */
  compute(
    dropTargetId: string,
    x: number,
    y: number,
    root: CanvasRootElement,
    registry: NodeRegistry,
    draggingId: string | null,
    dragType: CanvasInnerElementTypeEnum | null,
    dragElement: CanvasInnerElement | null
  ): DropIndicator | null {
    // 找到最近的 isContainer 祖先
    let parentId = this.getContainerAncestor(dropTargetId, root, registry);

    if (!parentId) {
      return null;
    }

    // 获取 parentId 对应的 DOM 元素
    let parentEl = registry.get(parentId)!.el;


    // 拖拽元素到自身或自身子树内，视为非法嵌套
    const isOverDraggedSubtree =
      draggingId !== null && this.isDescendantOrSelf(draggingId, dropTargetId, root);

    // 目标元素在拖拽元素的内部或就是拖拽元素，会产生循环引用
    if (isOverDraggedSubtree) {
      return {
        parentId,
        index: 0,
        where: DropPositionEnum.BEFORE,
        rect: this.computeRect(null, DropPositionEnum.BEFORE, parentEl),
        error: "不允许插入到自身",
      };
    }

    // 鼠标位置接近元素的边框，插入位置上升到父级
    if (parentId !== root.id && this.isNearBorder(parentEl, x, y)) {
      parentId = findParentIdInTree(root, parentId);
      if(!parentId){
        return null;
      }
      parentEl = registry.get(parentId)!.el;
    }

    // 获取父级内所有直接子元素的节点信息
    const childInfos = this.getChildNodeInfos(parentId, root, registry, parentEl);

    const { anchor, where } = findDropPosition(childInfos, x, y);

    // 锚点在 children 数组中的真实下标
    const index = anchor ? anchor.childIndex : 0;

    /** 计算占位线 rect */
    const rect = this.computeRect(anchor, where, parentEl);

    // 校验嵌套结构是否符合HTML规范（含祖先链后代约束）
    let error = "";
    if (dragType !== null) {
      const parentElement = findElementInTree(root, parentId);
      if (parentElement) {
        const ancestorConstraints = getAncestorConstraints(root, parentId);
        if (dragElement) {
          // 已有元素需要递归检查整个子树
          if (!isSubtreeAllowed(parentElement, dragElement, ancestorConstraints)) {
            error = "该元素或其子元素不允许放入此容器";
          }
        } else {
          // 新元素仅检查类型
          if (!isChildTypeAllowed(parentElement, dragType, ancestorConstraints)) {
            error = "该元素不允许放入此容器";
          }
        }
      }
    }

    return {
      parentId,
      index,
      where,
      rect,
      error,
    };
  }

  /** 找最近的 isContainer 祖先（包含自身） */
  private getContainerAncestor(
    id: string,
    root: CanvasRootElement,
    registry: NodeRegistry
  ): string | null {
    const reg = registry.get(id);
    if (!reg) return null;
    if (reg.isContainer) return id;

    const parentId = findParentIdInTree(root, id);
    if (!parentId) return null;
    return this.getContainerAncestor(parentId, root, registry);
  }

  /** 鼠标是否在元素边框附近 */
  private isNearBorder(el: HTMLElement, x: number, y: number): boolean {
    const { top, bottom, left, right } = el.getBoundingClientRect();
    const offset = Positioner.BORDER_OFFSET;
    return (
      top + offset > y ||
      bottom - offset < y ||
      left + offset > x ||
      right - offset < x
    );
  }

  /** 获取父容器内直接子元素的 NodeInfo 列表 */
  private getChildNodeInfos(
    parentId: string,
    root: CanvasRootElement,
    registry: NodeRegistry,
    parentEl: HTMLElement
  ): NodeInfo[] {
    const children = this.getDirectChildren(parentId, root);
    const parentStyle = getComputedStyle(parentEl);
    const infos: NodeInfo[] = [];

    for (let i = 0; i < children.length; i++) {
      const reg = registry.get(children[i].id)!;
      const style = getComputedStyle(reg.el);

      // display:none不渲染，不作插入锚点
      if (style.display === DisplayStyleEnum.NONE) continue;

      const rect = reg.el.getBoundingClientRect();
      const { mode, reversed } = this.classifyElementMode(style, parentStyle);

      infos.push({
        id: children[i].id,
        childIndex: i,
        mode,
        reversed,
        top: rect.top,
        left: rect.left,
        right: rect.right,
        outerWidth: rect.width,
        outerHeight: rect.height,
        bottom: rect.bottom,
      });
    }

    return infos;
  }


  /**
   * 判定元素的布局模式与主轴方向：
   * 1. absolute/fixed 定位 → 自由定位（完全脱离文档流，不影响兄弟布局）
   * 2. 父容器是 flex / inline-flex → 按 flex-direction 判定主轴方向与是否反向（float 对 flex/grid 子项无效）
   * 3. 父容器是 grid / inline-grid → 横向（二维布局按行处理）
   * 4. 自身浮动 → 横向（float 占据布局空间，成行排列并换行；float:right 为反向排列）
   * 5. 自身 display 是纵向流类型（block/表格行/列表项等）→ 纵向
   * 6. 其余（inline 系列/表格单元格等）→ 横向
   */
  private classifyElementMode(
    style: CSSStyleDeclaration,
    parentStyle: CSSStyleDeclaration
  ): LayoutClassification {
    // 定位元素（absolute/fixed 完全脱离文档流，不影响兄弟布局）
    if (style.position === PositionStyleEnum.ABSOLUTE || style.position === PositionStyleEnum.FIXED) {
      return {
        mode: LayoutModeEnum.FREE,
        reversed: false
      }
    }

    // flex布局
    if (
      parentStyle.display === DisplayStyleEnum.FLEX ||
      parentStyle.display === DisplayStyleEnum.INLINE_FLEX
    ) {
      const isColumn =
        parentStyle.flexDirection === FlexDirectionEnum.COLUMN ||
        parentStyle.flexDirection === FlexDirectionEnum.COLUMN_REVERSE;
      const isReverse =
        parentStyle.flexDirection === FlexDirectionEnum.ROW_REVERSE ||
        parentStyle.flexDirection === FlexDirectionEnum.COLUMN_REVERSE;
      return { 
        mode: isColumn ? LayoutModeEnum.VERTICAL : LayoutModeEnum.HORIZONTAL,
        reversed: isReverse 
      }
    }

    // grid布局
    if (
      parentStyle.display === DisplayStyleEnum.GRID ||
      parentStyle.display === DisplayStyleEnum.INLINE_GRID
    ) {
      return { 
        mode: LayoutModeEnum.HORIZONTAL,
        reversed: false
      }
    }

    // 浮动
    if (style.float !== FloatStyleEnum.NONE) {
      return { 
        mode: LayoutModeEnum.HORIZONTAL, 
        reversed: style.float === FloatStyleEnum.RIGHT 
      }
    }

    // 元素自身display: block/表格行/列表项等→ 纵向，其余 → 横向
    switch (style.display) {
      case DisplayStyleEnum.BLOCK:
      case DisplayStyleEnum.FLEX:
      case DisplayStyleEnum.GRID:
      case DisplayStyleEnum.LIST_ITEM:
      case DisplayStyleEnum.TABLE:
      case DisplayStyleEnum.TABLE_ROW:
      case DisplayStyleEnum.TABLE_HEADER_GROUP:
      case DisplayStyleEnum.TABLE_ROW_GROUP:
      case DisplayStyleEnum.TABLE_FOOTER_GROUP:
      case DisplayStyleEnum.TABLE_CAPTION:
        return { 
          mode: LayoutModeEnum.VERTICAL, 
          reversed: false 
        }
    }

    return { 
      mode: LayoutModeEnum.HORIZONTAL, 
      reversed: false 
    }
  }

  /** 获取指定父级的直接子元素列表 */
  private getDirectChildren(parentId: string, root: CanvasRootElement): CanvasInnerElement[] {
    const parent = findElementInTree(root, parentId);
    return parent && isParentElement(parent) ? parent.children : [];
  }

  /** 判断 targetId 是否是 sourceId 的后代或本身 */
  public isDescendantOrSelf(
    sourceId: string,
    targetId: string,
    root: CanvasRootElement
  ): boolean {
    if (sourceId === targetId) return true;

    const sourceEl = findElementInTree(root, sourceId);
    if (!sourceEl || !isParentElement(sourceEl)) return false;

    const isInside = (list: CanvasInnerElement[], targetId: string): boolean => {
      for (const el of list) {
        if (el.id === targetId) return true;
        if (isParentElement(el)) {
          if (isInside(el.children, targetId)) return true;
        }
      }
      return false;
    };

    return isInside(sourceEl.children, targetId);
  }

  /** 根据落点信息计算占位线的 rect（视口坐标），方向跟随锚点自身的布局模式与排列方向 */
  private computeRect(
    anchor: NodeInfo | null,
    where: DropPositionEnum.BEFORE | DropPositionEnum.AFTER,
    parentEl: HTMLElement
  ): PlaceholderLine {
    const thickness = 2;

    /** 无锚点（容器内无可参照子元素）：在容器内容区顶部画横线 */
    if (!anchor) {
      const parentRect = parentEl.getBoundingClientRect();
      const style = window.getComputedStyle(parentEl);
      const paddingTop = parseFloat(style.paddingTop) || 0;
      const paddingBottom = parseFloat(style.paddingBottom) || 0;
      const paddingLeft = parseFloat(style.paddingLeft) || 0;
      const paddingRight = parseFloat(style.paddingRight) || 0;

      /** column-reverse 容器首项从底部排起，占位线画在底部 */
      const isColumnReverse =
        (style.display === DisplayStyleEnum.FLEX ||
          style.display === DisplayStyleEnum.INLINE_FLEX) &&
        style.flexDirection === FlexDirectionEnum.COLUMN_REVERSE;

      return {
        top: isColumnReverse
          ? parentRect.bottom - paddingBottom - thickness
          : parentRect.top + paddingTop,
        left: parentRect.left + paddingLeft,
        width: parentRect.width - paddingLeft - paddingRight,
        height: thickness,
      };
    }

    /**
     * where 是 DOM 语义（插到锚点 DOM 前/后），占位线要画在锚点的视觉边缘上：
     * 正向排列时 DOM 前 = 视觉前（左缘/上缘），反向排列时相反，故翻转取值
     */
    const visualBefore = anchor.reversed
      ? where === DropPositionEnum.AFTER
      : where === DropPositionEnum.BEFORE;

    /** 横向排列的锚点：插入缝隙是竖直的，画竖线 */
    if (anchor.mode === LayoutModeEnum.HORIZONTAL) {
      return {
        top: anchor.top,
        left: visualBefore ? anchor.left : anchor.right,
        width: thickness,
        height: anchor.outerHeight,
      };
    }

    /** 纵向流锚点：插入缝隙是水平的，画横线 */
    return {
      top: visualBefore ? anchor.top : anchor.bottom,
      left: anchor.left,
      width: anchor.outerWidth,
      height: thickness,
    };
  }
}
