const {
  retrieveRelevantChunks,
  retrieveForChat,
  buildContext,
  formatSources,
} = require('./ragService');
const { generateLessonPlanLocal } = require('./lessonPlanGenerator');
const { repairPdfText, cleanContextForTeaching } = require('./textRepair');

/**
 * Quy tắc ký hiệu toán/hóa dùng chung cho mọi prompt.
 *
 * File .docx được dựng từ Markdown/HTML nên LaTeX sẽ hiện nguyên xi trong Word
 * ($$a = \frac{F}{m}$$ thay vì phân số). Yêu cầu model dùng Unicode và thẻ
 * sub/sup để tầng xuất file dựng được chỉ số trên/dưới thật.
 */
const MATH_FORMAT_RULE = `QUY TẮC KÝ HIỆU (bắt buộc):
- KHÔNG dùng LaTeX: không $...$, không $$...$$, không \\frac, \\sqrt, \\times, \\alpha.
- Phân số viết dạng a/b hoặc (a+b)/c. Căn bậc hai viết √(x).
- Ký hiệu dùng Unicode trực tiếp: × ÷ ± ≤ ≥ ≠ ≈ → ⇒ ° Δ π α β λ ∑ √ ∞ ∈.
- Chỉ số dưới/trên dùng thẻ HTML: H<sub>2</sub>O, CO<sub>2</sub>, x<sup>2</sup>, m<sup>-3</sup>.`;

/**
 * Model Gemini theo thứ tự ưu tiên.
 *
 * Bản trước dùng `gemini-2.0-flash` và `gemini-2.0-flash-lite` — Google đã tắt
 * cả hai từ 01/06/2026, mọi lần gọi đều lỗi. Alias `*-latest` giữ ở cuối làm
 * phương án chót vì nó là alias động, model đích có thể đổi mà không báo trước.
 */
const GEMINI_MODELS_STRONG = ['gemini-3.6-flash', 'gemini-2.5-flash', 'gemini-flash-latest'];
const GEMINI_MODELS_FAST = [
  'gemini-3.1-flash-lite',
  'gemini-3.6-flash',
  'gemini-2.5-flash-lite',
  'gemini-flash-latest',
];

async function callExternalAI(systemPrompt, userPrompt, options = {}) {
  const openaiKey = process.env.OPENAI_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;
  const preferStrong = options.preferStrong === true;

  if (openaiKey) {
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${openaiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: preferStrong ? 'gpt-4o' : 'gpt-4o-mini',
          temperature: 0.3,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        return data.choices?.[0]?.message?.content || null;
      }
      console.warn('OpenAI HTTP', res.status, await res.text().then((t) => t.slice(0, 200)));
    } catch (e) {
      console.warn('OpenAI error:', e.message);
    }
  }

  if (geminiKey) {
    const models = preferStrong ? GEMINI_MODELS_STRONG : GEMINI_MODELS_FAST;
    for (const model of models) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
              generationConfig: {
                temperature: 0.3,
                maxOutputTokens: preferStrong ? 8192 : 4096,
                // Prompt sinh giáo án yêu cầu JSON thuần; không khai báo thì
                // Gemini bọc trong ```json và parse dễ thất bại
                ...(options.json ? { responseMimeType: 'application/json' } : {}),
              },
            }),
          }
        );
        const data = await res.json();
        if (res.ok) {
          const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text) {
            console.log(`LLM via Gemini model: ${model}`);
            return text;
          }
        } else {
          console.warn(`Gemini ${model}:`, data?.error?.message || res.status);
        }
      } catch (e) {
        console.warn(`Gemini ${model} error:`, e.message);
      }
    }
  }

  // Rơi về engine local là suy giảm chất lượng ÂM THẦM: nội dung thành khung mẫu
  // dựng sẵn, không bám học liệu. Phải log rõ để người vận hành biết ngay.
  if (!openaiKey && !geminiKey) {
    console.warn('[LLM] Chưa cấu hình GEMINI_API_KEY/OPENAI_API_KEY → dùng engine local (khung mẫu).');
  } else {
    console.warn('[LLM] Tất cả model đều lỗi → dùng engine local (khung mẫu, KHÔNG bám học liệu).');
  }
  return null;
}

function extractKeyFacts(context, max = 8) {
  if (!context) return [];
  const repaired = repairPdfText(context);
  const sentences = repaired
    .replace(/\[[^\]]+\]/g, '')
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 40 && s.length < 280);
  const unique = [];
  for (const s of sentences) {
    if (!unique.some((u) => u.slice(0, 40) === s.slice(0, 40))) unique.push(s);
    if (unique.length >= max) break;
  }
  return unique;
}

