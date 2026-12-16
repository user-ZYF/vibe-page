import { describe, it, expect } from 'vitest';
import { buildRuleString, parseCss } from '@/utils/canvas/css-parser';
import { StyleRuleTypeEnum } from '@/constants/style';

describe('parseCss', () => {
  it('解析简单规则为选择器与声明', () => {
    const rules = parseCss('.a { color: red; }');
    expect(rules).toHaveLength(1);
    expect(rules[0].type).toBe(StyleRuleTypeEnum.EDITABLE);
    expect(rules[0].selector).toBe('.a');
    expect(rules[0].style.color).toBe('red');
  });

  it('非法声明被丢弃', () => {
    const rules = parseCss('.a { color: bad-value!; }');
    expect(rules[0].style.color ?? '').toBe('');
  });

  it('important 标记保留在值中', () => {
    const rules = parseCss('.a { color: red !important; }');
    expect(rules[0].style.color).toContain('important');
  });

  it('复杂选择器以完整规则块透传', () => {
    const rules = parseCss('.a .b { color: red; }');
    expect(rules[0].type).toBe(StyleRuleTypeEnum.RAW);
    expect(rules[0].selector).toBe('.a .b');
    expect(rules[0].style).toEqual({});
    expect(rules[0].ruleBlockText).toBe('.a .b { color: red; }');
  });

  it('at-rule 以完整文本透传', () => {
    const rules = parseCss('@media (min-width: 1px) { .a { color: red; } }');
    expect(rules[0].type).toBe(StyleRuleTypeEnum.AT_RULE);
    expect(rules[0].ruleBlockText).toContain('@media');
    expect(rules[0].selector).toBe('');
  });

  it('包含 var() 的简写规则以完整文本透传，避免 CSSOM 展开丢失简写值', () => {
    const rules = parseCss('.a { background: linear-gradient(90deg, var(--pink), blue); background-size: 300% 100%; color: transparent; }');
    expect(rules[0].selector).toBe('.a');
    expect(rules[0].ruleBlockText).toContain('linear-gradient(90deg, var(--pink), blue)');
    expect(rules[0].ruleBlockText).toContain('background-size: 300% 100%');
  });

  it('包含 var() 的普通 longhand 声明仍按声明键值对解析', () => {
    const rules = parseCss('.a { color: var(--color); }');
    expect(rules[0].type).toBe(StyleRuleTypeEnum.EDITABLE);
    expect(rules[0].selector).toBe('.a');
    expect(rules[0].style.color).toBe('var(--color)');
  });

  it('跳过顶层 at-rule 后仍能匹配后续规则的原文', () => {
    const rules = parseCss('@media (min-width: 1px) { .x { color: red; } } .a { background: linear-gradient(var(--color), blue); }');
    const rule = rules.find((item) => item.ruleBlockText?.includes('linear-gradient'));
    expect(rule?.ruleBlockText).toContain('.a');
  });


  it('@import 规则被剔除，不进入解析结果', () => {
    const rules = parseCss('@import "https://a.com/x.css"; .a { color: red; }');
    expect(rules).toHaveLength(1);
    expect(rules[0].selector).toBe('.a');
  });
});

describe('buildRuleString', () => {
  it('按规则类型而非 ruleBlockText 是否存在决定输出', () => {
    expect(buildRuleString({
      type: StyleRuleTypeEnum.EDITABLE,
      selector: '.a',
      style: { color: 'red' },
      ruleBlockText: '.x { color: blue; }',
    })).toBe('.a {\n  color: red;\n}');
  });
});
