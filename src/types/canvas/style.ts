/**
 * 样式面板各配置项的类型定义
 */

import type {
  BackgroundTypeEnum,
  BackgroundAttachmentEnum,
  FontWeightEnum,
  FontStyleEnum,
  BackgroundPositionEnum,
  BackgroundRepeatEnum,
  BackgroundSizeEnum,
  BorderCollapseEnum,
  TableLayoutEnum,
  BorderStyleEnum,
  DisplayStyleEnum,
  FloatStyleEnum,
  FlexDirectionEnum,
  JustifyContentEnum,
  AlignItemsEnum,
  AlignSelfEnum,
  OverflowStyleEnum,
  PositionStyleEnum,
  UnitEnum,
  TextAlignEnum,
  TextDecorationEnum,
  StyleRuleTypeEnum,
} from '@/constants/style';

/**
 * 文本阴影单项
 */
export interface TextShadowItem {
  /** X 偏移值 */
  x?: number;
  /** X 偏移单位 */
  xUnit?: UnitEnum;
  /** Y 偏移值 */
  y?: number;
  /** Y 偏移单位 */
  yUnit?: UnitEnum;
  /** 模糊半径 */
  blur?: number;
  /** 模糊半径单位 */
  blurUnit?: UnitEnum;
  /** 阴影颜色 */
  color?: string;
}

/**
 * 盒阴影单项
 */
export interface BoxShadowItem {
  /** X 偏移值 */
  x?: number;
  /** X 偏移单位 */
  xUnit?: UnitEnum;
  /** Y 偏移值 */
  y?: number;
  /** Y 偏移单位 */
  yUnit?: UnitEnum;
  /** 模糊半径 */
  blur?: number;
  /** 模糊半径单位 */
  blurUnit?: UnitEnum;
  /** 扩展半径 */
  spread?: number;
  /** 扩展半径单位 */
  spreadUnit?: UnitEnum;
  /** 阴影颜色 */
  color?: string;
  /** 是否为内阴影 */
  inset?: boolean;
}

/**
 * 背景层单项
 */
export interface BackgroundItem {
  /** 背景类型 */
  type?: BackgroundTypeEnum;
  /** 图片地址（type 为 image 时有效） */
  imageUrl?: string;
  /** 背景重复方式 */
  repeat?: BackgroundRepeatEnum;
  /** 背景位置 */
  position?: BackgroundPositionEnum;
  /** 背景附着方式 */
  attachment?: BackgroundAttachmentEnum;
  /** 背景尺寸 */
  size?: BackgroundSizeEnum;
  /** 背景颜色（type 为 color 时有效） */
  color?: string;
  /** 渐变值（type 为 gradient 时有效） */
  gradient?: string;
}

/**
 * 常规配置
 */
export interface GeneralConfig {
  /** 浮动 */
  float?: FloatStyleEnum;
  /** 显示方式 */
  display?: DisplayStyleEnum;
  /** 定位方式 */
  position?: PositionStyleEnum;
  /** 顶部偏移值 */
  top?: string;
  /** 顶部偏移单位 */
  topUnit?: UnitEnum;
  /** 右侧偏移值 */
  right?: string;
  /** 右侧偏移单位 */
  rightUnit?: UnitEnum;
  /** 左侧偏移值 */
  left?: string;
  /** 左侧偏移单位 */
  leftUnit?: UnitEnum;
  /** 底部偏移值 */
  bottom?: string;
  /** 底部偏移单位 */
  bottomUnit?: UnitEnum;
  /** 溢出处理方式 */
  overflow?: OverflowStyleEnum;
  /** 表格边框合并方式 */
  borderCollapse?: BorderCollapseEnum;
  /** 表格布局方式 */
  tableLayout?: TableLayoutEnum;
  /** 层叠顺序 */
  zIndex?: number;
}

/**
 * 尺寸配置
 */
export interface SizeConfig {
  /** 宽度值 */
  width?: string;
  /** 宽度单位 */
  widthUnit?: UnitEnum;
  /** 高度值 */
  height?: string;
  /** 高度单位 */
  heightUnit?: UnitEnum;
  /** 最大宽度值 */
  maxWidth?: string;
  /** 最大宽度单位 */
  maxWidthUnit?: UnitEnum;
  /** 最小宽度值 */
  minWidth?: string;
  /** 最小宽度单位 */
  minWidthUnit?: UnitEnum;
  /** 最大高度值 */
  maxHeight?: string;
  /** 最大高度单位 */
  maxHeightUnit?: UnitEnum;
  /** 最小高度值 */
  minHeight?: string;
  /** 最小高度单位 */
  minHeightUnit?: UnitEnum;
  /** 上外边距 */
  marginTop?: string;
  /** 上外边距单位 */
  marginTopUnit?: UnitEnum;
  /** 右外边距 */
  marginRight?: string;
  /** 右外边距单位 */
  marginRightUnit?: UnitEnum;
  /** 下外边距 */
  marginBottom?: string;
  /** 下外边距单位 */
  marginBottomUnit?: UnitEnum;
  /** 左外边距 */
  marginLeft?: string;
  /** 左外边距单位 */
  marginLeftUnit?: UnitEnum;
  /** 上内边距 */
  paddingTop?: number;
  /** 上内边距单位 */
  paddingTopUnit?: UnitEnum;
  /** 右内边距 */
  paddingRight?: number;
  /** 右内边距单位 */
  paddingRightUnit?: UnitEnum;
  /** 下内边距 */
  paddingBottom?: number;
  /** 下内边距单位 */
  paddingBottomUnit?: UnitEnum;
  /** 左内边距 */
  paddingLeft?: number;
  /** 左内边距单位 */
  paddingLeftUnit?: UnitEnum;
}