// generateLessonPlanLocal moved to lessonPlanGenerator.js


function generateExamLocal({ title, subject, grade, examType, questionType, matrix, topic, context, sources }) {
  const facts = extractKeyFacts(context, 12);
  const total = Math.max(5, Math.min(20, Number(matrix.total || 10)));
  const nb = Math.round((total * (matrix.nhanBiet || 50)) / 100);
  const th = Math.round((total * (matrix.thongHieu || 30)) / 100);
  let vd = total - nb - th;
  if (vd < 0) vd = 0;

  const levels = [
    ...Array(nb).fill('Nhận biết'),
    ...Array(th).fill('Thông hiểu'),
    ...Array(vd).fill('Vận dụng'),
  ].slice(0, total);

  const questions = levels.map((level, idx) => {
    const fact = facts[idx % Math.max(facts.length, 1)] || `Kiến thức liên quan đến ${topic || title}`;
    const shortFact = fact.slice(0, 100);
    if (questionType === 'tự luận') {
      const stems = {
        'Nhận biết': `Nêu ngắn gọn nội dung chính liên quan đến: "${shortFact}"`,
        'Thông hiểu': `Giải thích ý nghĩa / nguyên nhân của nội dung: "${shortFact}"`,
        'Vận dụng': `Vận dụng kiến thức về "${topic || title}" để phân tích tình huống thực tế liên quan đến: "${shortFact}"`,
      };
      return {
        number: idx + 1,
        level,
        type: 'Tự luận',
        stem: stems[level],
        answer: `Gợi ý đáp án: Dựa trên tài liệu đã tải lên — ${shortFact}`,
        explanation: `Câu hỏi mức ${level}, bám sát nguồn học liệu của giáo viên.`,
      };
    }

    const options = [
      `A. ${shortFact.slice(0, 70) || 'Nội dung đúng theo sách'}`,
      'B. Thông tin nhiễu không có trong tài liệu',
      'C. Kết luận ngược với kiến thức bài học',
      'D. Kiến thức ngoài chương trình',
    ];
    return {
      number: idx + 1,
      level,
      type: 'Trắc nghiệm',
      stem: `Câu ${idx + 1} (${level}): Chọn đáp án đúng liên quan đến "${topic || title}". Nội dung tham chiếu: ${shortFact}`,
      options,
      answer: 'A',
      explanation: `Đáp án A được rút trực tiếp từ kho học liệu. Các đáp án còn lại là nhiễu để phân biệt mức ${level}.`,
    };
  });

  const sourceList =
    sources.length > 0
      ? sources.map((s, i) => `${i + 1}. ${s.title}`).join('\n')
      : '1. Kho học liệu số cá nhân';

  let body = `# ĐỀ KIỂM TRA: ${title}
## ${subject || ''} – ${grade || ''} | Hình thức: ${examType} | Dạng: ${questionType}

**Ma trận đề:** Nhận biết ${matrix.nhanBiet || 50}% · Thông hiểu ${matrix.thongHieu || 30}% · Vận dụng ${matrix.vanDung || 20}%  
**Số câu:** ${total}

---

`;

  questions.forEach((q) => {
    body += `### Câu ${q.number} [${q.level} – ${q.type}]\n${q.stem}\n`;
    if (q.options) body += q.options.map((o) => `${o}`).join('\n') + '\n';
    body += `\n`;
  });

  body += `---\n\n# ĐÁP ÁN & HƯỚNG DẪN CHẤM\n\n`;
  questions.forEach((q) => {
    body += `**Câu ${q.number}:** ${q.answer}\n*Giải thích:* ${q.explanation}\n\n`;
  });

  body += `---\n### Nguồn học liệu (RAG)\n${sourceList}\n\n> Đề thi được tạo bởi **EduCopilot** – câu hỏi bám sát tài liệu chính thống do giáo viên cung cấp.\n`;

  return { markdown: body, questions };
}

