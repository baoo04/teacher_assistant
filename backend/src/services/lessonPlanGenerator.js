const {
  repairPdfText,
  extractProperNames,
  extractQuestions,
  extractNarrativeBeats,
  isGarbledText,
} = require('./textRepair');

function isLiterature(subject = '', title = '', topic = '') {
  const s = `${subject} ${title} ${topic}`.toLowerCase();
  return /ngữ văn|ngu van|văn|tho|thơ|sử thi|truyện|tác phẩm/.test(s);
}

function minutes(duration, ratio) {
  return Math.max(3, Math.round(duration * 45 * ratio));
}

function buildDefaultQuestions(title, names, beats) {
  const who = names.find((n) => /Đăm Săn/i.test(n)) || names[0] || 'nhân vật chính';
  const enemy = names.find((n) => /Mtao|Mxây/i.test(n)) || 'kẻ thù';
  return [
    {
      q: `Em hãy nêu thể loại và vị trí của đoạn/bài "${title}" trong chương trình Ngữ văn.`,
      a: `Đây là đoạn sử thi dân gian (Ê-đê), thuộc mạch văn học dân gian; nhân vật trung tâm tiêu biểu là ${who}.`,
    },
    {
      q: `Hãy tóm tắt diễn biến chính của "${title}" theo các phần: mở đầu – phát triển – cao trào – kết thúc.`,
      a: `Mở đầu: tình huống gia đình/buôn làng của ${who}. Phát triển: ${enemy} gây họa, bắt người thân hoặc cướp phá. Cao trào: ${who} tập hợp lực lượng chiến đấu. Kết thúc: chiến thắng, cứu người thân, khẳng định chính nghĩa.`,
    },
    {
      q: `Xung đột giữa ${who} và ${enemy} được thể hiện như thế nào?`,
      a: `Xung đột quyền lợi và chính nghĩa: ${enemy} xâm phạm buôn làng/gia đình; ${who} đứng lên bảo vệ cộng đồng, chiến đấu và chiến thắng.`,
    },
    {
      q: `Phân tích ý nghĩa chiến thắng của ${who} trong bài "${title}".`,
      a: `Chiến thắng khẳng định sức mạnh người anh hùng và cộng đồng; bảo vệ chính nghĩa; thể hiện khát vọng tự do, hạnh phúc của dân tộc trong sử thi.`,
    },
    {
      q: `Chỉ ra một số đặc điểm nghệ thuật của đoạn sử thi vừa học.`,
      a: `Cốt truyện giàu kịch tính; nhân vật mang phẩm chất siêu phàm; ngôn ngữ trang trọng, phóng đại; có yếu tố thần kỳ.`,
    },
    {
      q: `Qua hình tượng ${who}, em rút ra thông điệp nhân văn gì?`,
      a: `Đề cao lòng dũng cảm, trách nhiệm với cộng đồng, tinh thần chính nghĩa và khát vọng bảo vệ cuộc sống tốt đẹp.`,
    },
  ].concat(
    beats.length
      ? [{ q: `Liên hệ nhanh: ${beats[0]} Em hãy giải thích bằng 3–4 câu.`, a: `Dựa vào diễn biến trong bài để làm rõ ý trên bằng dẫn chứng cụ thể về hành động của ${who}.` }]
      : []
  );
}

