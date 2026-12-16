import { type Ref } from 'vue';
import type { CanvasRootElement, ParsedCssRule } from '@/types/canvas';
import { generateCode } from '@/utils/canvas/code-generator';

/**
 * 代码生成 composable
 * 仅在调用 `generate` 时根据当前画布状态生成代码快照，不随画布变化自动重新计算
 */
export function useCodeGenerator(
  root: Readonly<Ref<CanvasRootElement>>,
  styleRules: Readonly<Ref<ParsedCssRule[]>>,
) {
  /** 生成当前画布的 HTML、CSS 代码快照 */
  function generate() {
    return generateCode(root.value, styleRules.value);
  }

  return {
    generate,
  };
}
