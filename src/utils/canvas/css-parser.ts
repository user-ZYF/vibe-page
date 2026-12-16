/**
 * CSS 代码解析器
 * 借助浏览器 CSSOM 解析 CSS，再把结果转成与框架无关的规则对象。
 * 对无法安全拆成声明键值对的规则，通过源码索引取回完整规则文本透传。
 */

import type { ParsedCssRule } from "@/types/canvas";
import { StyleRuleTypeEnum } from "@/constants/style";
import { stripCssImports } from "@/utils/sanitize";
import {
  indexSourceStyleRules,
  canSafelySplitDeclarations,
  type SourceStyleRuleIndex,
} from "@/utils/canvas/css-source-rules";

/**
 * 将 CSS 字符串解析为规则对象数组
 * @param input CSS 字符串
 * @returns 规则描述数组
 */
export function parseCss(input: string): ParsedCssRule[] {
  const el = document.createElement('style');
  // 挂载前剔除 @import：style 元素一旦挂载，@import 的外部样式表请求即发出，CSSOM 层面再丢弃为时已晚
  const sanitizedInput = stripCssImports(input);
  el.textContent = sanitizedInput;

  // 必须先挂载到 head 才能拿到 sheet
  document.head.appendChild(el);
  const sheet = el.sheet;
  document.head.removeChild(el);
  if (!sheet) return [];

  const sourceRules = indexSourceStyleRules(sanitizedInput);
  return parseRuleList(sheet.cssRules, sourceRules);
}

/** 解析 CSSRule 列表 */
function parseRuleList(rules: CSSRuleList, sourceRules: SourceStyleRuleIndex): ParsedCssRule[] {
  const result: ParsedCssRule[] = [];
  for (const rule of Array.from(rules)) {
    const parsedRule = parseCssRule(rule, sourceRules);
    if (parsedRule) result.push(parsedRule);
  }
  return result;
}

/** 解析单条 CSSRule */
function parseCssRule(rule: CSSRule, sourceRules: SourceStyleRuleIndex): ParsedCssRule | null {
  // 普通样式规则（非@rule规则）
  if (rule instanceof CSSStyleRule) {
    return parseStyleRule(rule, sourceRules);
  }
  // @import规则，二次过滤
  if (rule.type === CSSRule.IMPORT_RULE) return null;
  // 其他@rule
  return { type: StyleRuleTypeEnum.AT_RULE, selector: '', style: {}, ruleBlockText: rule.cssText };
}

/** 解析普通样式规则 */
function parseStyleRule(rule: CSSStyleRule, sourceRules: SourceStyleRuleIndex): ParsedCssRule {
  const sourceRule = sourceRules.take(rule.selectorText);
  const isSimple = isSimpleSelector(rule.selectorText);
  const canSplitDeclarations = !sourceRule || canSafelySplitDeclarations(sourceRule, rule.style);
  if (!isSimple || !canSplitDeclarations) {
    // 不支持可视化编辑（非简单选择器或包含不可安全拆分的样式声明）的规则直接保存完整的规则字符串
    return {
      type: StyleRuleTypeEnum.RAW,
      selector: rule.selectorText,
      style: {},
      ruleBlockText: sourceRule?.ruleBlockText ?? rule.cssText,
    };
  }
  // 支持可视化编辑的声明保存样式声明为对象结构
  return {
    type: StyleRuleTypeEnum.EDITABLE,
    selector: rule.selectorText,
    style: parseStyleDeclarations(rule.style),
  };
}

/** 是否为简单 class/id 选择器 */
function isSimpleSelector(selector: string): boolean {
  return /^([.#])([_a-zA-Z][_a-zA-Z0-9-]*)$/.test(selector);
}

/** 解析样式声明为键值对对象 */
function parseStyleDeclarations(style: CSSStyleDeclaration): Record<string, string> {
  const result: Record<string, string> = {};
  for (let i = 0; i < style.length; i++) {
    const prop = style[i];
    const value = style.getPropertyValue(prop);
    const important = style.getPropertyPriority(prop);
    result[prop] = important ? `${value} !${important}` : value;
  }
  return result;
}

/**
 * 将解析后的规则对象数组重新构建为 CSS 字符串
 * 用于把解析结果注入预览容器的 <style> 标签
 * @param rules 规则描述数组
 * @returns 重建后的 CSS 字符串
 */
export function buildCssString(rules: ParsedCssRule[]): string {
  return rules.map(buildRuleString).join('\n');
}

/** 构建单条规则字符串（RAW/AT_RULE 已含完整文本，直接返回） */
export function buildRuleString(rule: ParsedCssRule): string {
  if ([StyleRuleTypeEnum.RAW, StyleRuleTypeEnum.AT_RULE].includes(rule.type)) return rule.ruleBlockText ?? '';
  const declarations = Object.entries(rule.style)
    .map(([prop, value]) => `  ${prop}: ${value};`)
    .join('\n');
  return `${rule.selector} {\n${declarations}\n}`;
}