function buildAnswers(title, names, beats, repairedContext, enrichment) {
  if (enrichment?.tomTat?.length) {
    return {
      tomTat: enrichment.tomTat,
      yNghia: enrichment.yNghia?.length ? enrichment.yNghia : [
        'Khẳng định giá trị nội dung của tác phẩm theo SGK.',
        'Làm nổi bật tư tưởng nhân đạo / thông điệp bài học.',
      ],
      ngheThuat: enrichment.ngheThuat?.length ? enrichment.ngheThuat : [
        'Hình ảnh, từ ngữ giàu sức gợi.',
        'Biện pháp tu từ đặc sắc, ngôn ngữ gần gũi.',
      ],
    };
  }

  const who = names.find((n) => /Đăm Săn|Đăm/i.test(n)) || names[0] || 'nhân vật chính';
  const wife = names.filter((n) => /Hơ|vợ/i.test(n)).join(', ') || 'người thân';
  const enemy = names.find((n) => /Mtao|Mxây/i.test(n)) || 'thủ lĩnh địch';
  const isBanhTroi =
    /bánh trôi|banh troi|Hồ Xuân Hương/i.test(`${title} ${repairedContext}`) ||
    names.includes('Hồ Xuân Hương') ||
    names.includes('Bánh trôi nước');

  const summaryParts = [];
  if (isBanhTroi) {
    summaryParts.push(
      `Bài thơ "Bánh trôi nước" của Hồ Xuân Hương thuộc thơ Nôm Đường luật, mở đầu bằng mô típ dân gian "Thân em…".`
    );
    summaryParts.push(
      `Nghĩa tả thực: hình ảnh chiếc bánh trôi trắng, tròn, chìm nổi theo dòng nước; bị bàn tay người nặn chi phối.`
    );
    summaryParts.push(
      `Nghĩa ẩn dụ: vẻ đẹp hình thể và phẩm chất trong trắng, sắt son của người phụ nữ; thân phận chìm nổi, phụ thuộc trong xã hội phong kiến.`
    );
    summaryParts.push(
      `Giá trị nhân đạo: ca ngợi phẩm chất thủy chung ("tấm lòng son") và cảm thương số phận người phụ nữ.`
    );
  } else if (names.includes('Đăm Săn') || /Đăm Săn|Dam San|Ddm Sdn/i.test(repairedContext + title)) {
    summaryParts.push(
      `Đăm Săn là tù trưởng anh hùng trong sử thi Ê-đê. Đoạn/bài "${title}" tập trung diễn biến xung đột với ${enemy}.`
    );
    summaryParts.push(
      `Sau khi Đăm Săn thành vợ chồng với ${wife || 'Hơ Nhị và Hơ Bhí'}, ${enemy} gây họa, bắt người thân / cướp phá buôn làng.`
    );
    summaryParts.push(
      `Đăm Săn tập hợp dân làng, chiến đấu, chiến thắng ${enemy}, cứu được người thân và thu phục của cải, đất đai.`
    );
    summaryParts.push(
      `Cốt truyện còn gắn yếu tố thần kỳ (xin thuốc thần, lên trời gặp thần Mặt Trời…), làm nổi bật sức mạnh và khát vọng của người anh hùng sử thi.`
    );
  } else {
    summaryParts.push(`Nội dung trung tâm của bài "${title}" xoay quanh ${who} và các sự kiện chính được ghi trong SGK.`);
    if (beats.length) summaryParts.push(...beats);
  }

  if (isBanhTroi) {
    return {
      tomTat: summaryParts,
      yNghia: [
        'Phản ánh thân phận chìm nổi, bấp bênh của người phụ nữ trong xã hội cũ.',
        'Ca ngợi vẻ đẹp hình thể và phẩm chất trong trắng, sắt son, thủy chung.',
        'Thể hiện tinh thần nhân đạo sâu sắc của Hồ Xuân Hương.',
      ],
      ngheThuat: [
        'Mô típ dân gian "Thân em…"; hình ảnh ẩn dụ đa nghĩa (bánh trôi – người phụ nữ).',
        'Ngôn ngữ giản dị, gần gũi; thành ngữ "bảy nổi ba chìm", "tấm lòng son".',
        'Kết hợp tả thực và ẩn dụ tạo chiều sâu cảm xúc.',
      ],
    };
  }

  return {
    tomTat: summaryParts,
    yNghia: [
      `Ca ngợi người anh hùng và sức mạnh cộng đồng.`,
      `Đề cao chính nghĩa, tinh thần bảo vệ buôn làng / gia đình.`,
      `Thể hiện đặc trưng sử thi: nhân vật siêu phàm, xung đột lớn, yếu tố thần kỳ.`,
    ],
    ngheThuat: [
      `Cốt truyện giàu kịch tính, xung đột rõ.`,
      `Ngôn ngữ kể sử thi, hình ảnh phóng đại, không khí trang nghiêm.`,
      `Kết hợp yếu tố đời thường và thần kỳ.`,
    ],
  };
}

