import { createEmptyCanvasData } from '@/store/modules/canvas';
import { createCanvasDataFromParsed, parseCodeToCanvas } from '@/utils/canvas/code-parser';
import type { CanvasStorageData } from '@/types/canvas';

/** HTML 文件扩展名匹配规则 */
const HTML_FILE_EXTENSION_REGEX = /\.html?$/i;
/** 导入画布的默认标题 */
const DEFAULT_IMPORT_TITLE = '未命名画布';
/** 服务端画布标题最大长度 */
const CANVAS_TITLE_MAX_LENGTH = 100;

/** 是否为 HTML 文件 */
export function isHtmlFileName(fileName: string): boolean {
  return HTML_FILE_EXTENSION_REGEX.test(fileName);
}

/** 使用文件名作为画布名 */
export function resolveCanvasTitleFromFileName(fileName: string): string {
  const title = fileName.replace(HTML_FILE_EXTENSION_REGEX, '').trim();
  return (title || DEFAULT_IMPORT_TITLE).slice(0, CANVAS_TITLE_MAX_LENGTH);
}

/** 解析html代码为画布数据 */
export function createCanvasDataFromHtml(html: string): CanvasStorageData {
  const emptyData = createEmptyCanvasData();
  /** 解析得到的元素、样式规则和根元素补丁 */
  const parsedData = parseCodeToCanvas(html, '', emptyData.root.id);
  /** 应用根元素补丁后的完整画布数据 */
  const canvasData = createCanvasDataFromParsed(parsedData, emptyData.root);
  return canvasData;
}