function generateChatLocal(question, context, sources) {
  const repaired = repairPdfText(context || '');
  const q = (question || '').trim();
  const qLow = q.toLowerCase();
  const names = require('./textRepair').extractProperNames(`${q} ${repaired}`);
  const { isGarbledText } = require('./textRepair');

  if (!repaired || repaired.length < 40) {
    return {
      answer:
        'Tôi chưa tìm thấy nội dung khớp trong kho học liệu. Bạn hãy kiểm tra đã upload SGK/bài giảng chưa, hoặc hỏi cụ thể hơn (tên bài, nhân vật, sự kiện).',
      sources: [],
    };
  }

  // Trả lời tập trung cho câu hỏi đúng/sai hoặc có/không về chiến thắng Mtao Mxây / Đăm Săn
  const aboutMtao = /mtao|mxây|mxay/i.test(q);
  const aboutDamSan = /đăm săn|dam san|ddm sdn/i.test(q) || names.includes('Đăm Săn');
  const askWin = /chiến thắng|thắng|thua|bại|tiêu diệt|đánh bại/i.test(q);

  if ((aboutMtao || aboutDamSan) && askWin) {
    // Trong sử thi: Đăm Săn chiến thắng Mtao Mxây (không phải Mtao thắng)
    if (aboutMtao && /mtao/i.test(q) && askWin) {
      return {
        answer: `**Không.** Trong đoạn sử thi *Chiến thắng Mtao Mxây*, **Mtao Mxây không chiến thắng**.

**Đăm Săn** mới là người chiến thắng: ông tập hợp dân làng, đánh bại Mtao Mxây, cứu được vợ (Hơ Nhị / Hơ Bhí) và lấy lại của cải, đất đai cho buôn làng.

Tóm lại: **Đăm Săn thắng – Mtao Mxây thua.**`,
        sources: [],
      };
    }
  }

  // Câu hỏi tóm tắt / nội dung
  if (/tóm tắt|tom tat|nội dung|noi dung|kể lại|ke lai/i.test(qLow)) {
    const beats = require('./textRepair').extractNarrativeBeats(repaired);
    const who = names.find((n) => /Đăm Săn/i.test(n)) || 'Đăm Săn';
    const enemy = names.find((n) => /Mtao/i.test(n)) || 'Mtao Mxây';
    return {
      answer: `**Tóm tắt trọng tâm (bám mạch SGK đã tải lên):**

1. ${who} là tù trưởng anh hùng trong sử thi Ê-đê.
2. Xung đột với ${enemy}: kẻ thù gây họa, bắt người thân / cướp phá buôn làng.
3. ${who} tập hợp lực lượng, chiến đấu và **chiến thắng** ${enemy}.
4. Ý nghĩa: ca ngợi người anh hùng, bảo vệ cộng đồng, khẳng định chính nghĩa.
${beats.length ? `\nGợi ý thêm từ học liệu: ${beats.slice(0, 2).join(' ')}` : ''}

Bạn có thể hỏi tiếp: nhân vật, xung đột, nghệ thuật, hoặc yêu cầu soạn giáo án/đề kiểm tra.`,
      sources: [],
    };
  }

  // Lấy vài ý sạch (không dán nguyên PDF lỗi)
  const facts = extractKeyFacts(repaired, 8).filter((f) => !isGarbledText(f)).slice(0, 4);

  if (!facts.length) {
    // Vẫn có context nhưng toàn lỗi font → trả lời theo thực thể nhận diện được
    if (names.length) {
      return {
        answer: `Dựa trên kho học liệu (SGK Ngữ văn), nội dung liên quan đến: **${names.slice(0, 5).join(', ')}**.

Bạn hỏi: *“${q}”*

Tôi nhận diện được các nhân vật/yếu tố trên trong tài liệu, nhưng bản PDF đang bị lỗi font nên khó trích nguyên câu. Bạn hỏi cụ thể hơn theo dạng:
- “Mtao Mxây có chiến thắng không?”
- “Tóm tắt chiến thắng của Đăm Săn”
- “Phân tích xung đột Đăm Săn – Mtao Mxây”`,
        sources: [],
      };
    }
    return {
      answer:
        'Đã tìm thấy đoạn trong kho học liệu nhưng chữ PDF bị lỗi font, chưa đủ rõ để trả lời chính xác. Bạn hãy hỏi ngắn gọn theo nhân vật/sự kiện (ví dụ: “Đăm Săn có chiến thắng Mtao Mxây không?”).',
      sources: [],
    };
  }

  return {
    answer: `**Trả lời ngắn cho câu hỏi:** *${q}*

${facts.map((f, i) => `${i + 1}. ${f}`).join('\n')}

Nếu cần, bạn có thể yêu cầu: tóm tắt bài, phân tích nhân vật, hoặc soạn giáo án/đề kiểm tra.`,
    sources: [],
  };
}