function buildDefaultQuestionsPoetry(title) {
  return [
    {
      q: `Khi làm bài thơ "${title}", tác giả đã "giao tiếp" với người đọc về vấn đề gì? Nhằm mục đích gì?`,
      a: 'Về vẻ đẹp, phẩm chất và thân phận người phụ nữ; nhằm ca ngợi phẩm chất cao đẹp đồng thời bày tỏ niềm cảm thương trước số phận bất công.',
    },
    {
      q: `Chỉ ra hai lớp nghĩa (tả thực và ẩn dụ) của hình ảnh trung tâm trong bài thơ.`,
      a: 'Tả thực: hình ảnh bánh trôi / sự vật gần gũi. Ẩn dụ: hình tượng người phụ nữ với vẻ đẹp và thân phận chìm nổi.',
    },
    {
      q: `Phân tích câu thơ thể hiện phẩm chất sắt son, thủy chung của nhân vật trữ tình.`,
      a: 'Dù hoàn cảnh, ngoại lực chi phối ("rắn nát mặc dầu tay kẻ nặn"), nhân vật vẫn giữ "tấm lòng son" – phẩm chất thủy chung, trong sáng.',
    },
    {
      q: `Nêu giá trị nhân đạo của bài thơ.`,
      a: 'Cảm thông với số phận người phụ nữ; trân trọng, đề cao vẻ đẹp phẩm chất của họ trong xã hội phong kiến.',
    },
    {
      q: `Chỉ ra các biện pháp nghệ thuật đặc sắc của bài thơ.`,
      a: 'Mô típ dân gian, ẩn dụ đa nghĩa, ngôn ngữ bình dị giàu sức gợi, kết hợp tả thực và biểu tượng.',
    },
  ];
}

function pickQuestions(title, names, beats, repairedContext, enrichment) {
  if (enrichment?.questions?.length >= 3) {
    return enrichment.questions.map((item) =>
      typeof item === 'string' ? { q: item, a: 'Trả lời dựa trên nội dung bài học và dẫn chứng trong văn bản.' } : item
    );
  }
  if (/bánh trôi|Hồ Xuân Hương/i.test(`${title} ${repairedContext}`) || names.includes('Hồ Xuân Hương')) {
    return buildDefaultQuestionsPoetry(title);
  }
  const topicHints = [title, ...names, 'Đăm Săn', 'Mtao', 'sử thi', 'anh hùng'].filter(Boolean);
  const raw = extractQuestions(repairedContext, 8, topicHints);
  const clean = raw.filter((q) => !isGarbledText(q) && q.length >= 30);
  if (clean.length >= 4) {
    return clean.map((q, i) => ({
      q,
      a:
        i === 0
          ? `Bám SGK: nêu thể loại, nhân vật (${names.slice(0, 3).join(', ') || 'nhân vật chính'}) và hoàn cảnh đoạn trích.`
          : `Trả lời dựa trên diễn biến trong đoạn; nêu dẫn chứng cụ thể rồi khái quát ý nghĩa.`,
    }));
  }
  return buildDefaultQuestions(title, names, beats);
}

