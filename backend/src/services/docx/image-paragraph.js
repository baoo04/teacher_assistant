/**
 * Nhúng ảnh base64 (giáo viên dán/chèn trong TinyMCE) vào file Word.
 *
 * Chỉ hỗ trợ data URI — ảnh trỏ tới URL ngoài không tải được ở tầng xuất file
 * nên thay bằng ghi chú để giáo viên biết cần chèn lại.
 */

const { Paragraph, TextRun, ImageRun, AlignmentType } = require('docx');

const NOTE_SIZE = 18;
const NOTE_COLOR = '64748B';

function parseDataImage(src = '') {
  const match = String(src).match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/s);
  if (!match) return null;
  const mime = match[1].toLowerCase();
  const data = Buffer.from(match[2], 'base64');
  if (!data.length) return null;

  let type = 'png';
  if (mime.includes('jpeg') || mime.includes('jpg')) type = 'jpg';
  else if (mime.includes('gif')) type = 'gif';
  else if (mime.includes('bmp')) type = 'bmp';
  else if (mime.includes('svg')) type = 'svg';

  return { type, data, mime };
}

/** Giữ ảnh vừa bề ngang khổ A4; ảnh nhỏ thì không kéo giãn cho khỏi rỗ. */
function imageDimensions(byteLength) {
  if (byteLength < 20_000) return { width: 240, height: 160 };
  return { width: 480, height: 312 };
}

function noteParagraph(text) {
  return new Paragraph({
    children: [new TextRun({ text, italics: true, size: NOTE_SIZE, color: NOTE_COLOR })],
    spacing: { before: 120, after: 120 },
  });
}

function imageParagraph(src, alt = 'Ảnh minh họa') {
  const parsed = parseDataImage(src);
  if (!parsed) {
    return noteParagraph('[Ảnh không xuất được — hãy chèn lại ảnh trong trình soạn thảo]');
  }
  // docx chưa dựng SVG ổn định, tránh tạo file Word lỗi
  if (parsed.type === 'svg') {
    return noteParagraph(`[Ảnh SVG: ${alt}]`);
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
            description: alt.slice(0, 100) || 'Ảnh minh họa',
            name: alt.slice(0, 50) || 'image',
          },
        }),
      ],
      spacing: { before: 160, after: 160 },
    });
  } catch (err) {
    console.warn('Không chèn được ảnh vào Word:', err.message);
    return noteParagraph(`[Lỗi chèn ảnh: ${err.message}]`);
  }
}

module.exports = {
  imageParagraph,
  parseDataImage,
};
