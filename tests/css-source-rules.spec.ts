import { describe, expect, it } from 'vitest';
import { indexSourceStyleRules, canSafelySplitDeclarations, type SourceStyleRule } from '@/utils/canvas/css-source-rules';

describe('indexSourceStyleRules', () => {
  it('按选择器顺序取回顶层普通规则块', () => {
    const index = indexSourceStyleRules('.a { color: red; } .a { color: blue; } @media x { .b { color: red; } }');

    expect(index.take('.a')?.ruleBlockText).toBe('.a { color: red; }');
    expect(index.take('.a')?.ruleBlockText).toBe('.a { color: blue; }');
    expect(index.take('.a')).toBeUndefined();
    expect(index.take('.b')).toBeUndefined();
  });

  it('匹配时忽略选择器格式化空白差异', () => {
    const index = indexSourceStyleRules('.a>.b, .c { color: red; }');
    expect(index.take('.a > .b,.c')?.ruleBlockText).toBe('.a>.b, .c { color: red; }');
  });
});

describe('canSafelySplitDeclarations', () => {
  function createSourceRule(prop: string, value: string): SourceStyleRule {
    return {
      ruleBlockText: '',
      declarations: [{ prop, value }],
    };
  }

  it('var() 出现在简写属性时不能安全拆分', () => {
    const style = document.createElement('div').style;

    expect(canSafelySplitDeclarations(createSourceRule('background', 'var(--bg)'), style)).toBe(false);
  });

  it('var() 出现在可安全序列化的 longhand 时可拆成声明键值对', () => {
    const style = document.createElement('div').style;
    style.setProperty('color', 'var(--color)');

    expect(canSafelySplitDeclarations(createSourceRule('color', 'var(--color)'), style)).toBe(true);
  });
});