function generateLiteraturePlan(params) {
  const { title, subject, grade, duration, difficulty, topic, context, enrichment } = params;
  const repaired = repairPdfText(context || '');
  const names = extractProperNames(`${title} ${topic} ${repaired}`);
  // Bổ sung tên riêng từ enrichment/title
  if (/Hồ Xuân Hương|bánh trôi/i.test(`${title} ${topic}`)) {
    if (!names.includes('Hồ Xuân Hương')) names.push('Hồ Xuân Hương');
    if (!names.includes('Bánh trôi nước')) names.push('Bánh trôi nước');
  }
  const beats = extractNarrativeBeats(repaired);
  const questions = pickQuestions(title, names, beats, repaired, enrichment);
  const answers = buildAnswers(title, names, beats, repaired, enrichment);

  const totalMin = duration * 45;
  const m1 = minutes(duration, 0.12);
  const m2 = minutes(duration, 0.48);
  const m3 = minutes(duration, 0.28);
  const m4 = totalMin - m1 - m2 - m3;

  const nameLine = names.length ? names.join(', ') : 'nhân vật / hình tượng trong bài';
  const isPoetry =
    /bánh trôi|Hồ Xuân Hương|thơ Nôm|trữ tình/i.test(`${title} ${topic} ${repaired}`) ||
    names.includes('Hồ Xuân Hương');

  const kickoffAsk = isPoetry
    ? `*“Em biết những câu ca dao nào mở đầu bằng ‘Thân em…’? Cảm nhận chung của em là gì?”*`
    : `*“Em biết gì về sử thi / nhân vật ${names.find((n) => /Đăm Săn/i.test(n)) || 'anh hùng'}?”*`;
  const kickoffGoal = isPoetry
    ? 'Tạo tâm thế; kích hoạt hiểu biết về thơ Nôm / hình tượng người phụ nữ.'
    : 'Tạo tâm thế; kích hoạt hiểu biết về sử thi / người anh hùng.';
  const step3 = isPoetry
    ? `- **GV** gọi HS hoàn thiện bảng: *Nghĩa tả thực – Nghĩa ẩn dụ* theo từng câu thơ.\n- **HS** làm việc nhóm (3–4 em), trình bày.`
    : `- **GV** gọi HS trình bày sơ đồ: *Mở đầu → Phát triển → Cao trào → Kết thúc*.\n- **HS** hoàn thiện sơ đồ nhóm (3–4 em).`;

  return `# GIÁO ÁN ĐIỆN TỬ
## Theo Công văn số 5512/BGDĐT-GDTrH (môn Ngữ văn)

---

## I. THÔNG TIN CHUNG
| Mục | Nội dung |
|---|---|
| **Tên bài dạy** | ${title} |
| **Môn học** | ${subject || 'Ngữ văn'} |
| **Lớp** | ${grade || 'Lớp 10'} |
| **Thời lượng** | ${duration} tiết (${totalMin} phút) |
| **Độ khó** | ${difficulty} |
| **Chủ đề** | ${topic || title} |
| **Nhân vật / yếu tố then chốt** | ${nameLine} |

---

## II. MỤC TIÊU DẠY HỌC

### 1. Kiến thức
${
  (enrichment?.kienThuc?.length
    ? enrichment.kienThuc
    : [
        `Nêu được thể loại, vị trí bài "${title}" trong chương trình Ngữ văn.`,
        `Tóm tắt / cảm nhận được nội dung, hình tượng trung tâm của bài.`,
        `Phân tích được giá trị nội dung và nghệ thuật tiêu biểu.`,
        `Trả lời được hệ thống câu hỏi định hướng gắn với văn bản.`,
      ]
  )
    .map((x) => `- ${x}`)
    .join('\n')
}

### 2. Năng lực
- **Ngôn ngữ:** đọc – hiểu, tóm tắt, trình bày ý kiến trước lớp.
- **Văn học:** phân tích hình tượng, chi tiết tiêu biểu, chủ đề tư tưởng.
- **Tự chủ & hợp tác:** làm việc nhóm, phản biện, hoàn thành phiếu học tập.
- **Giải quyết vấn đề:** liên hệ thông điệp bài học với đời sống.

### 3. Phẩm chất
- Yêu cái đẹp, trân trọng di sản văn học dân tộc.
- Trung thực, trách nhiệm trong học tập.
- ${isPoetry ? 'Nhân ái, cảm thông với số phận người phụ nữ; trân trọng phẩm chất thủy chung.' : 'Lòng dũng cảm, tinh thần chính nghĩa (qua hình tượng người anh hùng).'}

---

## III. THIẾT BỊ DẠY HỌC
- SGK Ngữ văn ${grade || '10'}; máy chiếu / bảng tương tác.
- Phiếu học tập cá nhân + nhóm (có câu hỏi đính kèm cuối giáo án).
- ${isPoetry ? 'Tranh/minh họa bài thơ; bảng phụ 2 lớp nghĩa.' : 'Sơ đồ diễn biến cốt truyện / tranh minh họa nhân vật (nếu có).'}

---

## IV. TIẾN TRÌNH DẠY HỌC

### Hoạt động 1. Mở đầu / Khởi động (${m1} phút)
**a) Mục tiêu:** ${kickoffGoal}  
**b) Nội dung:** Gợi mở vào bài "${title}".  
**c) Sản phẩm:** Câu trả lời miệng ngắn của học sinh.  
**d) Tổ chức:**
1. **GV** ổn định lớp, kiểm tra bài cũ (1–2 câu).
2. **GV** chiếu/ghi tên bài, hỏi: ${kickoffAsk}
3. **HS** chia sẻ; GV dẫn dắt vào nhiệm vụ tiết học.

### Hoạt động 2. Hình thành kiến thức mới (${m2} phút)
**a) Mục tiêu:** Chiếm lĩnh nội dung, hình tượng, ý nghĩa bài học.  
**b) Nội dung:** Đọc hiểu – phân tích – khái quát.  
**c) Sản phẩm:** ${isPoetry ? 'Phiếu phân tích 2 lớp nghĩa; ý phát biểu của HS.' : 'Sơ đồ diễn biến; ý phân tích nhân vật trên phiếu.'}  
**d) Tổ chức:**

#### Bước 1. Định hướng
- **GV** nêu nhiệm vụ: đọc văn bản SGK "${title}".
- **HS** mở SGK / theo dõi đoạn trích trên chiếu.

#### Bước 2. Xây dựng kiến thức
**1) Nội dung trọng tâm:**
${answers.tomTat.map((x, i) => `${i + 1}. ${x}`).join('\n')}

**2) Ý nghĩa nội dung:**
${answers.yNghia.map((x) => `- ${x}`).join('\n')}

**3) Nét nghệ thuật:**
${answers.ngheThuat.map((x) => `- ${x}`).join('\n')}

#### Bước 3. Luyện tập nhận biết trong tiết
${step3}

### Hoạt động 3. Luyện tập – vận dụng (${m3} phút)
**a) Mục tiêu:** Trả lời hệ thống câu hỏi bài học (bám SGK).  
**b) Nội dung:** Câu hỏi nhận biết – thông hiểu – vận dụng.  
**c) Sản phẩm:** Phiếu học tập đã trả lời.  
**d) Tổ chức:**
- **GV** giao phiếu (mức độ ${difficulty}); theo dõi, gợi ý.
- **HS** làm cá nhân 5–7 phút, thảo luận nhóm, đại diện trình bày.
- **GV** chốt ý đúng / bổ sung.

### Hoạt động 4. Vận dụng / Tìm tòi – củng cố (${m4} phút)
**a) Mục tiêu:** Khái quát bài; giao nhiệm vụ về nhà.  
**b) Nội dung:** Thông điệp nhân văn; liên hệ thực tiễn.  
**c) Sản phẩm:** 2–3 câu tự đánh giá + bài tập về nhà.  
**d) Tổ chức:**
- **GV** hệ thống: phẩm chất anh hùng + giá trị sử thi.
- **HS** nêu 1 điều tâm đắc nhất của bài.
- **GV** giao BTVN (phần dưới).

---

## V. HỆ THỐNG CÂU HỎI ĐỊNH HƯỚNG & GỢI Ý TRẢ LỜI
*(Câu hỏi sư phạm bám mạch bài "${title}" — đã loại bỏ đoạn PDF lỗi font / lệch chủ đề)*

${questions
  .map(
    (item, i) => `### Câu ${i + 1}. ${item.q}
**Gợi ý trả lời:** ${item.a}
`
  )
  .join('\n')}

---

## VI. PHIẾU HỌC TẬP (GỢI Ý IN PHÁT)
1. Lập sơ đồ diễn biến "${title}".
2. Ghi 3 phẩm chất của nhân vật chính kèm dẫn chứng.
3. Trả lời tối thiểu 04 câu hỏi phần V.
4. Viết đoạn 5–7 câu: *Vì sao chiến thắng trong bài có ý nghĩa với cộng đồng?*

---

## VII. HƯỚNG DẪN VỀ NHÀ
- Đọc lại đoạn SGK; học thuộc tóm tắt và ý nghĩa.
- Chuẩn bị: so sánh ngắn Đăm Săn với một hình tượng anh hùng khác (nếu chương trình có).
- Làm lại các câu chưa hoàn thành trên phiếu.

---

## VIII. ĐIỀU CHỈNH SAU TIẾT DẠY
- [ ] Thời lượng các hoạt động phù hợp lớp thực tế
- [ ] HS trả lời được hệ thống câu hỏi cốt lõi
- [ ] Cần bổ sung tranh / audio / video minh họa
- [ ] Rút kinh nghiệm phần nào còn khó với HS (${difficulty})
`;
}