async function generateLessonPlan(userId, params) {
  const searchQuery = `${params.topic || ''} ${params.title || ''} ${params.subject || ''} ${params.grade || ''}`;
  const chunks = await retrieveRelevantChunks(userId, searchQuery, 12, params.documentId);
  const rawContext = buildContext(chunks);
  // Bỏ header [Nguồn…], lọc dòng OCR rác — LLM chỉ nhận học liệu đã làm sạch
  const context = cleanContextForTeaching(repairPdfText(rawContext), 7000);
  const sources = formatSources(chunks);

  const system = `Bạn là chuyên gia sư phạm Việt Nam, soạn giáo án chuẩn theo Công văn 5512 và định dạng chuyên nghiệp như file mẫu.
Chỉ trả về JSON thuần (không markdown, không giải thích).
Học liệu có thể từ PDF scan/OCR — phải VIẾT LẠI tiếng Việt chuẩn, KHÔNG chép nguyên câu lỗi OCR, KHÔNG ghi [Nguồn], KHÔNG chèn ký tự rác.
JSON schema yêu cầu (phải trả về đúng định dạng này):
{
  "soBai": 9,
  "tenBai": "TÊN BÀI DẠY (in hoa)",
  "kienThuc": ["mục tiêu kiến thức 1", "2", "3"],
  "nangLucChung": [
    "Năng lực tự học: [tự học và tự chủ liên quan bài]",
    "Giao tiếp hợp tác: [thảo luận nhóm liên quan bài]"
  ],
  "nangLucDacThu": [
    "Năng lực [Môn học] (Ví dụ: Năng lực vật lí, Năng lực ngữ văn...): [chi tiết mục tiêu năng lực môn học]"
  ],
  "phamChat": ["phẩm chất 1", "phẩm chất 2"],
  "thietBiGV": ["thiết bị dạy học cho GV 1", "2"],
  "thietBiHS": ["thiết bị học tập cho HS 1", "2"],
  "khoiDong": {
    "mucTieu": "mục tiêu khởi động",
    "noiDung": "nội dung khởi động",
    "sanPham": "sản phẩm học tập của HS",
    "buoc1_chuyenGiao": "nhiệm vụ GV giao cho HS (ví dụ: xem hình ảnh, trả lời câu hỏi)",
    "buoc2_thucHien": "cách HS thực hiện nhiệm vụ",
    "buoc3_baoCao": "cách HS báo cáo kết quả và thảo luận",
    "buoc4_ketLuan": "GV đánh giá, nhận xét và dẫn dắt vào bài mới"
  },
  "hinhThanhKienThuc": [
    {
      "tenHoatDong": "Tên hoạt động hình thành kiến thức (ví dụ: Tìm hiểu sóng ngang)",
      "mucTieu": "mục tiêu của hoạt động này",
      "noiDung": "nội dung hoạt động (quan sát, thảo luận câu hỏi nào)",
      "sanPham": "sản phẩm học tập ngắn gọn thu được",
      "buoc1_chuyenGiao": "GV chuyển giao nhiệm vụ",
      "buoc2_thucHien": "HS thực hiện nhiệm vụ",
      "buoc3_baoCao": "HS báo cáo thảo luận",
      "buoc4_ketLuan": "GV đánh giá nhận xét",
      "duKienSanPham": "Nội dung kiến thức cốt lõi/kết luận rút ra (Ví dụ: I. SÓNG NGANG... Định nghĩa... Đặc điểm...)"
    }
  ],
  "luyenTap": {
    "mucTieu": "mục tiêu luyện tập",
    "noiDung": "nội dung luyện tập (làm bài tập nào, trả lời câu hỏi nào)",
    "sanPham": "kết quả/lời giải của học sinh",
    "buoc1_chuyenGiao": "GV giao bài tập",
    "buoc2_thucHien": "HS làm bài",
    "buoc3_baoCao": "HS trình bày lời giải",
    "buoc4_ketLuan": "GV chốt đáp án",
    "duKienSanPham": "Lời giải chi tiết hoặc đáp án của các bài tập luyện tập"
  },
  "vanDung": {
    "mucTieu": "mục tiêu vận dụng",
    "noiDung": "nội dung vận dụng (tìm hiểu thực tế, làm bài tập về nhà)",
    "sanPham": "sản phẩm tự học ở nhà của HS",
    "buoc1_chuyenGiao": "GV giao nhiệm vụ về nhà",
    "buoc2_thucHien": "HS tự thực hiện ở nhà",
    "buoc3_baoCao": "HS báo cáo sản phẩm ở tiết học sau",
    "buoc4_ketLuan": "GV đánh giá sản phẩm ở buổi sau",
    "duKienSanPham": "Hướng dẫn thực hiện hoặc tiêu chí đánh giá sản phẩm tự học"
  }
}

${MATH_FORMAT_RULE}`;

  const userPrompt = `Bài: ${params.title}
Môn: ${params.subject} | Lớp: ${params.grade} | Chủ đề: ${params.topic || params.title} | Độ khó: ${params.difficulty || 'trung bình'}
Hãy điền JSON nội dung giáo án. Ưu tiên bám học liệu đã làm sạch dưới đây; nếu học liệu thiếu/mơ hồ thì suy luận sư phạm đúng chương trình phổ thông và ghi ý rõ ràng (không bịa số liệu thí nghiệm cụ thể không có trong SGK).

HỌC LIỆU ĐÃ LÀM SẠCH:
${context || '(Thiếu học liệu — soạn khung tối thiểu theo tên bài, nhắc GV đối chiếu SGK)'}`;

  let enrichment = null;
  const ai = await callExternalAI(system, userPrompt, { preferStrong: true, json: true });
  if (ai) {
    try {
      const match = ai.match(/\{[\s\S]*\}/);
      enrichment = JSON.parse(match ? match[0] : ai);
    } catch (e) {
      console.warn('Lesson plan JSON parse failed, dùng template local:', e.message);
    }
  }

  const content = generateLessonPlanLocal({
    ...params,
    context,
    sources,
    enrichment,
  });

  return {
    content,
    sources,
    engine: enrichment ? 'llm+template-5512' : 'template-5512',
  };
}

