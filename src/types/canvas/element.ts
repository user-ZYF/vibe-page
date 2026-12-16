import type { CanvasElementTypeEnum } from '@/constants/canvas';
import type { ButtonTypeEnum, FormMethodEnum, HeadingLevelEnum, LinkTargetEnum, TableScopeEnum } from '@/constants/canvas';

/** 元素 class 项 */
export interface ElementClass {
  /** class 名称 */
  name: string;
  /** 是否启用（应用到 DOM） */
  enabled: boolean;
}

/** class 引用项（引用该 class 的元素 id 及启用状态） */
export interface ClassRef {
  /** 引用元素的 id */
  id: string;
  /** 该 class 在此元素上是否启用 */
  enabled: boolean;
}

/** 全局 class 列表项（含引用元素信息），供全局 class 管理面板使用 */
export interface ClassListItem {
  /** class 名称 */
  name: string;
  /** 引用该 class 的元素列表 */
  refs: ClassRef[];
}

/** 画布元素通用属性 */
export interface CanvasElementBase {
  /** 元素id */
  id: string;
  /** 元素管理的 class 列表（含启用/禁用状态） */
  classes: ElementClass[];
  /** 元素别名 */
  alias?: string;
  /** 解析时保留的额外安全属性（排除被消费属性以及画布字段接管属性） */
  extraAttrs?: Record<string, string>;
}

/** 画布 div 元素 */
export interface CanvasDivElement extends CanvasElementBase {
  /** 元素类型 */
  type: CanvasElementTypeEnum.DIV;
  /** 子元素 */
  children: CanvasInnerElement[];
}

/** 画布按钮元素 */
export interface CanvasButtonElement extends CanvasElementBase {
  /** 元素类型 */
  type: CanvasElementTypeEnum.BUTTON;
  /** 按钮文本 */
  text: string;
  /** 按钮类型 */
  buttonType?: ButtonTypeEnum;
  /** 是否禁用 */
  disabled: boolean;
}

/** 画布段落元素 */
export interface CanvasParagraphElement extends CanvasElementBase {
  /** 元素类型 */
  type: CanvasElementTypeEnum.PARAGRAPH;
  /** 段落文本 */
  text: string;
}

/** 画布图片元素 */
export interface CanvasImageElement extends CanvasElementBase {
  /** 元素类型 */
  type: CanvasElementTypeEnum.IMAGE;
  /** 图片地址 */
  src: string;
  /** 图片标题 */
  title: string;
}

/** 画布超链接元素 */
export interface CanvasLinkElement extends CanvasElementBase {
  /** 元素类型 */
  type: CanvasElementTypeEnum.LINK;
  /** 连接地址 */
  href: string;
  /** 打开方式 */
  target?: LinkTargetEnum;
  /** 子元素 */
  children: CanvasInnerElement[];
}

/** 画布单行文本框元素 */
export interface CanvasInputElement extends CanvasElementBase {
  /** 元素类型 */
  type: CanvasElementTypeEnum.INPUT;
  /** 占位提示文本 */
  placeholder: string;
  /** 当前值 */
  value: string;
  /** 是否必填 */
  required: boolean;
  /** 是否禁用 */
  disabled: boolean;
}

/** 画布多行文本框元素 */
export interface CanvasTextareaElement extends CanvasElementBase {
  /** 元素类型 */
  type: CanvasElementTypeEnum.TEXTAREA;
  /** 占位提示文本 */
  placeholder: string;
  /** 当前值 */
  value: string;
  /** 行数（缺省时由浏览器默认） */
  rows?: number;
  /** 是否必填 */
  required: boolean;
  /** 是否禁用 */
  disabled: boolean;
}

/** 画布单选框元素 */
export interface CanvasRadioElement extends CanvasElementBase {
  /** 元素类型 */
  type: CanvasElementTypeEnum.RADIO;
  /** 单选组名称 */
  name: string;
  /** 选项值 */
  value: string;
  /** 是否选中 */
  checked: boolean;
  /** 是否必填 */
  required: boolean;
  /** 是否禁用 */
  disabled: boolean;
}

