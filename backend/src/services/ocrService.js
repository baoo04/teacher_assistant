const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');

const execFileAsync = promisify(execFile);

function ocrConfig() {
  return {
    maxPages: Math.max(1, Number(process.env.OCR_MAX_PAGES || 150)),
    dpi: Math.max(100, Number(process.env.OCR_DPI || 180)),
    lang: process.env.OCR_LANG || 'vie+eng',
  };
}

async function commandExists(bin) {
  try {
    await execFileAsync('which', [bin]);
    return true;
  } catch {
    return false;
  }
}

async function ensureOcrTools() {
  const hasPoppler = await commandExists('pdftoppm');
  const hasTesseract = await commandExists('tesseract');
  if (!hasPoppler || !hasTesseract) {
    throw new Error(
      'Máy chủ chưa cài OCR (pdftoppm/tesseract). Chạy bằng Docker image EduCopilot để đọc PDF scan.'
    );
  }
}

/**
 * OCR PDF dạng ảnh (SGK mới) bằng Poppler + Tesseract (tiếng Việt).
 * Trả về text; có thể mất vài–vài chục phút với sách dày.
 */
async function ocrPdf(filePath, options = {}) {
  await ensureOcrTools();
  const { maxPages, dpi, lang } = { ...ocrConfig(), ...options };
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'educopilot-ocr-'));
  const prefix = path.join(tmp, 'page');

  try {
    console.log(`[OCR] Bắt đầu: ${path.basename(filePath)} · tối đa ${maxPages} trang · ${dpi} DPI`);
    await execFileAsync(
      'pdftoppm',
      ['-png', '-r', String(dpi), '-f', '1', '-l', String(maxPages), filePath, prefix],
      { timeout: 20 * 60 * 1000, maxBuffer: 32 * 1024 * 1024 }
    );

    const images = fs
      .readdirSync(tmp)
      .filter((f) => f.endsWith('.png'))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

    if (!images.length) {
      throw new Error('Không tạo được ảnh trang từ PDF (file có thể hỏng hoặc mật khẩu).');
    }

    const parts = [];
    for (let i = 0; i < images.length; i += 1) {
      const imgPath = path.join(tmp, images[i]);
      try {
        const { stdout } = await execFileAsync(
          'tesseract',
          [imgPath, 'stdout', '-l', lang, '--psm', '6'],
          { timeout: 3 * 60 * 1000, maxBuffer: 12 * 1024 * 1024 }
        );
        const pageText = (stdout || '').trim();
        if (pageText) parts.push(`--- Trang ${i + 1} ---\n${pageText}`);
        if ((i + 1) % 10 === 0) {
          console.log(`[OCR] Đã xử lý ${i + 1}/${images.length} trang`);
        }
      } catch (pageErr) {
        console.warn(`[OCR] Lỗi trang ${i + 1}:`, pageErr.message);
      } finally {
        try {
          fs.unlinkSync(imgPath);
        } catch {
          /* ignore */
        }
      }
    }

    const text = parts.join('\n\n').trim();
    console.log(`[OCR] Xong: ${images.length} trang → ${text.length} ký tự`);
    return {
      text,
      pages: images.length,
      truncated: images.length >= maxPages,
    };
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

module.exports = {
  ocrPdf,
  ocrConfig,
  ensureOcrTools,
};
