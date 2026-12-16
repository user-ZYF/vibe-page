import tokenize from 'postcss/lib/tokenize';
import valueParser from 'postcss-value-parser';
import {
  SAFE_DATA_MIME_PREFIXES,
  SAFE_URL_PROTOCOLS,
  URL_ATTRIBUTES,
  NAVIGATION_URL_ATTRIBUTES,
  MULTI_URL_ATTRIBUTES,
  SPACE_URL_ATTRIBUTES,
  CSS_URL_VALUE_ATTRIBUTES,
  SVG_ANIMATION_VALUE_ATTRIBUTES,
  CSS_ESCAPE_REGEX,
  CSS_COMMENT_REGEX,
  CSS_URL_FUNCTION_REGEX,
  CSS_RE_ESCAPE_CODE_POINTS,
  EVENT_ATTR_NAME_REGEX,
  DANGEROUS_DATA_MIME_PREFIX,
  SPACE_SEPARATOR_REGEX,
} from '@/constants/sanitize';
import {
  ATTR_NAME_REGEX,
  BLOCKED_TAGS,
  CANVAS_MANAGED_ATTRIBUTES,
  GENERAL_FALLBACK_TAG_NAME,
  RAW_TEXT_ELEMENTS,
  TAG_NAME_REGEX,
} from '@/constants/html';
import { parseSrcset, stringifySrcset } from 'srcset';

/** 判断字符串是否为合法 HTML 标签名 */
export function isValidTagName(tagName: string): boolean {
  return TAG_NAME_REGEX.test(tagName);
}

/** 判断标签名是否允许出现在画布（大小写不敏感，统一按小写判定；危险标签与原始文本标签不允许） */
export function isAllowedTagName(tagName: string): boolean {
  const tag = tagName.toLowerCase();
  return isValidTagName(tag) && !BLOCKED_TAGS.has(tag) && !RAW_TEXT_ELEMENTS.has(tag);
}

/** 解析可用于渲染/生成的标签名：不允许的标签名回退为通用兜底标签，返回值一律为小写 */
export function resolveSafeTagName(tagName: string): string {
  const tag = tagName.toLowerCase();
  return isAllowedTagName(tag) ? tag : GENERAL_FALLBACK_TAG_NAME;
}

/** 导入和通用元素渲染共用的属性过滤，保留空字符串形式的布尔属性。 */
export function sanitizeAttributes(attributes: Record<string, string>): Record<string, string> {
  const result: Record<string, string> = {};
  Object.entries(attributes).forEach(([name, value]) => {
    if (CANVAS_MANAGED_ATTRIBUTES.has(name.toLowerCase())) return;
    const safeValue = sanitizeAttributeValue(name, value);
    if (safeValue !== null) result[name] = safeValue;
  });
  return result;
}

/** 解析 URL，解析失败返回 null */
function parseUrl(url: string): URL | null {
  try {
    return new URL(url, location.origin);
  } catch {
    return null;
  }
}

/**
 * 判断 URL 是否使用安全协议
 * @example isSafeUrl('https://a.com/x.png') → true
 * @example isSafeUrl('./a.png') → true
 * @example isSafeUrl('data:image/png;base64,AAAA') → true
 * @example isSafeUrl('javascript:alert(1)') → false
 * @example isSafeUrl('java\tscript:alert(1)') → false（规范化后等价 javascript:）
 * @example isSafeUrl('data:text/html,<h1>x</h1>') → false
 */
export function isSafeUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  const parsed = parseUrl(trimmed);
  if (!parsed) return false;
  // data: 地址仅放行 SAFE_DATA_MIME_PREFIXES 中的媒体资源 MIME 前缀（href 已规范化，混淆写法不可绕过）
  if (parsed.protocol === 'data:') {
    return SAFE_DATA_MIME_PREFIXES.some((prefix) => parsed.href.toLowerCase().startsWith(prefix));
  }
  // about:blank 为合法空白页
  if (parsed.protocol === 'about:') return parsed.href.toLowerCase() === 'about:blank';
  return SAFE_URL_PROTOCOLS.has(parsed.protocol);
}

/**
 * 净化 URL，不安全时返回空字符串
 * @example sanitizeUrl('  https://a.com/x.png  ') → 'https://a.com/x.png'
 * @example sanitizeUrl('javascript:alert(1)') → ''
 */
export function sanitizeUrl(url: string): string {
  return isSafeUrl(url) ? url.trim() : '';
}

/**
 * 净化导航类 URL，不安全返回空字符串（额外拦截 data:）
 * @example sanitizeNavigationUrl('https://a.com') → 'https://a.com'
 * @example sanitizeNavigationUrl('data:image/png;base64,AA') → ''（导航语境 data: 一律不放行）
 */