/** 画布多选框元素 */
export interface CanvasCheckboxElement extends CanvasElementBase {
  /** 元素类型 */
  type: CanvasElementTypeEnum.CHECKBOX;
  /** 多选组名称 */
  name: string;
  /** 选项值 */
  value: string;
  /** 是否选中 */
  checked: boolean;
  /** 是否必填 */
  required: boolean;
  /** 是否禁用 */
  disabled: boolean;
}

/** 画布视频元素 */
export interface CanvasVideoElement extends CanvasElementBase {
  /** 元素类型 */
  type: CanvasElementTypeEnum.VIDEO;
  /** 视频地址 */
  src: string;
  /** 是否显示控件 */
  controls: boolean;
  /** 是否自动播放 */
  autoplay: boolean;
  /** 是否静音 */
  muted: boolean;
  /** 是否循环播放 */
  loop: boolean;
}

/** 画布音频元素 */
export interface CanvasAudioElement extends CanvasElementBase {
  /** 元素类型 */
  type: CanvasElementTypeEnum.AUDIO;
  /** 音频地址 */
  src: string;
  /** 是否显示控件 */
  controls: boolean;
  /** 是否自动播放 */
  autoplay: boolean;
  /** 是否静音 */
  muted: boolean;
  /** 是否循环播放 */
  loop: boolean;
}

/** 画布标签元素 */
export interface CanvasLabelElement extends CanvasElementBase {
  /** 元素类型 */
  type: CanvasElementTypeEnum.LABEL;
  /** 标签文本 */
  text: string;
  /** 关联的表单元素 id（缺省表示未绑定） */
  for?: string;
}

/** 画布表单元素 */
export interface CanvasFormElement extends CanvasElementBase {
  /** 元素类型 */
  type: CanvasElementTypeEnum.FORM;
  /** 提交地址 */
  action: string;
  /** 提交方式 */
  method?: FormMethodEnum;
  /** 子元素 */
  children: CanvasInnerElement[];
}

/** 画布行内容器元素 */
export interface CanvasSpanElement extends CanvasElementBase {
  /** 元素类型 */
  type: CanvasElementTypeEnum.SPAN;
  /** 子元素 */
  children: CanvasInnerElement[];
}

/** 画布纯文本元素 */
export interface CanvasTextElement extends CanvasElementBase {
  /** 元素类型 */
  type: CanvasElementTypeEnum.TEXT;
  /** 文本内容 */
  text: string;
}

/** 画布无序列表元素 */
export interface CanvasUnorderedListElement extends CanvasElementBase {
  /** 元素类型 */
  type: CanvasElementTypeEnum.UNORDERED_LIST;
  /** 子元素 */
  children: CanvasInnerElement[];
}

/** 画布有序列表元素 */
export interface CanvasOrderedListElement extends CanvasElementBase {
  /** 元素类型 */
  type: CanvasElementTypeEnum.ORDERED_LIST;
  /** 子元素 */
  children: CanvasInnerElement[];
}

/** 画布列表项元素 */
export interface CanvasListItemElement extends CanvasElementBase {
  /** 元素类型 */
  type: CanvasElementTypeEnum.LIST_ITEM;
  /** 子元素 */
  children: CanvasInnerElement[];
}

/** 画布表格元素 */
export interface CanvasTableElement extends CanvasElementBase {
  /** 元素类型 */
  type: CanvasElementTypeEnum.TABLE;
  /** 子元素 */
  children: CanvasInnerElement[];
}

/** 画布表头元素 */
export interface CanvasTableHeadElement extends CanvasElementBase {
  /** 元素类型 */
  type: CanvasElementTypeEnum.TABLE_HEAD;
  /** 子元素 */
  children: CanvasInnerElement[];
}

/** 画布表体元素 */
export interface CanvasTableBodyElement extends CanvasElementBase {
  /** 元素类型 */
  type: CanvasElementTypeEnum.TABLE_BODY;
  /** 子元素 */
  children: CanvasInnerElement[];
}

/** 画布表脚元素 */
export interface CanvasTableFootElement extends CanvasElementBase {
  /** 元素类型 */
  type: CanvasElementTypeEnum.TABLE_FOOT;
  /** 子元素 */
  children: CanvasInnerElement[];
}