function generateGenericPlan(params) {
  const { title, subject, grade, duration, difficulty, topic, context, enrichment } = params;
  const cleaned = require('./textRepair').cleanContextForTeaching(context || '', 4000);
  const totalMin = duration * 45;
  const m1 = minutes(duration, 0.1);
  const m2 = minutes(duration, 0.45);
  const m3 = minutes(duration, 0.3);
  const m4 = totalMin - m1 - m2 - m3;

  const kienThuc =
    enrichment?.kienThuc?.length >= 2
      ? enrichment.kienThuc
      : [
          `Nêu và phát biểu được nội dung trọng tâm của bài "${title}".`,
          `Giải thích được các khái niệm / đại lượng / hiện tượng then chốt liên quan.`,
          `Vận dụng kiến thức để giải bài tập / tình huống mức ${difficulty}.`,
        ];

  const noiDung =
    enrichment?.noiDungTrongTam?.length >= 2
      ? enrichment.noiDungTrongTam
      : enrichment?.tomTat?.length
        ? enrichment.tomTat
        : [
            `Ôn nhanh kiến thức liên quan và nêu vấn đề của bài "${title}".`,
            `Xây dựng / phát biểu định luật hoặc quy tắc trọng tâm (bám SGK).`,
            `Phân tích ví dụ / thí nghiệm minh họa trong học liệu.`,
            `Rút ra điều kiện áp dụng và ý nghĩa thực tiễn.`,
          ];

  const moDau =
    enrichment?.tinhHuongMoDau ||
    `GV nêu tình huống thực tế / thí nghiệm ngắn gắn với "${topic || title}", HS dự đoán rồi đối chiếu với kiến thức sắp học.`;

  const thietBi = enrichment?.thietBi?.length
    ? enrichment.thietBi
    : ['SGK / học liệu số đã upload', 'Máy chiếu hoặc bảng tương tác', 'Phiếu học tập nhóm', 'Đồ dùng thí nghiệm / mô hình (nếu có)'];

  let questions = [];
  if (enrichment?.questions?.length) {
    questions = enrichment.questions.map((item) =>
      typeof item === 'string'
        ? { q: item, a: 'Trả lời bám kiến thức bài và dẫn chứng/SGK.' }
        : item
    );
  }
  if (questions.length < 3) {
    const rawQs = extractQuestions(cleaned, 6, [title, topic].filter(Boolean));
    const extra = rawQs
      .filter((q) => !isGarbledText(q))
      .slice(0, 4)
      .map((q) => ({ q, a: 'HS trình bày; GV chốt theo SGK.' }));
    questions = [...questions, ...extra];
  }
  if (questions.length < 3) {
    questions = [
      { q: `Em hãy nêu nội dung chính của bài "${title}".`, a: 'Trình bày ngắn gọn các ý cốt lõi theo SGK.' },
      { q: `Giải thích một khái niệm / đại lượng then chốt trong bài.`, a: 'Nêu định nghĩa, đơn vị (nếu có) và ý nghĩa.' },
      { q: `Vận dụng kiến thức để giải một bài tập mức ${difficulty}.`, a: 'Nêu dữ kiện – công thức – tính toán – kết luận.' },
      { q: `Nêu điều kiện áp dụng / lưu ý khi dùng kiến thức bài học.`, a: 'Chỉ ra giới hạn, giả thiết cần có.' },
    ];
  }

  const qBlock = questions
    .slice(0, 6)
    .map((item, i) => `${i + 1}. **${item.q}**\n   *Gợi ý:* ${item.a || 'Bám SGK.'}`)
    .join('\n');

  return `# GIÁO ÁN ĐIỆN TỬ
## Theo Công văn số 5512/BGDĐT-GDTrH

---

## I. THÔNG TIN CHUNG
| Mục | Nội dung |
|---|---|
| **Tên bài dạy** | ${title} |
| **Môn học** | ${subject || 'Chưa xác định'} |
| **Lớp** | ${grade || 'Chưa xác định'} |
| **Thời lượng** | ${duration} tiết (${totalMin} phút) |
| **Độ khó** | ${difficulty} |
| **Chủ đề** | ${topic || title} |

---

## II. MỤC TIÊU DẠY HỌC
### 1. Kiến thức
${kienThuc.map((x) => `- ${x}`).join('\n')}

### 2. Năng lực
- Tự chủ và tự học; giao tiếp và hợp tác; giải quyết vấn đề và sáng tạo.
- Năng lực đặc thù môn ${subject || 'học'}: quan sát, phân tích, suy luận, vận dụng.

### 3. Phẩm chất
- Trung thực, trách nhiệm trong học tập và làm thí nghiệm / bài tập.
- Yêu thích khám phá khoa học, tôn trọng bằng chứng.

---

## III. THIẾT BỊ DẠY HỌC
${thietBi.map((x) => `- ${x}`).join('\n')}

---

## IV. TIẾN TRÌNH DẠY HỌC

### 1. Hoạt động mở đầu (${m1} phút)
- **Mục tiêu:** Tạo hứng thú, kết nối bài cũ – bài mới.
- **Tình huống / câu hỏi mở:** ${moDau}
- **GV:** Kiểm tra bài cũ; giao nhiệm vụ quan sát / dự đoán.
- **HS:** Trả lời miệng, nêu hiểu biết ban đầu.
- **Sản phẩm:** Câu trả lời ngắn của HS.

### 2. Hình thành kiến thức mới (${m2} phút)
- **Mục tiêu:** Chiếm lĩnh kiến thức mới của bài "${title}".
- **GV:** Tổ chức đọc SGK / quan sát thí nghiệm / thảo luận nhóm; hệ thống hóa bảng phụ.
- **HS:** Ghi chép, thảo luận, trình bày.
- **Nội dung trọng tâm (đã biên soạn sư phạm, không dán OCR thô):**
${noiDung.map((k, i) => `${i + 1}. ${k}`).join('\n')}

### 3. Luyện tập – vận dụng (${m3} phút)
- **Mục tiêu:** Củng cố và vận dụng mức ${difficulty}.
- **GV:** Giao phiếu học tập; nhận xét – chốt kiến thức.
- **HS:** Làm bài cá nhân / nhóm, báo cáo.
- **Câu hỏi / bài tập định hướng:**
${qBlock}

### 4. Vận dụng / tìm tòi – củng cố (${m4} phút)
- **GV:** Hệ thống sơ đồ kiến thức; giao BTVN gắn thực tiễn.
- **HS:** Tự đánh giá mức độ đạt mục tiêu tiết học.

---

## V. HƯỚNG DẪN VỀ NHÀ
- Học lại phần kiến thức trọng tâm; hoàn thành bài tập chưa làm trên phiếu.
- Chuẩn bị bài sau theo hướng dẫn của giáo viên.

---

## VI. ĐIỀU CHỈNH SAU TIẾT DẠY
- [ ] Phù hợp thời lượng
- [ ] HS đạt mục tiêu kiến thức – năng lực
- [ ] Cần bổ sung ví dụ / thí nghiệm / tư liệu
`;
}

function generateLessonPlanLocal(params) {
  if (isLiterature(params.subject, params.title, params.topic)) {
    return generateLiteraturePlan(params);
  }
  return generateGenericPlan(params);
}

module.exports = {
  generateLessonPlanLocal,
  isLiterature,
};
