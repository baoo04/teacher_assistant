const {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
  ImageRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
} = require('docx');

const NAMED_ENTITIES = {
  nbsp: ' ',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  ndash: '–',
  mdash: '—',
  hellip: '…',
  bull: '•',
  middot: '·',
  times: '×',
  divide: '÷',
  deg: '°',
  // Latin-1 / tiếng Việt thường gặp từ TinyMCE
  Agrave: 'À',
  Aacute: 'Á',
  Acirc: 'Â',
  Atilde: 'Ã',
  Auml: 'Ä',
  Aring: 'Å',
  AElig: 'Æ',
  Ccedil: 'Ç',
  Egrave: 'È',
  Eacute: 'É',
  Ecirc: 'Ê',
  Euml: 'Ë',
  Igrave: 'Ì',
  Iacute: 'Í',
  Icirc: 'Î',
  Iuml: 'Ï',
  Ntilde: 'Ñ',
  Ograve: 'Ò',
  Oacute: 'Ó',
  Ocirc: 'Ô',
  Otilde: 'Õ',
  Ouml: 'Ö',
  Oslash: 'Ø',
  Ugrave: 'Ù',
  Uacute: 'Ú',
  Ucirc: 'Û',
  Uuml: 'Ü',
  Yacute: 'Ý',
  agrave: 'à',
  aacute: 'á',
  acirc: 'â',
  atilde: 'ã',
  auml: 'ä',
  aring: 'å',
  aelig: 'æ',
  ccedil: 'ç',
  egrave: 'è',
  eacute: 'é',
  ecirc: 'ê',
  euml: 'ë',
  igrave: 'ì',
  iacute: 'í',
  icirc: 'î',
  iuml: 'ï',
  ntilde: 'ñ',
  ograve: 'ò',
  oacute: 'ó',
  ocirc: 'ô',
  otilde: 'õ',
  ouml: 'ö',
  oslash: 'ø',
  ugrave: 'ù',
  uacute: 'ú',
  ucirc: 'û',
  uuml: 'ü',
  yacute: 'ý',
  yuml: 'ÿ',
  szlig: 'ß',
};

function decodeEntities(text = '') {
  let out = String(text);
  // Lặp 2 lần phòng double-encode
  for (let i = 0; i < 2; i += 1) {
    out = out.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]+);/g, (full, ent) => {
      if (ent[0] === '#') {
        const code =
          ent[1].toLowerCase() === 'x' ? parseInt(ent.slice(2), 16) : parseInt(ent.slice(1), 10);
        if (!Number.isFinite(code)) return full;
        try {
          return String.fromCodePoint(code);
        } catch {
          return full;
        }
      }
      if (Object.prototype.hasOwnProperty.call(NAMED_ENTITIES, ent)) return NAMED_ENTITIES[ent];
      return full;
    });
  }
  return out;
}

function isHtml(content = '') {
  return /<\/?(p|h[1-6]|ul|ol|li|table|div|br|strong|em|span|img|tr|td|th)\b/i.test(content);
}