export function sanitizeNavigationUrl(url: string): string {
  const safe = sanitizeUrl(url);
  // data: 判定在规范化后的 protocol 上进行：da\tta: 等混淆写法经 new URL 解析后与字面 data: 等价
  return safe && parseUrl(safe)?.protocol !== 'data:' ? safe : '';
}

/**
 * 解码 CSS 转义序列
 * @example decodeCssEscapes('u\\72l(x)') → 'url(x)'
 * @example decodeCssEscapes('u\\5c 72l(x)') → 'u\\00005c72l(x)'（反斜杠回写为定长转义，防二次分词重组）
 * @example decodeCssEscapes('"a\\22b"') → '"a\\000022b"'（引号回写为定长转义，不破坏字符串边界）
 */
function decodeCssEscapes(value: string): string {
  return value.replace(CSS_ESCAPE_REGEX, (raw, hex: string | undefined, ch: string | undefined) => {
    if (hex !== undefined) {
      const cp = parseInt(hex, 16);
      // NULL、越界、代理对码点按规范统一回退为 U+FFFD（fromCodePoint 会输出孤立代理对字符）
      if (cp === 0 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) return String.fromCodePoint(0xfffd);
      if (CSS_RE_ESCAPE_CODE_POINTS.has(cp)) return `\\${cp.toString(16).padStart(6, '0')}`;
      return String.fromCodePoint(cp);
    }
    const c = ch ?? '';
    if (c === '"' || c === "'" || c === '\\') return raw;
    // 反斜杠换行为续行符，直接移除
    if (c === '\r\n' || c === '\n' || c === '\r' || c === '\f') return '';
    return c;
  });
}

/**
 * 扫描字符串字面量与未闭合注释的区间
 * @example scanLiteralRanges('"url(x)" url(y)') → [[0, 9]]（字符串区间）
 * @example scanLiteralRanges('a/*x') → [[1, 4]]（未闭合注释至末尾）
 */
function scanLiteralRanges(value: string): [number, number][] {
  const ranges: [number, number][] = [];
  let i = 0;
  while (i < value.length) {
    const c = value[i];
    if (c === '"' || c === "'") {
      const start = i++;
      while (i < value.length) {
        if (value[i] === '\\') {
          i += 2;
          continue;
        }
        if (value[i++] === c) break;
      }
      ranges.push([start, i]);
    } else if (c === '/' && value[i + 1] === '*') {
      const end = value.indexOf('*/', i + 2);
      if (end === -1) {
        ranges.push([i, value.length]);
        break;
      }
      i = end + 2;
    } else if (c === '\\') {
      // 字符串外的转义对整体跳过：\' 是字面字符，其引号不构成字符串边界
      i += 2;
    } else {
      i++;
    }
  }
  return ranges;
}

/**
 * 去除 URL 中的 CSS 注释与首尾空白
 * @example extractCssUrl(' a.png ') → 'a.png'
 * @example extractCssUrl('jav/*x*\/ascript:x') → 'javascript:x'
 */
function extractCssUrl(url: string): string {
  return url.replace(CSS_COMMENT_REGEX, '').trim();
}

/** 以字符串参数承载 URL 的 CSS 函数（image-set/src/image 等，含 -webkit- 前缀变体） */
const CSS_URL_STRING_FUNCTIONS = new Set(['image-set', '-webkit-image-set', 'image', 'src']);

/** 承载字符串形式 URL 的 at-keyword（@import/@namespace 首个字符串参数为地址） */
const CSS_URL_AT_KEYWORDS = /^@(import|namespace)$/i;

/** 提取 url() 函数节点的地址文本 */
function extractUrlNodeAddress(node: valueParser.FunctionNode): string {
  const only = node.nodes.length === 1 ? node.nodes[0] : undefined;
  if (only?.type === 'string') return extractCssUrl(only.value);
  // word 与 string 混杂等非法形态按裸地址整体校验：混杂内容无法构成安全 URL 时清空
  return extractCssUrl(valueParser.stringify(node.nodes));
}

/** url() 地址不安全时清空为空 url() */
function sanitizeUrlFunction(node: valueParser.FunctionNode) {
  if (!isSafeUrl(extractUrlNodeAddress(node))) {
    node.nodes = [];
    node.value = 'url';
  }
}

