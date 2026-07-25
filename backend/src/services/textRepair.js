/**
 * Khôi phục một phần chữ Việt bị lỗi font khi extract PDF SGK cũ.
 * Không thay thế hoàn toàn LLM, nhưng giúp đọc được tên riêng / từ khóa.
 */

const NAME_FIXES = [
  [/Ddm\s*Sdn|Dam\s*San|Đăm\s*Săn/gi, 'Đăm Săn'],
  [/Mtao\s*Mxay|MTao\s*MXây|M'tao\s*Mxây|MTao Mxay/gi, 'Mtao Mxây'],
  [/Ha\s*Nhi|Hơ\s*Nhị|Ha Nhi/gi, 'Hơ Nhị'],
  [/Ha\s*Bhi|Hơ\s*Bhí|Ha Bhi/gi, 'Hơ Bhí'],
  [/Xinh\s*Nhd|Xinh Nhã/gi, 'Xinh Nhã'],
  [/Khinh\s*Du/gi, 'Khinh Du'],
  [/Ddm\s*Di|Đăm Di/gi, 'Đăm Di'],
  [/Ddm\s*Noi|Đăm Nơi/gi, 'Đăm Nơi'],
  [/Ho\s*Xuan\s*Huong|Hồ Xuân Hương|Ho Xudn Huong/gi, 'Hồ Xuân Hương'],
  [/BANHTRdlNUaC|Banh\s*troi\s*nuoc|Bánh trôi nước/gi, 'Bánh trôi nước'],
  [/E-de|Ê-đê/gi, 'Ê-đê'],
  [/Ba-na|Ba Na/gi, 'Ba-na'],
  [/Ngu\s*van|Ngữ văn|Ngii van/gi, 'Ngữ văn'],
  [/sir\s*thi|sử thi/gi, 'sử thi'],
  [/tu\s*truong|tù trưởng/gi, 'tù trưởng'],
];

const WORD_FIXES = [
  [/\bcudc\b/gi, 'cuộc'],
  [/\bdoi\b/gi, 'đời'],
  [/\bnghiep\b/gi, 'nghiệp'],
  [/\banh\s*hiing\b/gi, 'anh hùng'],
  [/\banh\s*hung\b/gi, 'anh hùng'],
  [/\bchien\s*thang\b/gi, 'chiến thắng'],
  [/\bchie'n\s*thang\b/gi, 'chiến thắng'],
  [/\bvd\s*lam\b/gi, 'về làm'],
  [/\bchong\b/gi, 'chồng'],
  [/\bvg\b/gi, 'vợ'],
  [/\blira\s*liic\b/gi, 'lừa lúc'],
  [/\bra\s*sdng\b/gi, 'ra sông'],
  [/\bbat\b/gi, 'bắt'],
  [/\bcii'u\b/gi, 'cứu'],
  [/\bcdu\b/gi, 'cứu'],
  [/\bthuoc\b/gi, 'thuốc'],
  [/\bthan\b/gi, 'thần'],
  [/\bMat\s*Trdi\b/gi, 'Mặt Trời'],
  [/\btrdi\b/gi, 'trời'],
];

function repairPdfText(text = '') {
  let out = text;
  for (const [pattern, repl] of NAME_FIXES) out = out.replace(pattern, repl);
  for (const [pattern, repl] of WORD_FIXES) out = out.replace(pattern, repl);
  return out
    .replace(/[^\S\n]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Bỏ dấu tiếng Việt để so khớp tên riêng trong văn bản PDF lỗi font. */
function foldAccents(text = '') {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\u0111/g, 'd');
}

function extractProperNames(text = '') {
  const repaired = repairPdfText(text);
  const names = [];
  const candidates = [
    'Đăm Săn',
    'Mtao Mxây',
    'Hơ Nhị',
    'Hơ Bhí',
    'Hồ Xuân Hương',
    'Bánh trôi nước',
    'Xinh Nhã',
    'Khinh Du',
    'Đăm Di',
    'Đăm Nơi',
    'Ê-đê',
    'Ba-na',
  ];
  const haystack = foldAccents(text);
  for (const n of candidates) {
    // Khớp cả tên đã bỏ dấu để chịu được PDF lỗi font ("Ho Xuan Huong").
    // Bản trước so bằng 4 ký tự đầu, nên tên bài nào có chữ "bánh" cũng bị gán
    // "Bánh trôi nước" rồi kéo theo toàn bộ nội dung Hồ Xuân Hương.
    if (repaired.includes(n) || haystack.includes(foldAccents(n))) {
      if (!names.includes(n)) names.push(n);
    }
  }
  return names;
}

function isGarbledText(text = '') {
  const t = text.trim();
  if (!t) return true;
  // Dấu nháy lỗi kiểu vie't, xud'ng, cud'i
  if (/[a-zA-Z]'[a-zA-Z]|[a-z]d'[a-z]|[uoiea]'[a-z]/i.test(t)) return true;
  // Kết thúc bằng ký tự OCR rác (% lu W lỗ lộ…)
  if (/\s(%|[a-zA-Z]|lu|l[oôốộỗ]|lộ|W|N)\s*$/i.test(t) && t.length < 120) return true;
  // Quá nhiều từ 1 ký tự rời
  const toks = t.split(/\s+/);
  const singles = toks.filter((w) => /^[^\p{L}\p{N}]?[\p{L}\p{N}]$/u.test(w)).length;
  if (toks.length >= 6 && singles / toks.length > 0.25) return true;
  // Thiếu dấu nhưng toàn ký tự Latin lạ / chữ dính
  const weird = (t.match(/[^\p{L}\p{N}\s.,;:?!()\-"'…–—/=+×·°²³]/gu) || []).length;
  if (weird / t.length > 0.08) return true;
  // Tỷ lệ nguyên âm tiếng Việt có dấu quá thấp trên chuỗi dài = khả năng lỗi font
  const viet = (t.match(/[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/gi) || []).length;
  const letters = (t.match(/[a-zA-Zàáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/g) || []).length;
  if (letters > 40 && viet / letters < 0.02 && /[A-Z]{3,}|[a-z]{12,}/.test(t)) return true;
  // Các mẫu lỗi extract PDF SGK cũ
  if (/\b(ndo|tdt|cudc|vie't|xud'ng|dugc|ngudi|thi anh hiing)\b/i.test(t)) return true;
  if (/\[Nguồn\s*\d+/i.test(t)) return true;
  return false;
}

/** Làm sạch ngữ cảnh RAG/OCR trước khi đưa vào LLM hoặc giáo án — không dán nguyên đoạn rác. */
function cleanContextForTeaching(text = '', maxChars = 6000) {
  const repaired = repairPdfText(text || '');
  const lines = repaired
    .replace(/\[Nguồn[^\]]*\]\s*/gi, '')
    .split(/\n+/)
    .map((l) =>
      l
        .replace(/\s+[%WNlu]+\s*$/i, '')
        .replace(/\s{2,}/g, ' ')
        .trim()
    )
    .filter((l) => {
      if (l.length < 18 || l.length > 280) return false;
      if (/^---+$/.test(l)) return false;
      if (isGarbledText(l)) return false;
      // Bỏ dòng thuần số/ký hiệu bài tập OCR vỡ
      if (/^[\d\s.,;:%×+\-/=()]+$/.test(l)) return false;
      return true;
    });

  const uniq = [];
  const seen = new Set();
  for (const l of lines) {
    const key = l.toLowerCase().slice(0, 60);
    if (seen.has(key)) continue;
    seen.add(key);
    uniq.push(l);
    if (uniq.join('\n').length >= maxChars) break;
  }
  return uniq.join('\n');
}

function extractQuestions(text = '', limit = 10, topicHints = []) {
  const repaired = repairPdfText(text);
  const lines = repaired.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const questions = [];
  const hints = topicHints.map((h) => h.toLowerCase()).filter(Boolean);

  for (const line of lines) {
    if (isGarbledText(line)) continue;
    if (
      /(\?|câu hỏi|hãy|nêu|phân tích|trình bày|chứng minh|em hãy|vì sao|như thế nào)/i.test(line) &&
      line.length > 25 &&
      line.length < 220
    ) {
      const cleaned = line.replace(/^[\d\.\)\-\*]+\s*/, '');
      if (isGarbledText(cleaned)) continue;
      // Nếu có gợi ý chủ đề: ưu tiên câu hỏi liên quan
      if (hints.length) {
        const low = cleaned.toLowerCase();
        const related = hints.some((h) => low.includes(h) || h.split(/\s+/).some((w) => w.length > 3 && low.includes(w)));
        if (!related && /đơn|đon|don |nghỉ học|mẫu đơn/i.test(cleaned)) continue;
      }
      questions.push(cleaned);
    }
    if (questions.length >= limit) break;
  }
  return questions;
}

function extractNarrativeBeats(text = '') {
  const repaired = repairPdfText(text);
  const beats = [];
  const patterns = [
    { re: /vợ|chồng|cưới|lấy/i, beat: 'Mở đầu bằng quan hệ hôn nhân / gia đình của nhân vật trung tâm.' },
    { re: /lừa|bắt|cướp|xâm lược|địch/i, beat: 'Xung đột: kẻ thù gây họa, cướp phá hoặc bắt người thân.' },
    { re: /chiến|đánh|thắng|cứu/i, beat: 'Diễn biến: người anh hùng tập hợp lực lượng, chiến đấu và chiến thắng.' },
    { re: /thuốc|thần|trời|Mặt Trời/i, beat: 'Yếu tố thần kỳ: tìm thần / lên trời để cứu người thân hoặc mở rộng chiến công.' },
    { re: /sử thi|anh hùng|tù trưởng/i, beat: 'Bối cảnh sử thi: ca ngợi người anh hùng và cộng đồng.' },
  ];
  for (const p of patterns) {
    if (p.re.test(repaired) && !beats.includes(p.beat)) beats.push(p.beat);
  }
  return beats;
}

module.exports = {
  repairPdfText,
  extractProperNames,
  extractQuestions,
  extractNarrativeBeats,
  isGarbledText,
  cleanContextForTeaching,
};