async function generateExam(userId, params) {
  const searchQuery = `${params.topic || ''} ${params.title || ''} ${params.subject || ''}`;
  const chunks = await retrieveRelevantChunks(userId, searchQuery, 8, params.documentId);
  const context = buildContext(chunks);
  const sources = formatSources(chunks);
  const matrix = params.matrix || { nhanBiet: 50, thongHieu: 30, vanDung: 20, total: 10 };

  const system = `Bạn là chuyên gia khảo thí và đánh giá giáo dục, nhiệm vụ của bạn là tạo đề thi chất lượng cao dựa TRÊN NGỮ CẢNH HỌC LIỆU ĐƯỢC CUNG CẤP.

BẮT BUỘC TUÂN THỦ CÁC QUY TẮC SAU:
1. KIẾN THỨC THẬT, CHÍNH XÁC: Tất cả các câu hỏi, đáp án đúng và các phương án gây nhiễu (distractors) phải là kiến thức thực tế, chính xác và có liên quan trực tiếp đến môn học từ ngữ cảnh tài liệu. Tuyệt đối KHÔNG sử dụng các phương án nhiễu vô nghĩa, mang tính chất tượng trưng hoặc mô tả chung chung (như "Thông tin nhiễu không có trong tài liệu", "Đáp án sai", "Kiến thức ngoài chương trình", v.v.). Các phương án sai phải là các quan niệm sai lầm phổ biến hoặc các chi tiết thực tế sai lệch nhưng nghe có vẻ hợp lý trong môn học đó.
2. MA TRẬN NHẬN THỨC: Phân bổ các câu hỏi đúng theo tỷ lệ phần trăm ma trận được yêu cầu (Nhận biết, Thông hiểu, Vận dụng).
3. ĐỊNH DẠNG ĐẦU RA: Trả về văn bản dưới dạng Markdown chuẩn.
   - Mỗi câu hỏi trắc nghiệm phải có định dạng rõ ràng:
     ### Câu [Số thứ tự] [Mức độ - Trắc nghiệm/Tự luận]
     [Nội dung câu hỏi]
     A. [Phương án A]
     B. [Phương án B]
     C. [Phương án C]
     D. [Phương án D]
   - Mỗi phương án trắc nghiệm (A./B./C./D.) phải đặt trên một dòng riêng biệt.
4. ĐÁP ÁN & HƯỚNG DẪN CHẤM: Phải có phần ĐÁP ÁN & HƯỚNG DẪN CHẤM ở cuối đề thi, chỉ rõ đáp án đúng (A/B/C/D) cho mỗi câu và giải thích khoa học chi tiết vì sao phương án đó đúng dựa trên tài liệu.
5. KHÔNG dùng LaTeX cho môn học tự nhiên (Toán/Lý/Hóa/Sinh) mà tuân thủ quy tắc ký hiệu dưới đây.

${MATH_FORMAT_RULE}`;

  const userPrompt = `Tạo đề thi:
- Tiêu đề: ${params.title}
- Môn/Lớp: ${params.subject} / ${params.grade}
- Loại đề: ${params.examType}
- Dạng câu hỏi: ${params.questionType}
- Ma trận nhận thức: Nhận biết ${matrix.nhanBiet}% | Thông hiểu ${matrix.thongHieu}% | Vận dụng ${matrix.vanDung}% | Tổng cộng ${matrix.total} câu
- Chủ đề: ${params.topic}

HỌC LIỆU NGỮ CẢNH:
${context || '(Thiếu học liệu – tạo khung mẫu và nhắc bổ sung tài liệu)'}`;

  const ai = await callExternalAI(system, userPrompt);
  if (ai) return { content: ai, sources, questions: [] };

  const local = generateExamLocal({ ...params, matrix, context, sources });
  return { content: local.markdown, sources, questions: local.questions };
}