/** 递归净化值解析树中的 URL 引用 */
function sanitizeValueNodes(nodes: valueParser.Node[]) {
  nodes.forEach((node, i) => {
    if (node.type === 'function') {
      const fnName = node.value.toLowerCase();
      if (fnName === 'url') sanitizeUrlFunction(node);
      else if (CSS_URL_STRING_FUNCTIONS.has(fnName)) {
        node.nodes.forEach((child) => {
          if (child.type === 'string' && !isSafeUrl(extractCssUrl(child.value))) {
            child.value = '';
            child.quote = '"';
          }
        });
      }
      sanitizeValueNodes(node.nodes);
      return;
    }
    if (node.type !== 'word') return;

    // at-keyword 字符串参数校验：下一个非空白/注释兄弟节点为字符串时按 URL 处理
    if (CSS_URL_AT_KEYWORDS.test(node.value)) {
      const nextIndex = nodes.findIndex(
        (sibling, j) => j > i && sibling.type !== 'space' && sibling.type !== 'comment',
      );
      const next = nextIndex === -1 ? undefined : nodes[nextIndex];
      if (next?.type === 'string' && !isSafeUrl(extractCssUrl(next.value))) {
        next.value = '';
        next.quote = '"';
        // 间隔仅为注释时补一个空格：注释删除后 at-keyword 与字符串会粘连
        if (nodes.slice(i + 1, nextIndex).every((sibling) => sibling.type === 'comment')) {
          nodes.splice(nextIndex, 0, { type: 'space', value: ' ', sourceIndex: 0, sourceEndIndex: 0 });
        }
      }
      return;
    }

    // url 函数名被注释切断（u + 注释 + rl(x)）或与括号间隔注释（url + 注释 + (x)）：
    // 仅 word 与其后函数节点之间全是注释（无真实空白）时才拼接判定，命中 url 按 url() 参数净化
    if (/^[a-zA-Z]+$/.test(node.value)) {
      const next = nodes.slice(i + 1).find((sibling) => sibling.type !== 'comment');
      if (next?.type === 'function' && (node.value + next.value).toLowerCase() === 'url') {
        // 不安全时清空 word 与函数参数，函数名归一为 url：两个节点合并输出空 url()
        if (!isSafeUrl(extractUrlNodeAddress(next))) {
          node.value = '';
          next.value = 'url';
          next.nodes = [];
        }
      }
    }
  });
  // 检查完成后剔除注释节点：注释是浏览器分词中的标识边界，删除不影响已完成的判定
  for (let i = nodes.length - 1; i >= 0; i--) {
    if (nodes[i].type === 'comment') nodes.splice(i, 1);
  }
}

/**
 * 净化 CSS 值中不安全的 URL 引用
 * @example sanitizeCssUrl('url("a.png")') → 'url("a.png")'
 * @example sanitizeCssUrl('url("javascript:x")') → 'url()'
 * @example sanitizeCssUrl('@import "javascript:x"') → '@import ""'
 * @example sanitizeCssUrl('image-set("javascript:x" 1x)') → 'image-set("" 1x)'
 * @example sanitizeCssUrl('content:"url(javascript:x)"') → 'content:"url(javascript:x)"'（字符串内文本不改写）
 */
export function sanitizeCssUrl(cssValue: string): string {
  if (!cssValue) return cssValue;
  const parsed = valueParser(decodeCssEscapes(cssValue));
  sanitizeValueNodes(parsed.nodes);
  return valueParser.stringify(parsed.nodes);
}

/** 收集 CSS 文本中 @import 规则的原文区间（含结尾分号） */
function findImportRanges(value: string): [number, number][] {
  const ranges: [number, number][] = [];
  // 只需 { css } 最小输入；error 回调在未闭合字符串/括号等畸形语法时被调用，
  // 抛错终止分词并返回已收集区间（未闭合字符串吞掉其后全部内容，不可能再构成 @import）
  const tokenizer = tokenize({
    css: value,
    error: () => {
      throw new Error('css tokenize error');
    },
  });
  let pendingStart = -1;
  try {
    let token = tokenizer.nextToken();
    while (token !== undefined) {
      if (token[0] === 'at-word') {
        let name = token[1].slice(1);
        const start = token[2] ?? 0;
        let nameEnd = token[3] ?? token[2] ?? 0;
        // at-keyword 名中的转义会被分词器切成后续 word token（@im + \70 + ort）；
        // 仅偏移相邻（无注释/空白间隔）时拼接：@im + 注释 + ort 本就不构成 @import
        let next = tokenizer.nextToken();
        while (next !== undefined && next[0] === 'word' && next[2] === nameEnd + 1) {
          name += next[1];
          nameEnd = next[3] ?? nameEnd;
          next = tokenizer.nextToken();
        }
        token = next;
        if (decodeCssEscapes(name).toLowerCase() !== 'import') continue;
        pendingStart = start;
        let end = nameEnd + 1;
        // 消费规则体至分号或文件尾
        while (token !== undefined) {
          if (token[0] === '{') break;
          end = (token[3] ?? token[2] ?? end) + 1;
          if (token[0] === ';') break;
          token = tokenizer.nextToken();
        }
        ranges.push([pendingStart, end]);
        pendingStart = -1;
        continue;
      }
      token = tokenizer.nextToken();
    }
  } catch {
    // 分词中断：@import 已开始未收尾时保守剔除至文件尾（其后内容多为未闭合字符串的一部分）
    if (pendingStart !== -1) ranges.push([pendingStart, value.length]);
  }
  return ranges;
}