/** Gỡ toàn bộ thẻ HTML — không để sót /ul>, ol>, … ra file Word */
function stripAllTags(html = '') {
  return decodeEntities(String(html || ''))
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li|tr|ul|ol|table|thead|tbody)>/gi, '\n')
    .replace(/<(ul|ol|thead|tbody)[^>]*>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<img\b[^>]*>/gi, ' ')
    .replace(/<hr\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    // Dọn mảnh thẻ vỡ (thiếu <)
    .replace(/(^|[\s])\/?(ul|ol|li|p|div|span|table|tr|td|th|h[1-6]|br|hr|thead|tbody)>/gi, '$1')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function plainRuns(text, extras = {}) {
  const clean = stripAllTags(text).replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  return [new TextRun({ text: clean, size: 22, ...extras })];
}

function inlineToRuns(htmlFragment = '') {
  const runs = [];
  // Không dùng `u` trần — tránh nuốt nhầm <ul>/<ol>
  const re =
    /<(strong|b|em|i|br|u)(?![a-z])\b[^>]*\/?>|<\/(strong|b|em|i|u)(?![a-z])>|([^<]+)|<[^>]+>/gi;
  let bold = false;
  let italic = false;
  let underline = false;
  let m;
  while ((m = re.exec(htmlFragment))) {
    if (m[0].startsWith('<') && !m[1] && !m[2] && m[3] == null) {
      // thẻ khác (ul/ol/span…) — bỏ
      continue;
    }
    const tag = (m[1] || m[2] || '').toLowerCase();
    if (tag === 'br') {
      runs.push(new TextRun({ break: 1 }));
      continue;
    }
    if (m[1]) {
      if (tag === 'strong' || tag === 'b') bold = true;
      if (tag === 'em' || tag === 'i') italic = true;
      if (tag === 'u') underline = true;
      continue;
    }
    if (m[2]) {
      const t = m[2].toLowerCase();
      if (t === 'strong' || t === 'b') bold = false;
      if (t === 'em' || t === 'i') italic = false;
      if (t === 'u') underline = false;
      continue;
    }
    const text = stripAllTags(m[3] || '').replace(/\s+/g, ' ');
    if (!text) continue;
    runs.push(
      new TextRun({
        text,
        size: 22,
        bold,
        italics: italic,
        underline: underline ? {} : undefined,
      })
    );
  }
  if (runs.length) return runs;
  return plainRuns(htmlFragment);
}

function parseDataImage(src = '') {
  const match = src.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/s);
  if (!match) return null;
  const mime = match[1].toLowerCase();
  const data = Buffer.from(match[2], 'base64');
  if (!data.length) return null;
  let type = 'png';
  if (mime.includes('jpeg') || mime.includes('jpg')) type = 'jpg';
  else if (mime.includes('gif')) type = 'gif';
  else if (mime.includes('bmp')) type = 'bmp';
  else if (mime.includes('svg')) type = 'svg';
  else type = 'png';
  return { type, data, mime };
}

function imageDimensions(byteLength) {
  // Giữ ảnh vừa trang A4 (~500px rộng), cao tỷ lệ ước lượng
  const width = 480;
  const height = Math.min(360, Math.max(160, Math.round(width * 0.65)));
  // Ảnh rất nhỏ thì thu nhỏ
  if (byteLength < 20_000) return { width: 240, height: 160 };
  return { width, height };
}

function makeImageParagraph(src, alt = 'Ảnh minh họa') {
  const parsed = parseDataImage(src);
  if (!parsed) {
    return new Paragraph({
      children: [
        new TextRun({
          text: `[Ảnh không xuất được — dùng ảnh nhúng base64 trong trình soạn]`,
          italics: true,
          size: 18,
          color: '64748B',
        }),
      ],
      spacing: { before: 120, after: 120 },
    });
  }

  // docx ImageRun không hỗ trợ svg ổn định — bỏ qua
  if (parsed.type === 'svg') {
    return new Paragraph({
      children: [new TextRun({ text: `[Ảnh SVG: ${alt}]`, italics: true, size: 18 })],
    });
  }

  const dim = imageDimensions(parsed.data.length);
  try {
    return new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new ImageRun({
          type: parsed.type,
          data: parsed.data,
          transformation: { width: dim.width, height: dim.height },
          altText: {
            title: alt.slice(0, 50) || 'Ảnh',
            description: alt.slice(0, 100) || 'Ảnh giáo án',
            name: alt.slice(0, 50) || 'image',
          },
        }),
      ],
      spacing: { before: 160, after: 160 },
    });
  } catch (err) {
    console.warn('ImageRun failed:', err.message);
    return new Paragraph({
      children: [new TextRun({ text: `[Lỗi chèn ảnh: ${err.message}]`, italics: true, size: 18 })],
    });
  }
}

function cellBorders() {
  const b = { style: BorderStyle.SINGLE, size: 4, color: '334155' };
  return { top: b, bottom: b, left: b, right: b };
}

function htmlTableToDocx(tableHtml) {
  const rows = [];
  const rowRe = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
  let rm;
  while ((rm = rowRe.exec(tableHtml))) {
    const cells = [];
    const cellRe = /<(td|th)[^>]*>([\s\S]*?)<\/\1>/gi;
    let cm;
    while ((cm = cellRe.exec(rm[1]))) {
      const isHeader = cm[1].toLowerCase() === 'th';
      const text = stripAllTags(cm[2]);
      cells.push(
        new TableCell({
          borders: cellBorders(),
          width: { size: Math.floor(9000 / Math.max(cells.length + 1, 2)), type: WidthType.DXA },
          children: [
            new Paragraph({
              children: [
                new TextRun({
                  text: text || ' ',
                  bold: isHeader,
                  size: 20,
                }),
              ],
            }),
          ],
        })
      );
    }
    if (cells.length) rows.push(new TableRow({ children: cells }));
  }
  if (!rows.length) return null;
  return new Table({
    width: { size: 9000, type: WidthType.DXA },
    rows,
  });
}