/** 画布表格行元素 */
export interface CanvasTableRowElement extends CanvasElementBase {
  /** 元素类型 */
  type: CanvasElementTypeEnum.TABLE_ROW;
  /** 子元素 */
  children: CanvasInnerElement[];
}

/** 画布表格单元格元素 */
export interface CanvasTableDataElement extends CanvasElementBase {
  /** 元素类型 */
  type: CanvasElementTypeEnum.TABLE_DATA;
  /** 跨列数（缺省为 1） */
  colspan?: number;
  /** 跨行数（缺省为 1） */
  rowspan?: number;
  /** 子元素 */
  children: CanvasInnerElement[];
}

/** 画布表头单元格元素 */
export interface CanvasTableHeaderCellElement extends CanvasElementBase {
  /** 元素类型 */
  type: CanvasElementTypeEnum.TABLE_HEADER_CELL;
  /** 跨列数（缺省为 1） */
  colspan?: number;
  /** 跨行数（缺省为 1） */
  rowspan?: number;
  /** 表头范围 */
  scope?: TableScopeEnum;
  /** 子元素 */
  children: CanvasInnerElement[];
}

/** 画布表格标题元素 */
export interface CanvasTableCaptionElement extends CanvasElementBase {
  /** 元素类型 */
  type: CanvasElementTypeEnum.TABLE_CAPTION;
  /** 子元素 */
  children: CanvasInnerElement[];
}

/** 画布表格列组元素 */
export interface CanvasTableColGroupElement extends CanvasElementBase {
  /** 元素类型 */
  type: CanvasElementTypeEnum.TABLE_COL_GROUP;
  /** 跨列数（缺省为 1） */
  span?: number;
  /** 子元素 */
  children: CanvasInnerElement[];
}

/** 画布表格列元素 */
export interface CanvasTableColElement extends CanvasElementBase {
  /** 元素类型 */
  type: CanvasElementTypeEnum.TABLE_COL;
  /** 跨列数（缺省为 1） */
  span?: number;
}

/** 画布页头元素 */
export interface CanvasHeaderElement extends CanvasElementBase {
  /** 元素类型 */
  type: CanvasElementTypeEnum.HEADER;
  /** 子元素 */
  children: CanvasInnerElement[];
}

/** 画布页脚元素 */
export interface CanvasFooterElement extends CanvasElementBase {
  /** 元素类型 */
  type: CanvasElementTypeEnum.FOOTER;
  /** 子元素 */
  children: CanvasInnerElement[];
}

/** 画布文章元素 */
export interface CanvasArticleElement extends CanvasElementBase {
  /** 元素类型 */
  type: CanvasElementTypeEnum.ARTICLE;
  /** 子元素 */
  children: CanvasInnerElement[];
}

/** 画布章节元素 */
export interface CanvasSectionElement extends CanvasElementBase {
  /** 元素类型 */
  type: CanvasElementTypeEnum.SECTION;
  /** 子元素 */
  children: CanvasInnerElement[];
}

/** 画布侧边栏元素 */
export interface CanvasAsideElement extends CanvasElementBase {
  /** 元素类型 */
  type: CanvasElementTypeEnum.ASIDE;
  /** 子元素 */
  children: CanvasInnerElement[];
}

/** 画布标题元素 */
export interface CanvasHeadingElement extends CanvasElementBase {
  /** 元素类型 */
  type: CanvasElementTypeEnum.HEADING;
  /** 标题级别 */
  level: HeadingLevelEnum;
  /** 标题文本 */
  text: string;
}

/** 画布根元素 */
export interface CanvasRootElement extends CanvasElementBase {
  /** 元素类型 */
  type: CanvasElementTypeEnum.ROOT;
  /** 子元素列表 */
  children: CanvasInnerElement[];
}

/** 画布通用元素（未在组件定义范围内的任意 HTML 标签，解析时保留原始标签与属性） */
export interface CanvasGeneralElement extends CanvasElementBase {
  /** 元素类型 */
  type: CanvasElementTypeEnum.GENERAL;
  /** 原始 HTML 标签名（小写） */
  tagName: string;
  /** 子元素 */
  children: CanvasInnerElement[];
}

