const { query } = require('../db');
const { repairPdfText } = require('./textRepair');

const STOPWORDS = new Set([
  'tac',
  'gia',
  'cua',
  'la',
  'ai',
  'gi',
  'sao',
  'nao',
  'the',
  'nao',
  'voi',
  'cho',
  'mot',
  'cac',
  'nhung',
  'trong',
  'duoc',
  'hay',
  'va',
  'hoac',
  've',
  'bai',
  'tho',
  'thi',
  'em',
  'anh',
  'chi',
  'thay',
  'co',
  'toi',
  'ban',
  'nay',
  'kia',
  'do',
  'the',
  'nhu',
  'rat',
  'qua',
  'hon',
  'khi',
  'neu',
  'thi',
  'de',
  'tu',
  'ra',
  'vao',
  'len',
  'xuong',
  'thong',
  'tin',
]);

/** Từ khóa nội dung quan trọng + biến thể OCR thường gặp */
const QUERY_ALIASES = [
  {
    test: /banh\s*troi|bánh\s*trôi/i,
    expand: ['banh troi nuoc', 'banhtroinuoc', 'banhtrdlnuac', 'ho xuan huong', 'hoxuanhuong'],
  },
  {
    test: /dam\s*san|đăm\s*săn|mtao/i,
    expand: ['dam san', 'mtao mxay', 'ddm sdn', 'su thi'],
  },
  {
    test: /ho\s*xuan\s*huong|hồ\s*xuân\s*hương/i,
    expand: ['ho xuan huong', 'banh troi', 'banhtroinuoc'],
  },
];

function fold(text) {
  return (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function compact(text) {
  return fold(text).replace(/\s+/g, '');
}

function tokenize(text) {
  return fold(text)
    .split(/\s+/)
    .filter((t) => t.length > 2 && !STOPWORDS.has(t));
}

function expandQuery(searchQuery) {
  const extras = [];
  for (const rule of QUERY_ALIASES) {
    if (rule.test.test(searchQuery)) extras.push(...rule.expand);
  }
  return `${searchQuery} ${extras.join(' ')}`.trim();
}

function contentPhrases(queryText) {
  const folded = fold(queryText);
  const phrases = new Set();
  // Cụm 2–3 từ liên tiếp (bỏ stopword đơn)
  const words = folded.split(/\s+/).filter(Boolean);
  for (let i = 0; i < words.length; i++) {
    if (STOPWORDS.has(words[i])) continue;
    if (i + 1 < words.length && !STOPWORDS.has(words[i + 1])) {
      phrases.add(`${words[i]}${words[i + 1]}`);
    }
    if (i + 2 < words.length) {
      phrases.add(`${words[i]}${words[i + 1]}${words[i + 2]}`);
    }
  }
  for (const rule of QUERY_ALIASES) {
    if (rule.test.test(queryText)) {
      for (const e of rule.expand) phrases.add(compact(e));
    }
  }
  return [...phrases].filter((p) => p.length >= 6);
}

function scoreChunk(queryTokens, queryText, chunkContent) {
  const repaired = repairPdfText(chunkContent);
  const normalized = fold(repaired);
  const compactContent = compact(repaired);
  // Cũng score bản gốc (OCR) để bắt BANHTRdlNUaC
  const compactRaw = compact(chunkContent);
  let score = 0;

  for (const token of queryTokens) {
    const w = token.length >= 5 ? 5 : 3;
    if (normalized.includes(token)) score += w;
    if (compactContent.includes(token) || compactRaw.includes(token)) score += w;
  }

  for (const phrase of contentPhrases(queryText)) {
    if (compactContent.includes(phrase) || compactRaw.includes(phrase)) score += 18;
  }

  const hit = queryTokens.filter(
    (t) => compactContent.includes(t) || compactRaw.includes(t) || normalized.includes(t)
  ).length;
  if (hit >= 2) score += hit * 3;

  if (score > 0) score += Math.min(chunkContent.length / 2500, 1);
  return score;
}

async function retrieveRelevantChunks(userId, searchQuery, limit = 8, documentId = null) {
  let sql = `SELECT c.*, d.title AS document_title, d.subject, d.grade
             FROM chunks c
             JOIN documents d ON d.id = c.document_id
             WHERE c.user_id = ?`;
  const params = [userId];
  if (documentId) {
    sql += ' AND c.document_id = ?';
    params.push(documentId);
  }

  const rows = await query(sql, params);

  const expanded = expandQuery(searchQuery);
  const tokens = tokenize(expanded);
  if (!tokens.length) {
    // Nếu không có từ khóa tìm kiếm, trả về các đoạn đầu tiên của tài liệu
    return rows
      .map((row) => ({
        ...row,
        score: 1,
        sourceType: 'document',
      }))
      .slice(0, limit);
  }

  return rows
    .map((row) => ({
      ...row,
      score: scoreChunk(tokens, expanded, row.content),
      sourceType: 'document',
    }))
    .filter((r) => r.score > 0 || documentId)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

/** Lấy thêm giáo án đã soạn (chatbot trước đây chỉ dò PDF, bỏ qua giáo án). */
async function retrieveLessonPlanContext(userId, searchQuery, limit = 3) {
  const expanded = expandQuery(searchQuery);
  const tokens = tokenize(expanded);
  if (!tokens.length) return [];

  const rows = await query(
    `SELECT id, title, content, subject, grade FROM lesson_plans WHERE user_id = ? ORDER BY created_at DESC LIMIT 40`,
    [userId]
  );

  return rows
    .map((row) => {
      const hay = `${row.title}\n${row.content || ''}`;
      const score = scoreChunk(tokens, expanded, hay) + (fold(row.title).includes(fold(searchQuery).slice(0, 12)) ? 20 : 0);
      // Bonus khớp tiêu đề bài
      const titleHit = tokenize(row.title).some((t) => fold(expanded).includes(t));
      return {
        id: row.id,
        document_id: row.id,
        document_title: `Giáo án: ${row.title}`,
        subject: row.subject,
        grade: row.grade,
        page_hint: 'Giáo án đã soạn',
        content: String(row.content || '')
          .replace(/<[^>]+>/g, ' ')
          .slice(0, 4000),
        score: score + (titleHit ? 15 : 0),
        sourceType: 'lesson_plan',
      };
    })
    .filter((r) => r.score > 8)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

async function retrieveForChat(userId, searchQuery, limit = 8) {
  const [docs, plans] = await Promise.all([
    retrieveRelevantChunks(userId, searchQuery, limit),
    retrieveLessonPlanContext(userId, searchQuery, 2),
  ]);
  return [...plans, ...docs]
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

function buildContext(chunks) {
  if (!chunks.length) return '';
  return chunks
    .map((c, i) => {
      const body = repairPdfText(c.content || '');
      return `[Nguồn ${i + 1}: ${c.document_title} | ${c.subject || ''} - ${c.grade || ''} | ${c.page_hint || ''}]\n${body}`;
    })
    .join('\n\n---\n\n');
}

function formatSources(chunks) {
  return chunks.map((c) => ({
    documentId: c.document_id,
    title: c.document_title,
    subject: c.subject,
    grade: c.grade,
    pageHint: c.page_hint,
    excerpt: (c.content || '').slice(0, 180) + ((c.content || '').length > 180 ? '…' : ''),
  }));
}

module.exports = {
  tokenize,
  retrieveRelevantChunks,
  retrieveLessonPlanContext,
  retrieveForChat,
  buildContext,
  formatSources,
};