function markdownToParagraphs(markdown) {
  const lines = decodeEntities(markdown || '').split('\n');
  const paragraphs = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      paragraphs.push(new Paragraph({ text: '' }));
      continue;
    }
    if (trimmed.startsWith('# ')) {
      paragraphs.push(
        new Paragraph({
          children: [new TextRun({ text: trimmed.slice(2), bold: true, size: 32 })],
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 240, after: 120 },
        })
      );
    } else if (trimmed.startsWith('## ')) {
      paragraphs.push(
        new Paragraph({
          children: [new TextRun({ text: trimmed.slice(3), bold: true, size: 26 })],
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 200, after: 100 },
        })
      );
    } else if (trimmed.startsWith('### ')) {
      paragraphs.push(
        new Paragraph({
          children: [new TextRun({ text: trimmed.slice(4), bold: true, size: 24 })],
          heading: HeadingLevel.HEADING_3,
          spacing: { before: 160, after: 80 },
        })
      );
    } else if (trimmed.startsWith('- ') || trimmed.startsWith('* ') || trimmed.startsWith('• ')) {
      paragraphs.push(
        new Paragraph({
          children: [new TextRun({ text: `• ${trimmed.replace(/^[-*•]\s*/, '')}`, size: 22 })],
          spacing: { after: 60 },
        })
      );
    } else if (/^\|.*\|$/.test(trimmed)) {
      paragraphs.push(
        new Paragraph({
          children: [new TextRun({ text: trimmed.replace(/\|/g, '  '), size: 20, italics: true })],
        })
      );
    } else {
      const boldMatch = trimmed.match(/^\*\*(.+)\*\*(.*)$/);
      if (boldMatch) {
        paragraphs.push(
          new Paragraph({
            children: [
              new TextRun({ text: boldMatch[1], bold: true, size: 22 }),
              new TextRun({ text: boldMatch[2] || '', size: 22 }),
            ],
            spacing: { after: 80 },
          })
        );
      } else {
        paragraphs.push(
          new Paragraph({
            children: [new TextRun({ text: trimmed.replace(/\*\*/g, ''), size: 22 })],
            spacing: { after: 80 },
          })
        );
      }
    }
  }
  return paragraphs;
}

function extractImagesAndText(htmlFragment = '') {
  const parts = [];
  const re = /<img\b([^>]*)\/?>|([^<]+)|<[^>]+>/gi;
  let m;
  let textBuf = '';
  const flushText = () => {
    const t = stripAllTags(textBuf).replace(/\s+/g, ' ').trim();
    if (t) parts.push({ type: 'text', html: t });
    textBuf = '';
  };
  while ((m = re.exec(htmlFragment))) {
    if (m[1] != null && m[0].toLowerCase().startsWith('<img')) {
      flushText();
      const src = (m[1].match(/\bsrc=["']([^"']+)["']/i) || [])[1] || '';
      const alt = (m[1].match(/\balt=["']([^"']*)["']/i) || [])[1] || 'Ảnh minh họa';
      if (src) parts.push({ type: 'image', src, alt });
    } else if (m[2] != null) {
      textBuf += m[2];
    } else if (/^<(br|\/p|\/div|\/li|\/h[1-6])\b/i.test(m[0])) {
      textBuf += '\n';
    }
    // mọi thẻ khác (ul/ol/…) bỏ qua hoàn toàn
  }
  flushText();
  return parts;
}

function appendFragmentParts(children, htmlFragment) {
  // Bỏ wrapper ul/ol trước khi parse
  const cleaned = String(htmlFragment || '')
    .replace(/<\/?(ul|ol)[^>]*>/gi, '\n')
    .trim();
  if (!cleaned) return;

  const parts = extractImagesAndText(cleaned);
  if (!parts.length) return; // chỉ còn thẻ rỗng → không ghi gì ra Word

  for (const part of parts) {
    if (part.type === 'image') {
      children.push(makeImageParagraph(part.src, decodeEntities(part.alt || '')));
    } else {
      const text = stripAllTags(part.html);
      if (!text) continue;
      children.push(
        new Paragraph({
          children: [new TextRun({ text, size: 22 })],
          spacing: { after: 80 },
        })
      );
    }
  }
}