/**
 * 剔除 CSS 文本中的 @import 规则
 * @example stripCssImports('@import "a.css"; .a{}') → ' .a{}'
 * @example stripCssImports('@im\\70 ort url(a.css)') → ''
 * @example stripCssImports('content:"@import x"') → 'content:"@import x"'
 */
export function stripCssImports(input: string): string {
  if (!input.includes('@')) return input;
  const ranges = findImportRanges(input);
  if (!ranges.length) return input;

  let result = '';
  let pos = 0;
  for (const [start, end] of ranges) {
    result += input.slice(pos, start);
    pos = end;
  }
  return result + input.slice(pos);
}

/** 判断序列化后的 CSS 文本是否仍含危险协议 url() */
function hasDangerousSerializedUrl(cssText: string): boolean {
  const literalRanges = scanLiteralRanges(cssText);
  let dangerous = false;
  cssText.replace(
    CSS_URL_FUNCTION_REGEX,
    (match, dq: string | undefined, sq: string | undefined, bare: string | undefined, offset: number) => {
      if (literalRanges.some(([start, end]) => offset >= start && offset < end)) return match;
      const url = extractCssUrl(dq ?? sq ?? bare ?? '');
      if (url && !isSafeUrl(url)) dangerous = true;
      return match;
    },
  );
  return dangerous;
}

/**
 * CSS文本是否含危险内容（危险协议 url()、@import、非法语法）
 * @example isDangerousCssRuleText('.a{background:url(javascript:x)}') → true
 * @example isDangerousCssRuleText('.a{color:red}') → false
 */
export function isDangerousCssRuleText(cssText: string): boolean {
  if (typeof CSSStyleSheet === 'undefined' || !cssText.trim()) return false;
  // @import 先用 tokenize 独立扫描：replaceSync 在规范实现中抛错，另有实现（如测试环境）静默丢弃；
  // at-word 名在 findImportRanges 内部解码比对，@im\70 ort 等转义写法不可绕过
  if (findImportRanges(cssText).length > 0) return true;
  const sheet = new CSSStyleSheet();
  try {
    sheet.replaceSync(cssText);
  } catch {
    return true;
  }
  return Array.from(sheet.cssRules).some(
    (rule) => rule.type === CSSRule.IMPORT_RULE || hasDangerousSerializedUrl(rule.cssText),
  );
}

/**
 * 转义文本中的【<】
 * @example escapeCssLt('"</style>"') → '"\\00003c/style>"'
 */
export function escapeCssLt(value: string): string {
  return value.replace(/</g, '\\00003c');
}

/**
 * 判断 CSS 声明值中是否含可逃逸声明上下文的字符
 * @example hasCssDeclarationInjection('url("a;b")') → false
 * @example hasCssDeclarationInjection('red;}*{display:none') → true
 * @example hasCssDeclarationInjection('"a;b"') → false
 */
function hasCssDeclarationInjection(value: string): boolean {
  const checkNodes = (nodes: valueParser.Node[], topLevel: boolean): boolean =>
    nodes.some((node) => {
      if (node.type === 'function') {
        return node.unclosed === true || checkNodes(node.nodes, false);
      }
      if (node.type === 'word' || node.type === 'div') {
        return topLevel && /[;{}]/.test(node.value);
      }
      return false;
    });
  return checkNodes(valueParser(value).nodes, true);
}

/**
 * 净化单条 CSS 声明值，含注入风险时返回 null
 * @example sanitizeCssDeclarationValue('linear-gradient(red, blue)') → 'linear-gradient(red, blue)'
 * @example sanitizeCssDeclarationValue('url("data:image/png;base64,AA")') → 'url("data:image/png;base64,AA")'（引号内 ; 放行）
 * @example sanitizeCssDeclarationValue('url(javascript:x)') → 'url()'
 * @example sanitizeCssDeclarationValue('red;}*{display:none') → null
 * @example sanitizeCssDeclarationValue("\\';}body{display:none") → null（\' 是字面字符，不能隐藏注入字符）
 * @example sanitizeCssDeclarationValue('"a</style>b"') → '"a\\00003c/style>b"'
 */
