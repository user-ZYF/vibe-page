import type { CanvasElementTypeEnum } from '@/constants/canvas';
import { BLOCKED_TAGS, CONSUMED_ATTRIBUTES } from '@/constants/html';
import { StyleRuleTypeEnum } from '@/constants/style';
import type { ParsedCssRule } from '@/types/canvas';
import { parseCss } from '@/utils/canvas/css-parser';
import type { ParsedElement, ParsedStyleBlock } from '@/utils/canvas/html-parser';
import { resolveSafeTagName, sanitizeAttributes, sanitizeCssUrl } from '@/utils/sanitize';

/** 净化样式声明表中的 url() 地址（就地修改，不安全协议替换为空 url()） */
function sanitizeStyleMap(style: Record<string, string>) {
  Object.keys(style).forEach((prop) => {
    style[prop] = sanitizeCssUrl(style[prop]);
  });
}

/**
 * 净化元素属性表为额外保留属性
 * 剔除 on* 事件属性与不安全 URL 属性
 * 跳过被类型字段消费的属性（解析时已提升为顶级属性）
 * 丢弃画布托管属性（会发生冲突）
 */
function sanitizeElement(parsed: ParsedElement, type: CanvasElementTypeEnum) {
  // style元素的内容会视为css代码的一部分，元素本身不进入画布
  if (parsed.tagName === 'style' || BLOCKED_TAGS.has(parsed.tagName)) return null;

  const attrs = sanitizeAttributes(parsed.attributes);
  const consumed = CONSUMED_ATTRIBUTES[type];
  const extraAttrs: Record<string, string> = {};
  for (const [name, value] of Object.entries(attrs)) {
    if (!consumed?.includes(name.toLowerCase())) extraAttrs[name] = value;
  }
  return { tagName: resolveSafeTagName(parsed.tagName), attrs, extraAttrs };
}

/** 收集并净化导入样式，保留各段 CSS 的解析边界和级联顺序。 */
function sanitizeStyleRules(css: string, styleBlocks: ParsedStyleBlock[]): ParsedCssRule[] {
  const rules: ParsedCssRule[] = [];
  // 将一段 CSS 文本并入样式规则清单（style 元素内嵌样式与用户输入 CSS 共用同一管线）
  function pushCssRules(cssText: string) {
    for (const rule of parseCss(cssText)) {
      if (rule.type !== StyleRuleTypeEnum.EDITABLE) {
        if (!rule.ruleBlockText) continue;
        rule.ruleBlockText = sanitizeCssUrl(rule.ruleBlockText);
      } else {
        // 声明中的 url() 地址经协议校验，防止 javascript:/file: 等危险协议进入画布样式
        sanitizeStyleMap(rule.style);
      }
      rules.push(rule);
    }
  }

  // 用户输入 CSS 先并入清单；style 元素内嵌样式排在其后，级联胜出
  pushCssRules(css);
  styleBlocks.forEach(({ css: blockCss, media }) => {
    // media 属性剔除会破坏 @media 语法结构的字符，防止 CSS 注入逃逸
    const mediaText = media.replace(/[{};]/g, '').trim();
    pushCssRules(mediaText ? `@media ${mediaText} {\n${blockCss}\n}` : blockCss);
  });
  return rules;
}

/** HTML 文件导入和代码编辑共用的净化入口，不依赖组件实例。 */
export function useCodeSanitizer() {
  return { sanitizeElement, sanitizeStyleMap, sanitizeStyleRules };
}
