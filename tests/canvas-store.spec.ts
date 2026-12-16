import { describe, expect, it } from 'vitest';
import { createEmptyCanvasData } from '@/store/modules/canvas';
import { generateCss } from '@/utils/canvas/code-generator';
import { StyleRuleTypeEnum } from '@/constants/style';

describe('createEmptyCanvasData', () => {
  it('新建画布包含默认样式规则', () => {
    const data = createEmptyCanvasData();

    const styleRules = data.styleRules ?? [];

    expect(styleRules[0]).toMatchObject({ type: StyleRuleTypeEnum.RAW, selector: '*' });
    expect(styleRules[1]).toMatchObject({ type: StyleRuleTypeEnum.RAW, selector: 'body' });
    const css = generateCss(styleRules);
    expect(css).toContain('box-sizing: border-box');
    expect(css).toContain('margin-top: 0px');
  });
});