export function sanitizeCssDeclarationValue(value: string): string | null {
  const normalized = sanitizeCssUrl(value);
  if (hasCssDeclarationInjection(normalized)) return null;
  return escapeCssLt(normalized);
}

/**
 * 逐个校验 URL 协议，过滤不安全部分
 * @example sanitizeMultiUrl('a.png 1x, javascript:x 2x') → 'a.png 1x'
 * @example sanitizeMultiUrl('javascript:x') → ''
 */
function sanitizeMultiUrl(value: string): string {
  try {
    const candidates = parseSrcset(value, { strict: false })
      .map((candidate) => ({ ...candidate, url: sanitizeUrl(candidate.url) }))
      .filter((candidate) => candidate.url !== '');
    return stringifySrcset(candidates);
  } catch {
    return '';
  }
}

/**
 * 校验空格分隔的多 URL 属性值（如 ping），过滤不安全地址
 * @example sanitizeSpaceSeparatedUrls('https://a.com/p javascript:x https://b.com/q') → 'https://a.com/p https://b.com/q'
 * @example sanitizeSpaceSeparatedUrls('javascript:x') → ''
 */
function sanitizeSpaceSeparatedUrls(value: string): string {
  return value
    .split(SPACE_SEPARATOR_REGEX)
    .map((url) => sanitizeUrl(url))
    .filter((url) => url !== '')
    .join(' ');
}

/**
 * 判断 SVG 动画取值中是否夹带危险 URL
 * @example hasDangerousAnimationValue('0; 0.5; 1') → false
 * @example hasDangerousAnimationValue('a.png; javascript:x') → true
 * @example hasDangerousAnimationValue('java\tscript:x') → true（归一化后等价 javascript:）
 * @example hasDangerousAnimationValue('data:image/svg+xml,<svg/>') → true（导航可执行脚本）
 * @example hasDangerousAnimationValue('data:image/png;base64,AA') → false（资源类 data: 放行）
 */
function hasDangerousAnimationValue(value: string): boolean {
  return value.split(';').some((token) => {
    if (!isSafeUrl(token)) return true;
    // data:image/svg 判定在规范化后的地址上进行，防止 da\tta: 等混淆写法绕过
    const parsed = parseUrl(token);
    return (
      parsed !== null &&
      parsed.protocol === 'data:' &&
      parsed.href.toLowerCase().startsWith(DANGEROUS_DATA_MIME_PREFIX)
    );
  });
}

/**
 * 净化单个 HTML 属性值，不安全时返回 null
 * @example sanitizeAttributeValue('href', 'javascript:x') → null
 * @example sanitizeAttributeValue('href', 'data:image/png;base64,AAAA') → null（导航类属性不放行 data:）
 * @example sanitizeAttributeValue('src', 'https://a.com/x.png') → 'https://a.com/x.png'
 * @example sanitizeAttributeValue('onclick', 'x') → null
 * @example sanitizeAttributeValue('ping', 'https://a.com javascript:x') → 'https://a.com'
 * @example sanitizeAttributeValue('style', 'background:url(javascript:x)') → 'background:url())'
 * @example sanitizeAttributeValue('title', 'hello') → 'hello'
 */
export function sanitizeAttributeValue(name: string, value: string): string | null {
  const lowerName = name.toLowerCase();
  if (!ATTR_NAME_REGEX.test(name)) return null;
  if (EVENT_ATTR_NAME_REGEX.test(lowerName)) return null;
  if (MULTI_URL_ATTRIBUTES.has(lowerName)) {
    const sanitized = sanitizeMultiUrl(value);
    return sanitized || null;
  }
  if (SPACE_URL_ATTRIBUTES.has(lowerName)) {
    const sanitized = sanitizeSpaceSeparatedUrls(value);
    return sanitized || null;
  }
  if (URL_ATTRIBUTES.has(lowerName)) {
    const safe = NAVIGATION_URL_ATTRIBUTES.has(lowerName)
      ? sanitizeNavigationUrl(value)
      : sanitizeUrl(value);
    return safe || null;
  }
  if (lowerName === 'style') return sanitizeCssUrl(value);
  if (CSS_URL_VALUE_ATTRIBUTES.has(lowerName)) return sanitizeCssUrl(value);
  if (SVG_ANIMATION_VALUE_ATTRIBUTES.has(lowerName) && hasDangerousAnimationValue(value)) return null;
  return value;
}
