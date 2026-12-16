import { type Component, defineAsyncComponent, h, defineComponent } from "vue";
import type { CanvasInnerElementTypeEnum } from '@/types/canvas';
import { CanvasElementTypeEnum } from "@/constants/canvas";

/** 异步组件加载失败时的回退组件 */
const AsyncErrorFallback = defineComponent({
  name: 'AsyncErrorFallback',
  render() {
    return h('div', { style: 'color: #ff4d4f; padding: 4px; font-size: 12px;' }, '组件加载失败');
  },
});

/** 创建带错误回退的异步组件 */
function lazy(loader: () => Promise<Component | { default: Component }>) {
  return defineAsyncComponent({
    loader,
    errorComponent: AsyncErrorFallback,
  });
}

/** 组件映射 */
export const CanvasElementComponentMap: Record<CanvasInnerElementTypeEnum, Component> = {
  [CanvasElementTypeEnum.DIV]: lazy(() => import('./Div.vue')),
  [CanvasElementTypeEnum.PARAGRAPH]: lazy(() => import('./Paragraph.vue')),
  [CanvasElementTypeEnum.LINK]: lazy(() => import('./Link.vue')),
  [CanvasElementTypeEnum.IMAGE]: lazy(() => import('./Image.vue')),
  [CanvasElementTypeEnum.BUTTON]: lazy(() => import('./Button.vue')),
  [CanvasElementTypeEnum.INPUT]: lazy(() => import('./Input.vue')),
  [CanvasElementTypeEnum.TEXTAREA]: lazy(() => import('./Textarea.vue')),
  [CanvasElementTypeEnum.RADIO]: lazy(() => import('./Radio.vue')),
  [CanvasElementTypeEnum.CHECKBOX]: lazy(() => import('./Checkbox.vue')),
  [CanvasElementTypeEnum.VIDEO]: lazy(() => import('./Video.vue')),
  [CanvasElementTypeEnum.AUDIO]: lazy(() => import('./Audio.vue')),
  [CanvasElementTypeEnum.LABEL]: lazy(() => import('./Label.vue')),
  [CanvasElementTypeEnum.FORM]: lazy(() => import('./Form.vue')),
  [CanvasElementTypeEnum.SPAN]: lazy(() => import('./Span.vue')),
  [CanvasElementTypeEnum.TEXT]: lazy(() => import('./Text.vue')),
  [CanvasElementTypeEnum.UNORDERED_LIST]: lazy(() => import('./UnorderedList.vue')),
  [CanvasElementTypeEnum.ORDERED_LIST]: lazy(() => import('./OrderedList.vue')),
  [CanvasElementTypeEnum.LIST_ITEM]: lazy(() => import('./ListItem.vue')),
  [CanvasElementTypeEnum.TABLE]: lazy(() => import('./Table.vue')),
  [CanvasElementTypeEnum.TABLE_HEAD]: lazy(() => import('./TableHead.vue')),
  [CanvasElementTypeEnum.TABLE_BODY]: lazy(() => import('./TableBody.vue')),
  [CanvasElementTypeEnum.TABLE_FOOT]: lazy(() => import('./TableFoot.vue')),
  [CanvasElementTypeEnum.TABLE_ROW]: lazy(() => import('./TableRow.vue')),
  [CanvasElementTypeEnum.TABLE_DATA]: lazy(() => import('./TableData.vue')),
  [CanvasElementTypeEnum.TABLE_HEADER_CELL]: lazy(() => import('./TableHeaderCell.vue')),
  [CanvasElementTypeEnum.TABLE_CAPTION]: lazy(() => import('./TableCaption.vue')),
  [CanvasElementTypeEnum.TABLE_COL_GROUP]: lazy(() => import('./TableColGroup.vue')),
  [CanvasElementTypeEnum.TABLE_COL]: lazy(() => import('./TableCol.vue')),
  [CanvasElementTypeEnum.HEADER]: lazy(() => import('./Header.vue')),
  [CanvasElementTypeEnum.FOOTER]: lazy(() => import('./Footer.vue')),
  [CanvasElementTypeEnum.ARTICLE]: lazy(() => import('./Article.vue')),
  [CanvasElementTypeEnum.SECTION]: lazy(() => import('./Section.vue')),
  [CanvasElementTypeEnum.ASIDE]: lazy(() => import('./Aside.vue')),
  [CanvasElementTypeEnum.HEADING]: lazy(() => import('./Heading.vue')),
  [CanvasElementTypeEnum.GENERAL]: lazy(() => import('./General.vue')),
};
