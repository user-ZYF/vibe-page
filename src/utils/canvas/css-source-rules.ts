/**
 * 原始 CSS 规则索引
 * 用 PostCSS 解析输入源码，把 CSSOM 解析出的规则映射回完整规则块。
 */

import parse from 'postcss/lib/parse';
import type { Declaration, Rule } from 'postcss';
import { CSS_SHORTHAND_PROPERTIES } from '@/constants/style';

/** CSS var() 函数匹配正则 */
const CSS_VAR_FUNCTION_REGEX = /var\(/i;

/** 原始 CSS 声明 */
export interface SourceStyleDeclaration {
  /** 属性名 */
  prop: string;
  /** 属性值 */
  value: string;
}

/** 顶层普通样式规则的源码描述 */
export interface SourceStyleRule {
  /** 完整规则块文本 */
  ruleBlockText: string;
  /** 原始声明列表 */
  declarations: SourceStyleDeclaration[];
}

/** 顶层普通样式规则索引 */
export interface SourceStyleRuleIndex {
  /** 按 CSSOM 规范化后的选择器取出下一条同名源码规则 */
  take: (selector: string) => SourceStyleRule | undefined;
}

/**
 * 建立输入 CSS 顶层普通规则索引
 * @example '.a { color: red; } .a>.b { margin: 0; }' →
 * '.a' 对应 ['.a { color: red; }']，'.a>.b' 对应 ['.a>.b { margin: 0; }']
 * @example 同名选择器按源码顺序依次取出：
 * '.a { color: red; } .a { color: blue; }' → 第一次 take('.a') 返回 red 规则，第二次返回 blue 规则
 */
export function indexSourceStyleRules(input: string): SourceStyleRuleIndex {
  const rulesBySelector = new Map<string, SourceStyleRule[]>();

  try {
    const root = parse(input);
    root.each((node) => {
      if (node.type !== 'rule') return;
      const rule = node as Rule;
      const sourceRule: SourceStyleRule = {
        ruleBlockText: rule.toString().trim(),
        declarations: collectDeclarations(rule),
      };
      const key = selectorKey(rule.selector);
      const rules = rulesBySelector.get(key) ?? [];
      rules.push(sourceRule);
      rulesBySelector.set(key, rules);
    });
  } catch {
    // CSSOM 对部分异常 CSS 更宽容；源码解析失败时仅失去原文透传能力
  }

  return {
    take(selector: string) {
      return rulesBySelector.get(selectorKey(selector))?.shift();
    },
  };
}

/**
 * 样式规则块能否被安全拆成
 * @example '.a { color: var(--c) }' → true（longhand 可安全键值化）
 * @example '.a { background: linear-gradient(var(--c), blue) }' → false（shorthand 展开可能丢失 var()）
 * @example 源码含 var()，但 CSSOM 取回后 var() 已消失 → false
 */
export function canSafelySplitDeclarations(sourceRule: SourceStyleRule, style: CSSStyleDeclaration): boolean {
  return sourceRule.declarations.every((declaration) => {
    if (!CSS_VAR_FUNCTION_REGEX.test(declaration.value)) return true;
    const prop = declaration.prop.toLowerCase();
    return (
      !CSS_SHORTHAND_PROPERTIES.has(prop) &&
      CSS_VAR_FUNCTION_REGEX.test(style.getPropertyValue(declaration.prop))
    );
  });
}

/**
 * 收集规则块中的原始声明
 * @example '.a { color: red; margin: 0; }' →
 * [{ prop: 'color', value: 'red' }, { prop: 'margin', value: '0' }]
 */
function collectDeclarations(rule: Rule): SourceStyleDeclaration[] {
  return (rule.nodes ?? [])
    .filter((node): node is Declaration => node.type === 'decl')
    .map((node) => ({ prop: node.prop, value: node.value }));
}

/**
 * 选择器匹配 key（忽略格式化空白差异）
 * @example selectorKey('.a > .b') → '.a>.b'
 * @example selectorKey('.a,  .b') → '.a,.b'
 * @example selectorKey(' .a   .b:hover ') → '.a .b:hover'
 */
function selectorKey(selector: string): string {
  return selector.trim().replace(/\s*([>+~,])\s*/g, '$1').replace(/\s+/g, ' ');
}
