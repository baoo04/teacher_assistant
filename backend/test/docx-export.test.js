/**
 * Kiểm thử tầng xuất .docx — chạy bằng test runner có sẵn của Node: `npm test`.
 *
 * Mỗi nhóm test khóa lại một lỗi đã từng xảy ra ở bản dùng regex, để lần sau
 * sửa tiếp không làm hỏng lại:
 *   - dấu so sánh trong công thức bị coi là thẻ HTML rồi xóa mất
 *   - định dạng đậm/nghiêng/chỉ số bị mất, dấu ** lọt ra file Word
 *   - bảng Markdown không thành bảng, cột lệch bề ngang
 *   - LaTeX và font sai
 *
 * JSZip lấy từ node_modules của docx (docx phụ thuộc trực tiếp vào jszip).
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const JSZip = require('jszip');
const { parse } = require('node-html-parser');

const { exportDocx } = require('../src/services/docxService');
const { mathTokens, normalizeMathText } = require('../src/services/docx/math-text');
const { inlineTokens } = require('../src/services/docx/inline-runs');
const { CONTENT_WIDTH_DXA } = require('../src/services/docx/document-builder');

function decodeXmlText(value) {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

async function buildDocx(content, title = 'Tài liệu kiểm thử') {
  const zip = await JSZip.loadAsync(await exportDocx(title, content));
  return {
    document: await zip.file('word/document.xml').async('string'),
    styles: await zip.file('word/styles.xml').async('string'),
  };
}

/** Danh sách chuỗi chữ Word thực sự hiển thị. */
function visibleTexts(xml) {
  return [...xml.matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g)].map((m) => decodeXmlText(m[1]));
}

function tokenText(tokens) {
  return tokens.map((t) => (t.lineBreak ? '\n' : t.text)).join('');
}

function tokensOf(html) {
  return inlineTokens(parse(html));
}

// ---------------------------------------------------------------------------
// math-text: LaTeX → Unicode, chỉ số trên/dưới
// ---------------------------------------------------------------------------

test('normalizeMathText đổi phân số và căn LaTeX sang dạng đọc được', () => {
  assert.equal(normalizeMathText('$$a = \\frac{F}{m}$$'), 'a = F/m');
  assert.equal(normalizeMathText('\\frac{a+b}{2}'), '(a+b)/2');
  assert.equal(normalizeMathText('\\sqrt{x+1}'), '√(x+1)');
});

test('normalizeMathText đổi ký hiệu LaTeX sang Unicode', () => {
  assert.equal(normalizeMathText('\\alpha + \\beta \\leq \\pi'), 'α + β ≤ π');
  assert.equal(normalizeMathText('2 \\times 3 \\neq 7'), '2 × 3 ≠ 7');
  // \le không được ăn mất \leftarrow
  assert.equal(normalizeMathText('a \\leftarrow b'), 'a ← b');
});

test('mathTokens tách chỉ số dưới của công thức hóa học', () => {
  assert.deepEqual(mathTokens('H_2O'), [
    { text: 'H', script: null },
    { text: '2', script: 'sub' },
    { text: 'O', script: null },
  ]);
});

test('mathTokens tách chỉ số trên, kể cả số âm', () => {
  assert.deepEqual(mathTokens('m^-3'), [
    { text: 'm', script: null },
    { text: '-3', script: 'sup' },
  ]);
});

test('mathTokens không biến gạch dưới trong tên file thành chỉ số', () => {
  assert.deepEqual(mathTokens('sgk_van_10'), [{ text: 'sgk_van_10', script: null }]);
});

test('mathTokens để nguyên văn bản đã dùng Unicode đúng', () => {
  assert.deepEqual(mathTokens('H₂O và x² ≤ 5'), [{ text: 'H₂O và x² ≤ 5', script: null }]);
});

// ---------------------------------------------------------------------------
// inline-runs: entity chỉ giải mã ở text node
// ---------------------------------------------------------------------------

test('dấu so sánh đã escape không bị coi là thẻ HTML (lỗi cũ: mất cả cụm)', () => {
  const tokens = tokensOf('<p>Điều kiện: 0 &lt; x &lt; 10 và a &gt; b.</p>');
  assert.equal(tokenText(tokens), 'Điều kiện: 0 < x < 10 và a > b.');
});

test('entity ngoài bảng cũ vẫn giải mã đúng', () => {
  assert.equal(tokenText(tokensOf('<p>E = mc&sup2; v&agrave; &frac12;</p>')), 'E = mc² và ½');
});

test('giữ định dạng đậm, nghiêng và khoảng trắng giữa các thẻ', () => {
  const tokens = tokensOf('<p><strong>Mục tiêu:</strong> Hiểu <em>định luật</em></p>');
  assert.equal(tokenText(tokens), 'Mục tiêu: Hiểu định luật');
  assert.equal(tokens.find((t) => t.text === 'Mục tiêu:').style.bold, true);
  assert.equal(tokens.find((t) => t.text === 'định luật').style.italics, true);
});

