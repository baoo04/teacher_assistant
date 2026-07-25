/**
 * Chuẩn hóa công thức toán/hóa trong văn bản thuần trước khi dựng file Word.
 *
 * Hai việc:
 *   1. Đổi ký hiệu LaTeX sang Unicode tương đương (\times → ×, \frac{a}{b} → (a)/(b)).
 *   2. Tách chỉ số trên/dưới (H_2, x^2) thành token để dựng TextRun subScript/superScript.
 *
 * LLM đã được yêu cầu không xuất LaTeX (xem prompt trong aiService.js), nhưng model
 * không luôn tuân thủ và học liệu OCR cũng có thể lẫn ký hiệu lạ — lớp này là lưới
 * an toàn cho cả hai đường sinh nội dung.
 *
 * Văn bản đã dùng Unicode đúng sẵn (H₂, x², ≤) không chứa `_` `^` nên đi qua nguyên vẹn.
 */

/** Ký hiệu LaTeX một lệnh → Unicode. Chặn hậu tố chữ để `\le` không ăn mất `\leftarrow`. */
const LATEX_SYMBOLS = {
  times: '×',
  cdot: '·',
  div: '÷',
  pm: '±',
  mp: '∓',
  leq: '≤',
  le: '≤',
  geq: '≥',
  ge: '≥',
  neq: '≠',
  ne: '≠',
  approx: '≈',
  equiv: '≡',
  sim: '∼',
  propto: '∝',
  rightarrow: '→',
  to: '→',
  leftarrow: '←',
  leftrightarrow: '↔',
  Rightarrow: '⇒',
  Leftarrow: '⇐',
  Leftrightarrow: '⇔',
  infty: '∞',
  degree: '°',
  circ: '°',
  ldots: '…',
  dots: '…',
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  delta: 'δ',
  Delta: 'Δ',
  epsilon: 'ε',
  varepsilon: 'ε',
  zeta: 'ζ',
  eta: 'η',
  theta: 'θ',
  Theta: 'Θ',
  lambda: 'λ',
  Lambda: 'Λ',
  mu: 'μ',
  nu: 'ν',
  xi: 'ξ',
  pi: 'π',
  Pi: 'Π',
  rho: 'ρ',
  sigma: 'σ',
  Sigma: 'Σ',
  tau: 'τ',
  phi: 'φ',
  Phi: 'Φ',
  chi: 'χ',
  psi: 'ψ',
  omega: 'ω',
  Omega: 'Ω',
  sum: '∑',
  prod: '∏',
  int: '∫',
  partial: '∂',
  nabla: '∇',
  in: '∈',
  notin: '∉',
  subset: '⊂',
  supset: '⊃',
  cup: '∪',
  cap: '∩',
  varnothing: '∅',
  emptyset: '∅',
  forall: '∀',
  exists: '∃',
  perp: '⊥',
  parallel: '∥',
  angle: '∠',
};

/** Bỏ dấu phân định công thức: $...$, $$...$$, \(...\), \[...\]. */
function stripMathDelimiters(text) {
  return text
    .replace(/\$\$([\s\S]*?)\$\$/g, '$1')
    .replace(/\$([^$\n]*?)\$/g, '$1')
    .replace(/\\\(([\s\S]*?)\\\)/g, '$1')
    .replace(/\\\[([\s\S]*?)\\\]/g, '$1');
}

/**
 * Đổi các lệnh LaTeX có tham số sang dạng đọc được.
 * Chỉ hỗ trợ một cấp ngoặc — phân số lồng nhau nằm ngoài phạm vi (demo không cần).
 */
function replaceLatexMacros(text) {
  return (
    text
      // \frac{a}{b} → (a)/(b); bỏ ngoặc khi tử/mẫu chỉ có 1 ký tự
      .replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, (_m, num, den) => {
        const wrap = (s) => (s.length <= 1 ? s : `(${s})`);
        return `${wrap(num)}/${wrap(den)}`;
      })
      .replace(/\\sqrt\s*\[([^\]]*)\]\s*\{([^{}]*)\}/g, (_m, n, body) => `${n}√(${body})`)
      .replace(/\\sqrt\s*\{([^{}]*)\}/g, (_m, body) => `√(${body})`)
      // \text{...}, \mathrm{...}, \mathbf{...} → giữ nội dung
      .replace(/\\(?:text|textbf|mathrm|mathbf|mathit|operatorname)\s*\{([^{}]*)\}/g, '$1')
      // \left( \right] → bỏ, giữ dấu ngoặc.
      // `(?![a-zA-Z])` là bắt buộc: không có nó thì \leftarrow bị cắt thành "arrow".
      .replace(/\\(?:left|right|big|Big|bigg|Bigg)(?![a-zA-Z])\s*/g, '')
      // Khoảng trắng LaTeX
      .replace(/\\[,;:!]/g, ' ')
      .replace(/\\quad|\\qquad/g, '  ')
      .replace(/\\\\/g, ' ')
  );
}

