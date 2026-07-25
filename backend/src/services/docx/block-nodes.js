/**
 * Duyệt cây DOM HTML và dựng các khối docx (Paragraph / Table).
 *
 * Thay cho bộ regex cũ: parser thật hiểu được thẻ lồng nhau mà TinyMCE sinh ra
 * (<td><p>…</p></td>, <ul><li><ul>…), và không bao giờ nhầm dấu so sánh trong
 * công thức toán thành thẻ HTML.
 */

const { parse } = require('node-html-parser');
const {
  Paragraph,
  TextRun,
  HeadingLevel,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
  ShadingType,
} = require('docx');
const {
  inlineTokens,
  tokensFromPlainText,
  tokensToRuns,
  trimTokens,
  hasVisibleText,
  BASE_SIZE,
} = require('./inline-runs');
const { imageParagraph } = require('./image-paragraph');

/** Bề ngang vùng chữ khổ A4 (11906 twip) trừ lề 720 twip mỗi bên. */
const DEFAULT_CONTENT_WIDTH_DXA = 10466;

/** twip, ~0.63cm thụt vào mỗi cấp danh sách. */
const INDENT_PER_LEVEL = 360;

const HEADING_LEVELS = {
  1: HeadingLevel.HEADING_1,
  2: HeadingLevel.HEADING_2,
  3: HeadingLevel.HEADING_3,
  4: HeadingLevel.HEADING_4,
  5: HeadingLevel.HEADING_5,
  6: HeadingLevel.HEADING_6,
};
const HEADING_SIZES = { 1: 32, 2: 28, 3: 26, 4: 24, 5: 24, 6: 24 };

/** Thẻ bọc: chỉ đi xuyên qua, không tự sinh khối. */
const TRANSPARENT_TAGS = new Set([
  'div',
  'section',
  'article',
  'main',
  'header',
  'footer',
  'aside',
  'body',
  'html',
  'figure',
  'figcaption',
  'form',
  'span',
  'font',
  'a',
  'tbody',
  'thead',
  'tfoot',
]);

const SKIP_TAGS = new Set(['script', 'style', 'head', 'meta', 'link', 'title', 'colgroup', 'col']);

const BLOCK_LEVEL_TAGS = new Set([
  'p',
  'div',
  'ul',
  'ol',
  'li',
  'table',
  'tr',
  'td',
  'th',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'blockquote',
  'hr',
  'section',
  'article',
  'pre',
  'figure',
]);

const NODE_TYPE_ELEMENT = 1;
const NODE_TYPE_TEXT = 3;

function cellBorders() {
  const side = { style: BorderStyle.SINGLE, size: 4, color: '334155' };
  return { top: side, bottom: side, left: side, right: side };
}

/**
 * Tách ảnh khỏi một khối trước khi dựng chữ.
 * Ảnh phải thành paragraph riêng (căn giữa) nên không để lẫn trong dòng chữ.
 */
function extractImages(node) {
  const found = node.querySelectorAll('img');
  const images = found
    .map((img) => ({
      src: img.getAttribute('src') || '',
      alt: img.getAttribute('alt') || 'Ảnh minh họa',
    }))
    .filter((i) => i.src);
  for (const img of found) img.remove();
  return images;
}

/**
 * Dựng một khối chữ: đoạn văn, tiêu đề hoặc mục danh sách.
 * Ảnh bên trong được đẩy ra thành paragraph riêng ngay sau đó.
 */
function pushTextBlock(out, node, ctx, options = {}) {
  const { heading, headingSize, bullet, indentLevel = 0, italics, spacingAfter = 80 } = options;

  const images = extractImages(node);
  let tokens = trimTokens(inlineTokens(node, italics ? { italics: true } : {}));

  if (hasVisibleText(tokens)) {
    if (bullet) tokens = [{ text: `${bullet} `, style: {} }, ...tokens];

    const overrides = heading
      ? { ...ctx.runOverrides, size: headingSize || 28, bold: true }
      : ctx.runOverrides;

    out.push(
      new Paragraph({
        children: tokensToRuns(tokens, overrides),
        ...(heading
          ? { heading, spacing: { before: 200, after: 100 } }
          : { spacing: { after: spacingAfter } }),
        ...(indentLevel > 0 ? { indent: { left: indentLevel * INDENT_PER_LEVEL } } : {}),
      })
    );
  }

  for (const img of images) out.push(imageParagraph(img.src, img.alt));
}

function renderList(out, node, ctx, indentLevel) {
  const ordered = (node.rawTagName || '').toLowerCase() === 'ol';
  const startAttr = Number(node.getAttribute('start'));
  let index = Number.isFinite(startAttr) && startAttr > 0 ? startAttr : 1;

  for (const child of node.childNodes) {
    if (child.nodeType !== NODE_TYPE_ELEMENT) continue;
    const tag = (child.rawTagName || '').toLowerCase();

    if (tag === 'ul' || tag === 'ol') {
      renderList(out, child, ctx, indentLevel + 1);
      continue;
    }
    if (tag !== 'li') continue;

    // Danh sách con phải dựng riêng, không gộp vào chữ của mục cha
    const nested = child.querySelectorAll('ul, ol').filter((n) => n.parentNode === child);
    for (const list of nested) list.remove();

    pushTextBlock(out, child, ctx, {
      bullet: ordered ? `${index}.` : '•',
      indentLevel,
      spacingAfter: 60,
    });
    index += 1;

    for (const list of nested) renderList(out, list, ctx, indentLevel + 1);
  }
}