test('thẻ sub/sup thành chỉ số thật', () => {
  const tokens = tokensOf('<p>H<sub>2</sub>O, x<sup>2</sup></p>');
  assert.equal(tokens.find((t) => t.text === '2' && t.style.subScript)?.style.subScript, true);
  assert.equal(tokens.find((t) => t.text === '2' && t.style.superScript)?.style.superScript, true);
});

// ---------------------------------------------------------------------------
// End-to-end: file .docx sinh ra
// ---------------------------------------------------------------------------

test('công thức trong HTML từ trình soạn thảo không bị mất chữ', async () => {
  const { document } = await buildDocx('<p>Điều kiện: 0 &lt; x &lt; 10 và a &gt; b.</p>');
  assert.ok(
    visibleTexts(document).some((t) => t.includes('0 < x < 10 và a > b')),
    'công thức phải xuất hiện nguyên vẹn trong file Word'
  );
});

test('Markdown in đậm trong gạch đầu dòng không để lọt dấu ** ra Word', async () => {
  const { document } = await buildDocx('- **Mục tiêu:** Tạo hứng thú, **kết nối** bài cũ.\n');
  const texts = visibleTexts(document);
  assert.ok(!texts.some((t) => t.includes('**')), `còn dấu ** trong: ${JSON.stringify(texts)}`);
  assert.ok(texts.some((t) => t.includes('Mục tiêu:')));
  assert.ok(document.includes('<w:b/>'), 'phải có run in đậm');
});

test('Markdown in nghiêng không để lọt dấu * ra Word', async () => {
  const { document } = await buildDocx('1. Câu hỏi\n   *Gợi ý:* Bám sách giáo khoa.\n');
  const texts = visibleTexts(document);
  assert.ok(!texts.some((t) => /\*/.test(t)), `còn dấu * trong: ${JSON.stringify(texts)}`);
  assert.ok(document.includes('<w:i/>'), 'phải có run in nghiêng');
});

test('bảng Markdown thành bảng Word, các cột bằng nhau và vừa khổ giấy', async () => {
  const md = '| Mục | Nội dung |\n|---|---|\n| **Tên bài** | Định luật II Newton |\n';
  const { document } = await buildDocx(md);

  assert.ok(document.includes('<w:tbl>'), 'phải dựng được bảng Word');
  const texts = visibleTexts(document);
  assert.ok(!texts.some((t) => t.includes('---')), 'dòng phân cách Markdown không được lọt ra file');
  assert.ok(!texts.some((t) => t.includes('**')));

  const widths = [...document.matchAll(/<w:tcW w:type="dxa" w:w="(\d+)"/g)].map((m) => Number(m[1]));
  assert.ok(widths.length >= 4, 'bảng 2 cột × 2 hàng');
  assert.equal(new Set(widths).size, 1, `cột lệch bề ngang: ${widths.join(', ')}`);
  assert.equal(widths[0], Math.floor(CONTENT_WIDTH_DXA / 2));
});

test('phương án trắc nghiệm mỗi ý một dòng', async () => {
  const md = '### Câu 1\nChọn đáp án đúng.\nA. Một\nB. Hai\nC. Ba\nD. Bốn\n';
  const { document } = await buildDocx(md);
  const joined = visibleTexts(document).join('|');

  for (const opt of ['A. Một', 'B. Hai', 'C. Ba', 'D. Bốn']) {
    assert.ok(joined.includes(opt), `thiếu phương án ${opt}`);
  }
  assert.ok(document.includes('<w:br/>'), 'các phương án phải nằm trên dòng riêng');
});

test('LaTeX từ LLM được chuyển thành ký hiệu đọc được', async () => {
  const { document } = await buildDocx('Công thức: $$a = \\frac{F}{m}$$ với \\alpha \\leq 90\\degree.\n');
  const joined = visibleTexts(document).join(' ');
  assert.ok(!joined.includes('\\frac'), 'không được để lọt lệnh LaTeX');
  assert.ok(!joined.includes('$'), 'không được để lọt dấu $');
  assert.ok(joined.includes('F/m'));
  assert.ok(joined.includes('α'));
  assert.ok(joined.includes('≤'));
});

test('font mặc định là Times New Roman cỡ 13pt', async () => {
  const { styles } = await buildDocx('Nội dung thử.');
  assert.ok(styles.includes('Times New Roman'), 'styles.xml phải khai báo font');
  assert.ok(/<w:sz w:val="26"\/>/.test(styles), 'cỡ chữ mặc định 26 nửa-point = 13pt');
});

test('khổ giấy A4 dọc', async () => {
  const { document } = await buildDocx('Nội dung thử.');
  assert.ok(document.includes('w:w="11906"'));
  assert.ok(document.includes('w:h="16838"'));
});

test('dòng trống Markdown không sinh ra hàng loạt đoạn rỗng', async () => {
  const md = 'Đoạn một.\n\nĐoạn hai.\n\n\nĐoạn ba.\n';
  const { document } = await buildDocx(md);
  const empties = (document.match(/<w:p\/>/g) || []).length;
  assert.ok(empties <= 1, `có ${empties} đoạn rỗng, giãn dòng sẽ bị đôi`);
});

test('nội dung rỗng vẫn tạo được file hợp lệ', async () => {
  const buffer = await exportDocx('Trống', '');
  assert.ok(buffer.length > 0);
});