/** Đổi lệnh ký hiệu đơn. `(?![a-zA-Z])` chặn khớp một phần tên lệnh dài hơn. */
function replaceLatexSymbols(text) {
  return text.replace(/\\([a-zA-Z]+)(?![a-zA-Z])/g, (full, name) =>
    Object.prototype.hasOwnProperty.call(LATEX_SYMBOLS, name) ? LATEX_SYMBOLS[name] : full
  );
}

/** Pipeline chuẩn hóa, chưa tách chỉ số trên/dưới. */
function normalizeMathText(text = '') {
  if (!text) return '';
  let out = String(text);
  if (out.includes('$') || out.includes('\\')) {
    out = stripMathDelimiters(out);
    out = replaceLatexMacros(out);
    out = replaceLatexSymbols(out);
  }
  return out;
}

/**
 * Thân chỉ số có được chấp nhận không.
 *
 * Với `_` chỉ nhận chữ số (H_2, SO_4). Với `^` nhận thêm chữ đơn và dấu
 * (x^2, m^-3, a^n) vì dấu mũ gần như không xuất hiện trong văn xuôi tiếng Việt.
 */
function isAcceptedScriptBody(op, body, braced) {
  if (braced) return body.length > 0 && body.length <= 12;
  if (/^[+-]?\d+$/.test(body)) return true;
  return op === '^' && /^[A-Za-z]$/.test(body);
}

/**
 * Ký hiệu đứng trước dấu `_` có giống công thức hóa học không.
 *
 * Ký hiệu nguyên tố chỉ dài 1–2 chữ cái (H, Na, SO). Nếu nhận cả từ dài thì
 * `sgk_van_10` hay `bai_tap_2` sẽ bị biến thành chỉ số dưới.
 * Dấu `^` không cần điều kiện này.
 */
function isAcceptedScriptBase(text, opIndex, op) {
  const prev = text[opIndex - 1] || '';
  if (!/[A-Za-z0-9)\]}]/.test(prev)) return false;
  if (op === '^') return true;
  if (!/[A-Za-z]/.test(prev)) return true; // đứng sau số hoặc ngoặc đóng

  let letters = 0;
  for (let i = opIndex - 1; i >= 0 && /[A-Za-z]/.test(text[i]); i -= 1) letters += 1;
  return letters <= 2;
}

/**
 * Tách văn bản thành token có đánh dấu chỉ số.
 * @returns {{text: string, script: null | 'sub' | 'sup'}[]}
 */
function mathTokens(text = '') {
  const normalized = normalizeMathText(text);
  if (!normalized) return [];
  if (!/[_^]/.test(normalized)) return [{ text: normalized, script: null }];

  const tokens = [];
  const re = /([_^])(?:\{([^{}]*)\}|([+-]?\d+)|([A-Za-z]))/g;
  let plainStart = 0;
  let m;

  while ((m = re.exec(normalized))) {
    const op = m[1];
    const braced = m[2] != null;
    const body = m[2] != null ? m[2] : m[3] != null ? m[3] : m[4];

    if (!isAcceptedScriptBase(normalized, m.index, op)) continue;
    if (!isAcceptedScriptBody(op, body, braced)) continue;

    const plain = normalized.slice(plainStart, m.index);
    if (plain) tokens.push({ text: plain, script: null });
    tokens.push({ text: normalizeMathText(body), script: op === '_' ? 'sub' : 'sup' });
    plainStart = re.lastIndex;
  }

  const tail = normalized.slice(plainStart);
  if (tail) tokens.push({ text: tail, script: null });
  return tokens.length ? tokens : [{ text: normalized, script: null }];
}

module.exports = {
  normalizeMathText,
  mathTokens,
  LATEX_SYMBOLS,
};