/**
 * Dựng bảng Word. Chiều rộng cột chia đều theo số cột thực tế của bảng —
 * bản cũ tính ngay trong vòng lặp nên các ô cùng hàng có bề ngang khác nhau
 * và tổng vượt quá bề ngang bảng.
 */
function renderTable(node, ctx) {
  const rowNodes = node.querySelectorAll('tr');
  if (!rowNodes.length) return null;

  const colCount = Math.max(
    1,
    ...rowNodes.map((row) =>
      row
        .querySelectorAll('td, th')
        .reduce((sum, cell) => sum + Math.max(1, Number(cell.getAttribute('colspan')) || 1), 0)
    )
  );
  const colWidth = Math.floor(ctx.contentWidth / colCount);

  const rows = rowNodes
    .map((row) => {
      const cells = row.querySelectorAll('td, th').map((cell) => {
        const isHeader = (cell.rawTagName || '').toLowerCase() === 'th';
        const span = Math.max(1, Number(cell.getAttribute('colspan')) || 1);

        // Ô tiêu đề in đậm bằng cách truyền override xuống, không sửa run đã dựng
        const cellCtx = isHeader ? { ...ctx, runOverrides: { ...ctx.runOverrides, bold: true } } : ctx;
        const children = [];
        renderChildren(children, cell, cellCtx);
        if (!children.length) children.push(new Paragraph({ children: [] }));

        return new TableCell({
          borders: cellBorders(),
          columnSpan: span,
          width: { size: colWidth * span, type: WidthType.DXA },
          ...(isHeader
            ? { shading: { type: ShadingType.CLEAR, fill: 'EEF4FF', color: 'auto' } }
            : {}),
          children,
        });
      });
      return cells.length ? new TableRow({ children: cells }) : null;
    })
    .filter(Boolean);

  if (!rows.length) return null;
  return new Table({ width: { size: ctx.contentWidth, type: WidthType.DXA }, rows });
}

function dividerParagraph() {
  return new Paragraph({
    children: [
      new TextRun({ text: '────────────────────────────────', color: '94A3B8', size: 18 }),
    ],
    spacing: { before: 80, after: 80 },
  });
}

function hasBlockChild(node) {
  return (node.childNodes || []).some(
    (c) =>
      c.nodeType === NODE_TYPE_ELEMENT && BLOCK_LEVEL_TAGS.has((c.rawTagName || '').toLowerCase())
  );
}

/** Duyệt các con của một node và dựng khối tương ứng. */
function renderChildren(out, node, ctx) {
  for (const child of node.childNodes || []) {
    if (child.nodeType === NODE_TYPE_TEXT) {
      // Chữ trần ngoài mọi thẻ (thường gặp ở HTML dán vào) vẫn phải thành đoạn văn
      const tokens = trimTokens(tokensFromPlainText(child.text));
      if (hasVisibleText(tokens)) {
        out.push(
          new Paragraph({ children: tokensToRuns(tokens, ctx.runOverrides), spacing: { after: 80 } })
        );
      }
      continue;
    }
    if (child.nodeType !== NODE_TYPE_ELEMENT) continue;

    const tag = (child.rawTagName || '').toLowerCase();
    if (SKIP_TAGS.has(tag)) continue;

    const headingMatch = /^h([1-6])$/.exec(tag);
    if (headingMatch) {
      const level = Number(headingMatch[1]);
      pushTextBlock(out, child, ctx, {
        heading: HEADING_LEVELS[level],
        headingSize: HEADING_SIZES[level],
      });
      continue;
    }

    switch (tag) {
      case 'p':
      case 'pre':
        pushTextBlock(out, child, ctx, {});
        break;
      case 'ul':
      case 'ol':
        renderList(out, child, ctx, 0);
        break;
      case 'li':
        // <li> mồ côi, không có ul/ol bọc ngoài
        pushTextBlock(out, child, ctx, { bullet: '•', spacingAfter: 60 });
        break;
      case 'table': {
        const table = renderTable(child, ctx);
        if (table) {
          out.push(table);
          out.push(new Paragraph({ children: [] }));
        }
        break;
      }
      case 'img':
        out.push(imageParagraph(child.getAttribute('src') || '', child.getAttribute('alt') || ''));
        break;
      case 'hr':
        out.push(dividerParagraph());
        break;
      case 'blockquote':
        pushTextBlock(out, child, ctx, { italics: true, indentLevel: 1 });
        break;
      case 'br':
        break;
      default:
        // Thẻ bọc chứa khối con → đi xuyên qua; chỉ chứa chữ inline → dựng 1 đoạn
        if (TRANSPARENT_TAGS.has(tag) && hasBlockChild(child)) renderChildren(out, child, ctx);
        else pushTextBlock(out, child, ctx, {});
    }
  }
}

/**
 * Điểm vào: HTML → danh sách khối docx.
 * @param {string} html
 * @param {{contentWidth?: number}} options
 */
function blocksFromHtml(html, options = {}) {
  const ctx = {
    contentWidth: options.contentWidth || DEFAULT_CONTENT_WIDTH_DXA,
    runOverrides: {},
  };
  const root = parse(String(html || ''));
  const out = [];
  renderChildren(out, root, ctx);
  return out;
}

module.exports = {
  blocksFromHtml,
  DEFAULT_CONTENT_WIDTH_DXA,
  BASE_SIZE,
};
