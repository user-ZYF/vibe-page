import { useCodeSanitizer } from '@/hooks/useCodeSanitizer';
import type { CanvasRootElement, CanvasStorageData } from '@/types/canvas';
import { buildParsedCanvas } from '@/utils/canvas/code-parser';
import { parseHtmlDocument } from '@/utils/canvas/html-parser';

/** HTML 文件导入和代码编辑共用的解析入口 */
export function useCodeParser() {
  const { sanitizeStyleRules } = useCodeSanitizer();

  /** 根据代码解析结果创建画布数据 */
  function parseCanvasData(html: string, css: string, currentRoot: CanvasRootElement): CanvasStorageData {
    // 解析 HTML 并构建元素树
    const document = parseHtmlDocument(html);
    const rules = sanitizeStyleRules(css, document.styleBlocks);
    // 解析得到的元素、样式规则和根元素补丁
    const parsed = buildParsedCanvas(document, rules, currentRoot.id);
    // 应用解析结果后的根元素
    const root: CanvasRootElement = {
      ...currentRoot,
      ...parsed.rootPatch,
      children: parsed.children,
    };
    // 应用根元素补丁后的完整画布数据
    return { root, styleRules: parsed.styleRules };
  }

  return { parseCanvasData };
}
