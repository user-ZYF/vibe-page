import { useCodeSanitizer } from '@/hooks/useCodeSanitizer';
import type { CanvasRootElement, CanvasStorageData } from '@/types/canvas';
import { buildParsedCanvas, type ParsedCanvasData } from '@/utils/canvas/code-parser';
import { parseHtmlDocument } from '@/utils/canvas/html-parser';

/** HTML 文件导入和代码编辑共用的解析入口。 */
export function useCodeParser() {
  const { sanitizeStyleRules } = useCodeSanitizer();

  /**
   * 将 HTML + CSS 代码解析为画布数据
   * @param html HTML 字符串
   * @param css CSS 字符串
   * @param rootId 当前画布根元素 id，作为 body 标签未声明合法 id 时的回退值
   * @returns 画布元素列表、全局样式规则与根元素属性补丁
   */
  function parseCodeToCanvas(html: string, css: string, rootId?: string): ParsedCanvasData {
    // 解析 HTML 并构建元素树（buildElement 会合并行内 style 到最后一条同名 #id 规则，或为新元素创建 #id 规则）
    const document = parseHtmlDocument(html);
    const rules = sanitizeStyleRules(css, document.styleBlocks);
    return buildParsedCanvas(document, rules, rootId);
  }

  /** 根据代码解析结果创建画布数据（body 标签声明的 id/class 会覆盖当前根元素对应属性） */
  function parseCanvasData(html: string, css: string, currentRoot: CanvasRootElement): CanvasStorageData {
    /** 解析得到的元素、样式规则和根元素补丁 */
    const parsed = parseCodeToCanvas(html, css, currentRoot.id);
    /** 应用解析结果后的根元素 */
    const root: CanvasRootElement = {
      ...currentRoot,
      ...parsed.rootPatch,
      children: parsed.children,
    };
    /** 应用根元素补丁后的完整画布数据 */
    return { root, styleRules: parsed.styleRules };
  }

  return { parseCodeToCanvas, parseCanvasData };
}