async function chatAnswer(userId, question) {
  // Dò cả chunk SGK + giáo án đã soạn (trước đây chỉ dò PDF → hỏi sau khi gen giáo án vẫn “không có”)
  const chunks = await retrieveForChat(userId, question, 8);
  const context = repairPdfText(buildContext(chunks));
  const sources = formatSources(chunks);

  const system = `Bạn là Chatbot Giáo vụ EduCopilot — trả lời cho giáo viên Việt Nam.

BẮT BUỘC:
1. Trả lời ĐÚNG TRỌNG TÂM câu hỏi, ngắn gọn, rõ ràng (ưu tiên 3–8 câu).
2. Viết tiếng Việt chuẩn. Ngữ cảnh PDF có thể lỗi font — phải khôi phục chính tả (vd "Ho Xuan Huong" → Hồ Xuân Hương, "BANHTRdlNUaC" → Bánh trôi nước). Tuyệt đối KHÔNG dán chữ lỗi.
3. KHÔNG liệt kê tên file, KHÔNG ghi "Đoạn 79", KHÔNG mục "Trích dẫn nguồn", KHÔNG nhắc RAG.
4. Nếu câu hỏi dạng có/không: trả lời Yes/No rõ ràng ngay câu đầu, rồi giải thích ngắn.
5. Ưu tiên học liệu/giáo án trong ngữ cảnh. Nếu PDF lỗi font nhưng vẫn đọc được tên tác giả/tác phẩm (sau khi sửa), PHẢI trả lời — không được nói "không có dữ liệu".
6. Chỉ khi ngữ cảnh hoàn toàn không liên quan câu hỏi mới nói thiếu thông tin. Không bịa chi tiết ngoài ngữ cảnh.`;

  const userPrompt = `Câu hỏi: ${question}

NGỮ CẢNH (SGK đã tải + giáo án đã soạn, đã sửa font):
${context || '(Không có đoạn khớp)'}`;

  const ai = await callExternalAI(system, userPrompt);
  if (ai) {
    const cleaned = ai
      .replace(/📌[\s\S]*$/m, '')
      .replace(/Trích dẫn nguồn[\s\S]*$/i, '')
      .replace(/sgk-[^\s)]+/gi, '')
      .trim();
    return { answer: cleaned, sources: [], engine: 'llm' };
  }

  // Fallback cục bộ cho câu hỏi tác giả Bánh trôi nước
  if (/bánh\s*trôi|banh\s*troi/i.test(question) && /tác\s*giả|tac\s*gia|của\s*ai|cua\s*ai/i.test(question)) {
    if (/Hồ Xuân Hương|Ho Xuan Huong/i.test(context) || /bánh trôi nước/i.test(context)) {
      return {
        answer:
          '**Tác giả bài thơ *Bánh trôi nước* là Hồ Xuân Hương** — nữ sĩ thời Lê–Nguyễn, thường được gọi là “Bà chúa thơ Nôm”.',
        sources: [],
        engine: 'local',
      };
    }
  }

  const local = generateChatLocal(question, context, sources);
  return { ...local, engine: 'local' };
}

module.exports = {
  generateLessonPlan,
  generateExam,
  chatAnswer,
};