/**
 * 字体配置
 */
export interface FontConfig {
  /** 字体族 */
  fontFamily?: string;
  /** 字体大小 */
  fontSize?: number;
  /** 字体大小单位 */
  fontSizeUnit?: UnitEnum;
  /** 字体粗细 */
  fontWeight?: FontWeightEnum;
  /** 字体倾斜 */
  fontStyle?: FontStyleEnum;
  /** 字母间距值 */
  letterSpacing?: string;
  /** 字母间距单位 */
  letterSpacingUnit?: UnitEnum;
  /** 文字颜色 */
  color?: string;
  /** 行高值 */
  lineHeight?: string;
  /** 行高单位 */
  lineHeightUnit?: UnitEnum;
  /** 文本缩进值 */
  textIndent?: string;
  /** 文本缩进单位 */
  textIndentUnit?: UnitEnum;
  /** 文字对齐方式 */
  textAlign?: TextAlignEnum;
  /** 文字装饰 */
  textDecoration?: TextDecorationEnum;
  /** 文字阴影列表 */
  textShadows: TextShadowItem[];
}

/**
 * 视觉配置
 */
export interface VisualConfig {
  /** 背景层列表 */
  backgrounds: BackgroundItem[];
  /** 边框宽度 */
  borderWidth?: number;
  /** 边框宽度单位 */
  borderWidthUnit?: UnitEnum;
  /** 边框样式 */
  borderStyle?: BorderStyleEnum;
  /** 边框颜色 */
  borderColor?: string;
  /** 左上圆角 */
  borderRadiusTL?: number;
  /** 左上圆角单位 */
  borderRadiusTLUnit?: UnitEnum;
  /** 右上圆角 */
  borderRadiusTR?: number;
  /** 右上圆角单位 */
  borderRadiusTRUnit?: UnitEnum;
  /** 左下圆角 */
  borderRadiusBL?: number;
  /** 左下圆角单位 */
  borderRadiusBLUnit?: UnitEnum;
  /** 右下圆角 */
  borderRadiusBR?: number;
  /** 右下圆角单位 */
  borderRadiusBRUnit?: UnitEnum;
  /** outline 宽度 */
  outlineWidth?: number;
  /** outline 宽度单位 */
  outlineWidthUnit?: UnitEnum;
  /** outline 样式 */
  outlineStyle?: BorderStyleEnum;
  /** outline 颜色 */
  outlineColor?: string;
  /** outline 偏移值 */
  outlineOffset?: number;
  /** outline 偏移单位 */
  outlineOffsetUnit?: UnitEnum;
  /** 不透明度 */
  opacity?: number;
  /** 盒阴影列表 */
  boxShadows: BoxShadowItem[];
}

/**
 * 弹性盒配置
 */
export interface FlexConfig {
  /** 主轴方向 */
  flexDirection?: FlexDirectionEnum;
  /** 主轴对齐 */
  justifyContent?: JustifyContentEnum;
  /** 交叉轴对齐 */
  alignItems?: AlignItemsEnum;
  /** 排列顺序 */
  order?: number;
  /** 放大比例 */
  flexGrow?: number;
  /** 缩小比例 */
  flexShrink?: number;
  /** 基准尺寸值 */
  flexBasis?: string;
  /** 基准尺寸单位 */
  flexBasisUnit?: UnitEnum;
  /** 自身对齐方式 */
  alignSelf?: AlignSelfEnum;
}

/** 画布元素样式配置 */
export interface StyleConfig {
  /** 通用样式 */
  general: GeneralConfig;
  /** 尺寸样式 */
  size: SizeConfig;
  /** 字体样式 */
  font: FontConfig;
  /** 视觉样式 */
  visual: VisualConfig;
  /** 布局（Flex）样式 */
  flex: FlexConfig;
}


/**
 * 解析后的 CSS 规则描述
 */
export interface ParsedCssRule {
  /** 规则类型 */
  type: StyleRuleTypeEnum;
  /** 选择器文本 */
  selector: string;
  /**
   * 样式声明键值对
   * @remarks
   * - 只包含展开的 longhand 属性
   * - kebab-case 键名
   * - 包含 !important 标记
   * - 不包含非法样式或样式值的键值对
   */
  style: Record<string, string>;
  /** 完整规则文本 */
  ruleBlockText?: string;
}

/** 同名规则集的聚合视图：key 组成字段 + 级联合并后的声明 */
export interface MergedStyleRule {
  /** 规则类型 */
  type: StyleRuleTypeEnum;
  /** 选择器 */
  selector: string;
  /** 完整规则文本 */
  ruleBlockText?: string;
  /** 合并后的样式声明对象（后者覆盖前者） */
  merged: Record<string, string>;
}