/** 画布内部元素枚举 */
export type CanvasInnerElementTypeEnum = Exclude<CanvasElementTypeEnum, CanvasElementTypeEnum.ROOT>;

/** 画布内部元素 */
export type CanvasInnerElement = CanvasDivElement | CanvasButtonElement | CanvasParagraphElement | CanvasLinkElement | CanvasImageElement | CanvasInputElement | CanvasTextareaElement | CanvasRadioElement | CanvasCheckboxElement | CanvasVideoElement | CanvasAudioElement | CanvasLabelElement | CanvasFormElement | CanvasSpanElement | CanvasTextElement | CanvasUnorderedListElement | CanvasOrderedListElement | CanvasListItemElement | CanvasTableElement | CanvasTableHeadElement | CanvasTableBodyElement | CanvasTableFootElement | CanvasTableRowElement | CanvasTableDataElement | CanvasTableHeaderCellElement | CanvasTableCaptionElement | CanvasTableColGroupElement | CanvasTableColElement | CanvasHeaderElement | CanvasFooterElement | CanvasArticleElement | CanvasSectionElement | CanvasAsideElement | CanvasHeadingElement | CanvasGeneralElement;

/** 可包含子元素的画布元素 */
export type CanvasParentElement = CanvasDivElement | CanvasLinkElement | CanvasFormElement | CanvasSpanElement | CanvasUnorderedListElement | CanvasOrderedListElement | CanvasListItemElement | CanvasTableElement | CanvasTableHeadElement | CanvasTableBodyElement | CanvasTableFootElement | CanvasTableRowElement | CanvasTableDataElement | CanvasTableHeaderCellElement | CanvasTableCaptionElement | CanvasTableColGroupElement | CanvasHeaderElement | CanvasFooterElement | CanvasArticleElement | CanvasSectionElement | CanvasAsideElement | CanvasGeneralElement;

/**
 * 元素结构约束（按 HTML 标签名匹配，'#text' 伪标签表示文本节点）
 * 直接子元素约束（父→子方向）：
 * - directIncludeTags：白名单，定义时表示仅允许的直接子元素标签
 * - directExcludeTags：黑名单，定义时表示不允许的直接子元素标签
 *
 * 直接父元素约束（子→父方向）：
 * - directParentTags：白名单，定义时表示该元素仅允许作为这些标签的直接子元素
 *
 * 后代元素约束：
 * - descendantIncludeTags：白名单，定义时表示仅允许的后代标签
 * - descendantExcludeTags：黑名单，定义时表示不允许的后代标签
 *
 * include 与 exclude 组合：
 * 1. 仅 include 定义：只接收 include 中的标签
 * 2. 仅 exclude 定义：只忽略 exclude 中的标签
 * 3. include、exclude 均定义：只接收存在于 include 且不存在于 exclude 中的标签
 * 4. 均未定义：接收所有标签
 */
export interface TagConstraints {
  /** 允许的直接子元素标签名（仅约束直接子元素） */
  readonly directIncludeTags?: readonly string[];
  /** 不允许的直接子元素标签名（仅约束直接子元素） */
  readonly directExcludeTags?: readonly string[];
  /** 允许的后代元素标签名（约束所有后代，含直接子元素） */
  readonly descendantIncludeTags?: readonly string[];
  /** 不允许的后代元素标签名（约束所有后代，含直接子元素） */
  readonly descendantExcludeTags?: readonly string[];
  /** 允许的父元素标签名（反向约束，限制当前元素的父元素类型） */
  readonly directParentTags?: readonly string[];
}

/** 可包含子元素的画布容器元素（含根元素） */
export type CanvasContainerElement = CanvasParentElement | CanvasRootElement;

/** 元素在树中的位置信息 */
export interface ElementPosition {
  /** 元素本体 */
  el: CanvasElement
  /** 父元素 id（根元素为 ''） */
  parentId: string
}

/** 画布元素 */
export type CanvasElement = CanvasInnerElement | CanvasRootElement;
