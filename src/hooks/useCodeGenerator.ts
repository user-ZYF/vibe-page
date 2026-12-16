import { type Ref } from 'vue';
import type { CanvasRootElement, ParsedCssRule } from '@/types/canvas';
import { generateHtml, generateCss } from '@/utils/canvas/code-generator';

/**
 * 代码生成 composable
 */
export function useCodeGenerator(
  root: Readonly<Ref<CanvasRootElement>>,
  styleRules: Readonly<Ref<ParsedCssRule[]>>,
) {
  /** 生成当前画布的 HTML、CSS 代码快照 */
  function generate() {
    return {
      html: generateHtml(root.value),
      css: generateCss(styleRules.value),
    };
  }

  return {
    generate,
  };
}
