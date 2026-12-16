import { describe, expect, it } from 'vitest';
import { CanvasElementTypeEnum } from '@/constants/canvas';
import { useCodeSanitizer } from '@/hooks/useCodeSanitizer';
import { parseHtml } from '@/utils/canvas/html-parser';

describe('useCodeSanitizer', () => {
  const { sanitizeElement, sanitizeStyleMap, sanitizeStyleRules } = useCodeSanitizer();

  it('保留布尔属性和额外属性，不透传画布托管属性', () => {
    const [input] = parseHtml('<input disabled required data-name="title" draggable="true">');
    const result = sanitizeElement(input, CanvasElementTypeEnum.INPUT);

    expect(result?.attrs).toMatchObject({ disabled: '', required: '' });
    expect(result?.extraAttrs).toEqual({ 'data-name': 'title' });
  });

  it('已消费的资源属性和额外属性使用相同的地址校验', () => {
    const [video] = parseHtml('<video src="file:///a.mp4" poster="file:///a.png" title="demo"></video>');
    const result = sanitizeElement(video, CanvasElementTypeEnum.VIDEO);

    expect(result?.attrs).toEqual({ title: 'demo' });
    expect(result?.extraAttrs).toEqual({ title: 'demo' });
  });

  it('行内样式、独立 CSS 和内嵌样式统一净化并保留规则顺序', () => {
    const style = { 'background-image': 'url("file:///a.png")' };
    sanitizeStyleMap(style);
    const rules = sanitizeStyleRules('.first { background-image: url("file:///a.png"); }', [
      { css: '.second { background-image: url("file:///a.png"); }', media: '' },
    ]);

    expect(style['background-image']).toBe('url()');
    expect(rules.map((rule) => rule.selector)).toEqual(['.first', '.second']);
    expect(rules.map((rule) => rule.style['background-image'])).toEqual(['url()', 'url()']);
  });
});