function htmlToParagraphs(html) {
  const decoded = decodeEntities(html || '')
    // Chuẩn hóa list wrapper để không lọt ra Word
    .replace(/<\/?(ul|ol)[^>]*>/gi, '\n');
  const children = [];

  const blockRe =
    /<(h[1-6])[^>]*>([\s\S]*?)<\/\1>|<p[^>]*>([\s\S]*?)<\/p>|<li[^>]*>([\s\S]*?)<\/li>|<table[^>]*>([\s\S]*?)<\/table>|<img\b([^>]*)\/?>|<hr\s*\/?>|<div[^>]*>([\s\S]*?)<\/div>/gi;

  let match;
  let lastIndex = 0;
  const pushLooseText = (from, to) => {
    const slice = decoded.slice(from, to);
    if (!stripAllTags(slice)) return;
    appendFragmentParts(children, slice);
  };

  while ((match = blockRe.exec(decoded))) {
    pushLooseText(lastIndex, match.index);
    lastIndex = blockRe.lastIndex;

    if (match[1]) {
      const level = Number(match[1].slice(1));
      const headingMap = {
        1: HeadingLevel.HEADING_1,
        2: HeadingLevel.HEADING_2,
        3: HeadingLevel.HEADING_3,
        4: HeadingLevel.HEADING_4,
        5: HeadingLevel.HEADING_5,
        6: HeadingLevel.HEADING_6,
      };
      const text = stripAllTags(match[2]);
      if (!text) continue;
      children.push(
        new Paragraph({
          heading: headingMap[level] || HeadingLevel.HEADING_2,
          children: [new TextRun({ text, bold: true, size: level === 1 ? 32 : level === 2 ? 26 : 24 })],
          spacing: { before: 200, after: 100 },
        })
      );
    } else if (match[3] != null && match[0].toLowerCase().startsWith('<p')) {
      appendFragmentParts(children, match[3]);
    } else if (match[4] != null && /<li/i.test(match[0])) {
      const parts = extractImagesAndText(match[4]);
      const label = stripAllTags(parts.filter((p) => p.type === 'text').map((p) => p.html).join(' '));
      if (label) {
        children.push(
          new Paragraph({
            children: [new TextRun({ text: `• ${label}`, size: 22 })],
            spacing: { after: 60 },
          })
        );
      }
      for (const img of parts.filter((p) => p.type === 'image')) {
        children.push(makeImageParagraph(img.src, decodeEntities(img.alt || '')));
      }
    } else if (match[5] != null && /<table/i.test(match[0])) {
      const table = htmlTableToDocx(match[5]);
      if (table) {
        children.push(table);
        children.push(new Paragraph({ text: '' }));
      }
    } else if (match[6] != null && /<img/i.test(match[0])) {
      const attrs = match[6];
      const src = (attrs.match(/\bsrc=["']([^"']+)["']/i) || [])[1] || '';
      const alt = (attrs.match(/\balt=["']([^"']*)["']/i) || [])[1] || 'Ảnh minh họa';
      children.push(makeImageParagraph(src, decodeEntities(alt)));
    } else if (/<hr/i.test(match[0])) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: '────────────────────────────────', color: '94A3B8', size: 18 })],
          spacing: { before: 80, after: 80 },
        })
      );
    } else if (match[7] != null && /<div/i.test(match[0])) {
      appendFragmentParts(children, match[7]);
    }
  }

  pushLooseText(lastIndex, decoded.length);

  if (!children.length) {
    return markdownToParagraphs(stripAllTags(decoded));
  }
  return children;
}

async function exportDocx(title, content) {
  const children = isHtml(content) ? htmlToParagraphs(content) : markdownToParagraphs(content);
  const doc = new Document({
    creator: 'EduCopilot',
    title: decodeEntities(title || 'Giáo án'),
    sections: [
      {
        properties: {
          page: {
            margin: { top: 720, right: 720, bottom: 720, left: 720 },
          },
        },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: 'EduCopilot – Trợ lý số thông minh',
                bold: true,
                color: '2563EB',
                size: 20,
              }),
            ],
            spacing: { after: 200 },
          }),
          ...children,
        ],
      },
    ],
  });
  return Packer.toBuffer(doc);
}

/** Chuẩn hóa HTML trước khi lưu DB / xuất Word */
function normalizeLessonHtml(html = '') {
  return decodeEntities(html);
}

module.exports = { exportDocx, decodeEntities, normalizeLessonHtml };
