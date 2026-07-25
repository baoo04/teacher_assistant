/**
 * Dựng file .docx hoàn chỉnh cho giáo án và đề thi.
 *
 * Chỉ có MỘT đường xử lý: mọi nội dung được quy về HTML rồi mới dựng Word.
 * Nội dung Markdown (giáo án/đề thi vừa sinh) đi qua `marked`; nội dung HTML
 * (giáo viên đã sửa trong TinyMCE) dùng trực tiếp. Nhờ vậy không còn hai bộ
 * parser lệch nhau như trước.
 */

const { Document, Packer, Paragraph, TextRun, AlignmentType, PageOrientation } = require('docx');
const { marked } = require('marked');
const { blocksFromHtml } = require('./block-nodes');
const { BASE_SIZE } = require('./inline-runs');

/** Khổ A4 tính theo twip. */
const PAGE_WIDTH_DXA = 11906;
const PAGE_HEIGHT_DXA = 16838;
const PAGE_MARGIN_DXA = 720;
const CONTENT_WIDTH_DXA = PAGE_WIDTH_DXA - PAGE_MARGIN_DXA * 2;

/** Giáo án in ra phải là Times New Roman — cũng là font TinyMCE đang hiển thị. */
const BODY_FONT = 'Times New Roman';

function looksLikeHtml(content = '') {
  return /<\/?(p|h[1-6]|ul|ol|li|table|div|br|strong|em|span|img|tr|td|th)\b/i.test(content);
}

/**
 * Markdown → HTML.
 * `breaks: true` là bắt buộc với nội dung sinh sẵn: các phương án trắc nghiệm
 * (A./B./C./D.) nằm trên từng dòng cách nhau một newline đơn, nếu không bật thì
 * Markdown gộp cả bốn phương án vào một đoạn.
 */
function markdownToHtml(markdown = '') {
  return marked.parse(String(markdown || ''), { async: false, gfm: true, breaks: true });
}

function toHtml(content = '') {
  const text = String(content || '');
  return looksLikeHtml(text) ? text : markdownToHtml(text);
}

function brandingParagraph() {
  return new Paragraph({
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
  });
}

/**
 * @param {string} title tên tài liệu (metadata Word)
 * @param {string} content Markdown hoặc HTML
 * @returns {Promise<Buffer>}
 */
async function exportDocx(title, content) {
  let children = blocksFromHtml(toHtml(content), { contentWidth: CONTENT_WIDTH_DXA });

  // Không bao giờ trả file rỗng: nội dung lạ thì vẫn đưa nguyên chữ vào Word
  if (!children.length) {
    const fallback = String(content || '').trim();
    children = fallback
      ? [new Paragraph({ children: [new TextRun({ text: fallback, size: BASE_SIZE })] })]
      : [];
  }

  const doc = new Document({
    creator: 'EduCopilot',
    title: String(title || 'Giáo án'),
    styles: {
      default: {
        document: {
          run: { font: BODY_FONT, size: BASE_SIZE },
          paragraph: { spacing: { line: 276, after: 80 } },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            size: {
              width: PAGE_WIDTH_DXA,
              height: PAGE_HEIGHT_DXA,
              orientation: PageOrientation.PORTRAIT,
            },
            margin: {
              top: PAGE_MARGIN_DXA,
              right: PAGE_MARGIN_DXA,
              bottom: PAGE_MARGIN_DXA,
              left: PAGE_MARGIN_DXA,
            },
          },
        },
        children: [brandingParagraph(), ...children],
      },
    ],
  });

  return Packer.toBuffer(doc);
}

module.exports = {
  exportDocx,
  markdownToHtml,
  looksLikeHtml,
  CONTENT_WIDTH_DXA,
};
