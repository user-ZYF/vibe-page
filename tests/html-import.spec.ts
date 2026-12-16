import { describe, expect, it } from 'vitest';
import { CanvasElementTypeEnum } from '@/constants/canvas';
import { StyleRuleTypeEnum } from '@/constants/style';
import { createCanvasDataFromHtml, isHtmlFileName, resolveCanvasTitleFromFileName } from '@/utils/canvas/html-import';

describe('isHtmlFileName', () => {
  it('识别 html 与 htm 文件扩展名且忽略大小写', () => {
    expect(isHtmlFileName('index.html')).toBe(true);
    expect(isHtmlFileName('index.htm')).toBe(true);
    expect(isHtmlFileName('INDEX.HTML')).toBe(true);
  });

  it('拒绝非 HTML 文件扩展名', () => {
    expect(isHtmlFileName('index.xhtml')).toBe(false);
    expect(isHtmlFileName('index.txt')).toBe(false);
    expect(isHtmlFileName('html')).toBe(false);
  });
});

describe('resolveCanvasTitleFromFileName', () => {
  it('去除 HTML 扩展名作为画布标题', () => {
    expect(resolveCanvasTitleFromFileName('活动页.html')).toBe('活动页');
    expect(resolveCanvasTitleFromFileName('landing-page.htm')).toBe('landing-page');
  });

  it('空标题回退为默认标题', () => {
    expect(resolveCanvasTitleFromFileName('.html')).toBe('未命名画布');
  });

  it('标题长度限制为服务端支持的 100 字符', () => {
    expect(resolveCanvasTitleFromFileName(`${'标'.repeat(120)}.html`)).toHaveLength(100);
  });
});

describe('createCanvasDataFromHtml', () => {
  it('解析完整 HTML 文件并识别 style 标签中的 CSS', () => {
    const data = createCanvasDataFromHtml(`
      <!doctype html>
      <html>
        <head>
          <style>.hero { color: red; }</style>
        </head>
        <body id="home" class="page">
          <div class="hero"><p>文本</p></div>
        </body>
      </html>
    `);

    expect(data.root.id).toBe('home');
    expect(data.root.classes.map((item) => item.name)).toEqual(['page']);
    expect(data.root.children).toHaveLength(1);
    expect(data.root.children[0].type).toBe(CanvasElementTypeEnum.DIV);

    const heroRule = data.styleRules?.find((rule) => rule.selector === '.hero');
    expect(heroRule?.type).toBe(StyleRuleTypeEnum.EDITABLE);
    expect(heroRule?.style.color).toBe('red');
  });

  it('HTML 片段缺少 body 信息时保留新建画布根元素', () => {
    const data = createCanvasDataFromHtml('<h1>标题</h1>');

    expect(data.root.id).toBeTruthy();
    expect(data.root.children).toHaveLength(1);
    expect(data.root.children[0].type).toBe(CanvasElementTypeEnum.HEADING);
  });

  it('导入 HTML 不自动补新建画布默认样式规则', () => {
    const data = createCanvasDataFromHtml('<div></div>');
    const selectors = data.styleRules?.map((rule) => rule.selector) ?? [];

    expect(selectors).not.toContain('*');
    expect(selectors).not.toContain('body');
  });
});
