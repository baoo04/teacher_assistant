/**
 * Chuyển các node inline của DOM HTML thành token chữ, rồi thành TextRun của docx.
 *
 * Điểm khác biệt so với bản regex cũ: entity chỉ được giải mã ở text node
 * (qua `.text` của node-html-parser) SAU khi cây DOM đã dựng xong. Nhờ vậy
 * `0 &lt; x &lt; 10` không còn bị hiểu là thẻ HTML và xóa mất.
 *
 * Tầng token là dữ liệu thuần `{text, style}` — nhờ vậy tầng block có thể cắt
 * khoảng trắng, đổi cỡ chữ tiêu đề hay in đậm ô bảng mà không phải chạm vào
 * thuộc tính nội bộ của đối tượng TextRun.
 */

const { TextRun } = require('docx');
const { mathTokens } = require('./math-text');

/** 26 nửa-point = 13pt, khớp cỡ chữ trình soạn TinyMCE đang hiển thị. */
const BASE_SIZE = 26;
const MONO_FONT = 'Courier New';

/** Thẻ inline → thuộc tính TextRun mà nó bật lên. */
const STYLE_TAGS = {
  b: { bold: true },
  strong: { bold: true },
  i: { italics: true },
  em: { italics: true },
  u: { underline: {} },
  ins: { underline: {} },
  s: { strike: true },
  strike: { strike: true },
  del: { strike: true },
  sub: { subScript: true },
  sup: { superScript: true },
  code: { font: MONO_FONT },
  kbd: { font: MONO_FONT },
  samp: { font: MONO_FONT },
};

const NODE_TYPE_ELEMENT = 1;
const NODE_TYPE_TEXT = 3;

/** Gộp chỉ số của token công thức vào style. docx không cho vừa trên vừa dưới. */
function applyScript(style, script) {
  if (!script) return style;
  if (script === 'sub') return { ...style, subScript: true, superScript: false };
  return { ...style, superScript: true, subScript: false };
}

function tokensFromText(decodedText, style) {
  // Gộp mọi chuỗi khoảng trắng (kể cả newline do HTML xuống dòng) thành 1 space,
  // nhưng KHÔNG trim — space giữa hai thẻ inline là khoảng cách giữa hai từ.
  const text = decodedText.replace(/\s+/g, ' ');
  if (!text) return [];

  return mathTokens(text)
    .filter((t) => t.text !== '')
    .map((t) => ({ text: t.text, style: applyScript(style, t.script) }));
}

/**
 * Duyệt con của một node, trả về token chữ.
 * @param {object} node node của node-html-parser
 * @param {object} inherited style kế thừa từ thẻ cha
 * @returns {{text?: string, style?: object, lineBreak?: boolean}[]}
 */
function inlineTokens(node, inherited = {}) {
  const tokens = [];
  if (!node || !node.childNodes) return tokens;

  for (const child of node.childNodes) {
    if (child.nodeType === NODE_TYPE_TEXT) {
      tokens.push(...tokensFromText(child.text, inherited));
      continue;
    }
    if (child.nodeType !== NODE_TYPE_ELEMENT) continue;

    const tag = (child.rawTagName || '').toLowerCase();

    if (tag === 'br') {
      tokens.push({ lineBreak: true });
      continue;
    }
    // Ảnh được tách thành paragraph riêng ở tầng block, bỏ qua ở đây
    if (tag === 'img') continue;

    tokens.push(...inlineTokens(child, { ...inherited, ...(STYLE_TAGS[tag] || {}) }));
  }

  return tokens;
}

/** Token từ chuỗi text thuần (đã giải mã entity). */
function tokensFromPlainText(text, style = {}) {
  return tokensFromText(String(text || ''), style);
}

function isBlankToken(token) {
  return !token.lineBreak && (token.text || '').trim() === '';
}

/** Bỏ khoảng trắng ở hai đầu khối; space giữa các token bên trong vẫn giữ. */
function trimTokens(tokens) {
  const out = [...tokens];
  while (out.length && isBlankToken(out[0])) out.shift();
  while (out.length && isBlankToken(out[out.length - 1])) out.pop();
  return out;
}

function hasVisibleText(tokens) {
  return tokens.some((t) => !t.lineBreak && (t.text || '').trim() !== '');
}

/**
 * Dựng TextRun từ token.
 * @param {object[]} tokens
 * @param {object} overrides thuộc tính ghi đè lên mọi run (cỡ chữ tiêu đề, in đậm ô bảng…)
 */
function tokensToRuns(tokens, overrides = {}) {
  return tokens.map((token) =>
    token.lineBreak
      ? new TextRun({ break: 1 })
      : new TextRun({ text: token.text, size: BASE_SIZE, ...token.style, ...overrides })
  );
}

module.exports = {
  inlineTokens,
  tokensFromPlainText,
  tokensToRuns,
  trimTokens,
  hasVisibleText,
  BASE_SIZE,
};
