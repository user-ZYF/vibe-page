/** 允许的 dataURL 的 MIME 前缀 */
export const SAFE_DATA_MIME_PREFIXES = ['data:image/', 'data:audio/', 'data:video/', 'data:font/'];

/** URL 协议白名单（dataURL单独处理，不在白名单范围中） */
export const SAFE_URL_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:']);

/** URL 类属性（取值需经协议白名单校验） */
export const URL_ATTRIBUTES = new Set([
  'href',
  'src',
  'action',
  'formaction',
  'poster',
  'cite',
  'background',
  'longdesc',
  'xlink:href',
  'xml:base',
]);

/** 导航类 URL 属性 */
export const NAVIGATION_URL_ATTRIBUTES = new Set(['href', 'action', 'formaction', 'xlink:href']);

/** 多 URL 列表属性 */
export const MULTI_URL_ATTRIBUTES = new Set(['srcset', 'imagesrcset']);

/** 空格分隔多 URL 属性 */
export const SPACE_URL_ATTRIBUTES = new Set(['ping']);

/** 取值为 CSS 值的表现属性（SVG 表现属性值可含 url()，按 style 属性同策略净化值内地址） */
export const CSS_URL_VALUE_ATTRIBUTES = new Set([
  'fill',
  'stroke',
  'filter',
  'clip-path',
  'mask',
  'marker',
  'marker-start',
  'marker-mid',
  'marker-end',
  'cursor',
]);

/** CSS 转义序列 */
export const CSS_ESCAPE_REGEX = /\\([0-9a-fA-F]{1,6})(?:\r\n|[ \t\n\f\r])?|\\(\r\n|[\s\S])/g;

/** 已闭合的 CSS 注释 */
export const CSS_COMMENT_REGEX = /\/\*[\s\S]*?\*\//g;

/** url() 函数（捕获组1/2/3分别为双引号、单引号、无引号形式的地址） */
export const CSS_URL_FUNCTION_REGEX = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]+))\s*\)/gi;

/** CSS 转义解码后需回写为 6 位 hex 转义的码点（" ' \ <） */
export const CSS_RE_ESCAPE_CODE_POINTS = new Set([0x22, 0x27, 0x3c, 0x5c]);

/** on* 事件属性名（匹配示例：onclick、onload、ONERROR；不带 g 标记，供 .test() 使用） */
export const EVENT_ATTR_NAME_REGEX = /^on/i;

/** 顶层导航时可执行脚本的 data: MIME 前缀（SVG 可内嵌 <script>，故单独拦截） */
export const DANGEROUS_DATA_MIME_PREFIX = 'data:image/svg';

/** 渐变背景合法取值（仅允许渐变函数与 var() 引用） */
export const GRADIENT_VALUE_REGEX = /^(?:(?:-webkit-)?(?:repeating-)?(?:linear|radial|conic)-gradient|var)\s*\(/i;

/** CSS <image> 取值中会发起请求或执行脚本的函数名 */
export const CSS_REQUESTING_FUNCTION_REGEX = /\b(?:url|image|image-set|cross-fade|element|paint)\s*\(/i;

/** 空白分隔符（ping 等空格分隔多 URL 属性值的拆分） */
export const SPACE_SEPARATOR_REGEX = /\s+/;

/** 特殊的 SVG 动画取值属性（分号分隔取值中可能夹带 javascript: 等危险协议） */
export const SVG_ANIMATION_VALUE_ATTRIBUTES = new Set(['to', 'from', 'by', 'values']);

/** 写入 url("...") 的地址中禁止出现的字符 */
export const CSS_URL_ADDRESS_FORBIDDEN_REGEX = /[\s"'()<>\\]/;
