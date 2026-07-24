const fs = require('fs');
const path = require('path');
const mammoth = require('mammoth');
const { ocrPdf } = require('./ocrService');

const MIN_TEXT_LEN = 40;

async function extractPdfText(buffer) {
  const mod = require('pdf-parse');

  // pdf-parse v1: module là function(buffer) => { text, numpages, ... }
  if (typeof mod === 'function') {
    const data = await mod(buffer);
    return {
      text: data.text || '',
      pages: data.numpages || 0,
    };
  }

  // pdf-parse v2+: class PDFParse
  const PDFParse = mod.PDFParse || mod.default?.PDFParse;
  if (PDFParse) {
    const parser = new PDFParse({ data: buffer });
    try {
      const data = await parser.getText();
      return { text: data.text || '', pages: data.total || data.pages || 0 };
    } finally {
      await parser.destroy().catch(() => {});
    }
  }

  const fallback = mod.default;
  if (typeof fallback === 'function') {
    const data = await fallback(buffer);
    return { text: data.text || '', pages: data.numpages || 0 };
  }

  throw new Error('Thư viện pdf-parse không tương thích');
}

function needsOcr(text) {
  const t = (text || '').trim();
  if (t.length < MIN_TEXT_LEN) return true;
  // Chữ quá thưa so với độ dài → nhiều khả năng PDF ảnh + vài metadata
  const letters = (t.match(/[A-Za-zÀ-ỹ0-9]/g) || []).length;
  return letters < 30;
}

/**
 * @returns {{ text: string, method: 'text'|'ocr'|'docx'|'plain', ocrMeta?: object }}
 */
async function extractTextDetailed(filePath, mimeType, originalName, { allowOcr = true } = {}) {
  const ext = path.extname(originalName || filePath).toLowerCase();

  if (ext === '.pdf' || mimeType === 'application/pdf') {
    const buffer = fs.readFileSync(filePath);
    let textLayer = '';
    try {
      const parsed = await extractPdfText(buffer);
      textLayer = cleanText(parsed.text);
    } catch (err) {
      console.warn('pdf-parse failed, sẽ thử OCR:', err.message);
    }

    if (!needsOcr(textLayer)) {
      return { text: textLayer, method: 'text' };
    }

    if (!allowOcr) {
      return { text: textLayer, method: 'text', needsOcr: true };
    }

    const ocr = await ocrPdf(filePath);
    const ocrText = cleanText(ocr.text);
    if (!ocrText || ocrText.length < MIN_TEXT_LEN) {
      throw new Error(
        'PDF scan nhưng OCR không đọc được chữ rõ. Thử tăng độ phân giải ảnh hoặc dùng bản PDF/Word có chữ.'
      );
    }
    return {
      text: ocrText,
      method: 'ocr',
      ocrMeta: { pages: ocr.pages, truncated: ocr.truncated },
    };
  }

  if (
    ext === '.docx' ||
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    const result = await mammoth.extractRawText({ path: filePath });
    return { text: cleanText(result.value || ''), method: 'docx' };
  }

  if (ext === '.txt' || ext === '.md' || mimeType?.startsWith('text/')) {
    return { text: cleanText(fs.readFileSync(filePath, 'utf8')), method: 'plain' };
  }

  return { text: cleanText(fs.readFileSync(filePath, 'utf8')), method: 'plain' };
}

async function extractText(filePath, mimeType, originalName, options) {
  try {
    const result = await extractTextDetailed(filePath, mimeType, originalName, options);
    return result.text;
  } catch (err) {
    console.error('Extract error:', err.message);
    throw new Error(`Không đọc được nội dung file: ${err.message}`);
  }
}

function cleanText(text) {
  return (text || '')
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

function chunkText(text, chunkSize = 900, overlap = 150) {
  if (!text) return [];
  const chunks = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(start + chunkSize, text.length);
    if (end < text.length) {
      const slice = text.slice(start, end);
      const lastBreak = Math.max(
        slice.lastIndexOf('\n'),
        slice.lastIndexOf('. '),
        slice.lastIndexOf('。')
      );
      if (lastBreak > chunkSize * 0.4) end = start + lastBreak + 1;
    }
    const content = text.slice(start, end).trim();
    if (content.length > 40) {
      chunks.push({
        content,
        pageHint: `Đoạn ${chunks.length + 1}`,
      });
    }
    if (end >= text.length) break;
    start = Math.max(end - overlap, start + 1);
  }
  return chunks;
}

function detectSubjectAndGrade(text, filename = '') {
  const source = `${filename} ${text.slice(0, 5000)}`
    .toLowerCase()
    .replace(/[-_]+/g, ' ');
  const subjects = [
    { key: 'Ngữ văn', patterns: ['ngữ văn', 'ngu van', 'ngii van', 'văn học', 'van hoc'] },
    { key: 'Vật lý', patterns: ['vật lý', 'vat ly', 'vật lí', 'physics', 'điện học', 'cơ học'] },
    { key: 'Hóa học', patterns: ['hóa học', 'hoa hoc', 'chemistry'] },
    { key: 'Sinh học', patterns: ['sinh học', 'sinh hoc', 'biology'] },
    { key: 'Lịch sử', patterns: ['lịch sử', 'lich su', 'history'] },
    { key: 'Địa lý', patterns: ['địa lý', 'dia ly', 'địa lí', 'geography'] },
    { key: 'Tiếng Anh', patterns: ['tiếng anh', 'tieng anh', 'english'] },
    { key: 'Tin học', patterns: ['tin học', 'tin hoc', 'công nghệ thông tin'] },
    { key: 'GDCD', patterns: ['gdcd', 'công dân', 'đạo đức'] },
    { key: 'Toán', patterns: ['toán', 'toan', 'đại số', 'hình học', 'giải tích', 'math'] },
  ];
  let subject = 'Chung';
  for (const s of subjects) {
    if (s.patterns.some((p) => source.includes(p))) {
      subject = s.key;
      break;
    }
  }

  let grade = 'Chung';
  const gradeMatch = source.match(/lớp\s*(1[0-2]|[1-9])|lop\s*(1[0-2]|[1-9])|grade\s*(1[0-2]|[1-9])/i);
  if (gradeMatch) grade = `Lớp ${gradeMatch[1] || gradeMatch[2] || gradeMatch[3]}`;
  return { subject, grade };
}

function summarizeText(text, title = '') {
  const sentences = text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 30);
  const picked = sentences.slice(0, 3).join(' ');
  if (picked) return picked.slice(0, 400);
  return `Tài liệu "${title}" đã được nạp vào kho học liệu số. Nội dung gồm ${(text.length / 1000).toFixed(1)} nghìn ký tự kiến thức sẵn sàng phục vụ soạn giáo án, tạo đề thi và hỏi đáp.`;
}

module.exports = {
  extractText,
  extractTextDetailed,
  extractPdfText,
  needsOcr,
  chunkText,
  detectSubjectAndGrade,
  summarizeText,
  cleanText,
  MIN_TEXT_LEN,
};
