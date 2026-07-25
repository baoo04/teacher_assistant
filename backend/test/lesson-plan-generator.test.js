/**
 * Kiểm thử bộ sinh giáo án — tập trung vào nhánh Ngữ văn.
 *
 * Lỗi được khóa lại: giáo án của MỌI văn bản văn học không phải thơ đều bị dựng
 * theo khung sử thi Ê-đê (hỏi HS về sử thi, giao bài so sánh với Đăm Săn), kể cả
 * khi LLM đã trả về nội dung đúng bài.
 */

const test = require('node:test');
const assert = require('node:assert/strict');

const { generateLessonPlanLocal, isLiterature } = require('../src/services/lessonPlanGenerator');
const { extractProperNames } = require('../src/services/textRepair');

/** Từ khóa chỉ được xuất hiện khi bài học thực sự thuộc thể loại đó. */
const EPIC_WORDS = ['Đăm Săn', 'Mtao', 'sử thi', 'Ê-đê', 'tù trưởng', 'buôn làng', 'anh hùng'];
const POETRY_WORDS = ['Hồ Xuân Hương', 'Bánh trôi', 'Thân em', 'thơ Nôm'];

function leaks(markdown, words) {
  return words.filter((w) => new RegExp(w, 'i').test(markdown));
}

function plan(overrides = {}) {
  return generateLessonPlanLocal({
    subject: 'Ngữ văn',
    grade: 'Lớp 11',
    duration: 2,
    difficulty: 'trung bình',
    context: '',
    sources: [],
    enrichment: null,
    ...overrides,
  });
}

const CHI_PHEO_ENRICHMENT = {
  kienThuc: ['Hiểu bi kịch tha hóa của Chí Phèo'],
  noiDungTrongTam: ['Hoàn cảnh xuất thân', 'Quá trình tha hóa', 'Bi kịch bị từ chối'],
  tinhHuongMoDau: 'GV cho HS xem tranh làng Vũ Đại và nêu cảm nhận về làng quê trước 1945.',
  thietBi: ['SGK Ngữ văn 11'],
  tomTat: ['Chí Phèo bị bỏ rơi từ nhỏ, lớn lên làm canh điền.', 'Ra tù, Chí bị tha hóa.'],
  yNghia: ['Tố cáo xã hội thực dân phong kiến.'],
  ngheThuat: ['Nghệ thuật miêu tả tâm lí bậc thầy.', 'Kết cấu vòng tròn.'],
  questions: [
    { q: 'Phân tích quá trình tha hóa của Chí Phèo.', a: 'Từ canh điền đến lưu manh.' },
    { q: 'Ý nghĩa chi tiết bát cháo hành?', a: 'Khơi dậy phần người trong Chí.' },
    { q: 'Vì sao Chí giết Bá Kiến rồi tự sát?', a: 'Bế tắc, không thể làm người lương thiện.' },
  ],
};

// ---------------------------------------------------------------------------
// Truyện / văn xuôi: không được mang khung sử thi
// ---------------------------------------------------------------------------

test('giáo án Chí Phèo có enrichment LLM không mang nội dung sử thi', () => {
  const md = plan({ title: 'Chí Phèo', topic: 'Chí Phèo', enrichment: CHI_PHEO_ENRICHMENT });
  assert.deepEqual(leaks(md, EPIC_WORDS), [], 'rò rỉ từ khóa sử thi');
  assert.deepEqual(leaks(md, POETRY_WORDS), [], 'rò rỉ nội dung thơ Hồ Xuân Hương');
});

test('giáo án Chí Phèo dùng tình huống mở đầu do LLM soạn', () => {
  const md = plan({ title: 'Chí Phèo', topic: 'Chí Phèo', enrichment: CHI_PHEO_ENRICHMENT });
  assert.ok(md.includes('làng Vũ Đại'), 'phải dùng tinhHuongMoDau của LLM');
});

test('giáo án Chí Phèo dùng nội dung và câu hỏi của LLM', () => {
  const md = plan({ title: 'Chí Phèo', topic: 'Chí Phèo', enrichment: CHI_PHEO_ENRICHMENT });
  assert.ok(md.includes('Chí Phèo bị bỏ rơi từ nhỏ'));
  assert.ok(md.includes('bát cháo hành'));
  assert.ok(md.includes('Kết cấu vòng tròn'));
});

test('không có LLM, giáo án văn xuôi vẫn không mang khung sử thi', () => {
  // Đường dự phòng khi Gemini lỗi — chính lúc này lỗi cũ dễ lộ nhất
  const md = plan({ title: 'Vợ nhặt', topic: 'Vợ nhặt', enrichment: null });
  assert.deepEqual(leaks(md, EPIC_WORDS), []);
  assert.deepEqual(leaks(md, POETRY_WORDS), []);
});

test('không có LLM và học liệu có từ vợ/chồng/bắt vẫn không sinh mạch sử thi', () => {
  const md = plan({
    title: 'Vợ nhặt',
    topic: 'Vợ nhặt',
    context: 'Tràng lấy vợ trong những ngày đói. Người vợ theo Tràng về nhà. Bà cụ Tứ đón nhận.',
    enrichment: null,
  });
  assert.deepEqual(leaks(md, EPIC_WORDS), []);
});

// ---------------------------------------------------------------------------
// Đúng thể loại thì vẫn giữ khung phù hợp
// ---------------------------------------------------------------------------

test('bài sử thi thật vẫn dùng khung sử thi', () => {
  const md = plan({
    title: 'Chiến thắng Mtao Mxây',
    topic: 'sử thi Đăm Săn',
    grade: 'Lớp 10',
    enrichment: null,
  });
  assert.ok(/sử thi/i.test(md), 'bài sử thi phải nhắc tới sử thi');
});

test('bài thơ Hồ Xuân Hương vẫn dùng khung thơ', () => {
  const md = plan({ title: 'Bánh trôi nước', topic: 'Bánh trôi nước', grade: 'Lớp 8', enrichment: null });
  assert.ok(/Thân em|hai lớp nghĩa|ẩn dụ/i.test(md), 'bài thơ phải dùng khung phân tích thơ');
  assert.deepEqual(leaks(md, ['Đăm Săn', 'Mtao', 'tù trưởng']), []);
});

// ---------------------------------------------------------------------------
// extractProperNames: không khớp nhầm theo 4 ký tự đầu
// ---------------------------------------------------------------------------

test('tên bài có chữ "bánh" không bị gán Bánh trôi nước', () => {
  assert.deepEqual(extractProperNames('Bánh chưng bánh giầy'), []);
});

test('vẫn nhận được tên riêng trong văn bản PDF lỗi font', () => {
  assert.ok(extractProperNames('tac gia Ho Xuan Huong').includes('Hồ Xuân Hương'));
  assert.ok(extractProperNames('nhan vat Dam San').includes('Đăm Săn'));
});

test('giáo án Bánh chưng bánh giầy không mang nội dung Hồ Xuân Hương', () => {
  const md = plan({ title: 'Bánh chưng bánh giầy', topic: 'Bánh chưng bánh giầy', grade: 'Lớp 6' });
  assert.deepEqual(leaks(md, POETRY_WORDS), []);
});

// ---------------------------------------------------------------------------
// Phân loại môn
// ---------------------------------------------------------------------------

test('chỉ Ngữ văn đi vào nhánh văn học', () => {
  assert.equal(isLiterature('Ngữ văn', 'Chí Phèo', 'Chí Phèo'), true);
  for (const subject of ['Vật lý', 'Toán', 'Hóa học', 'Sinh học', 'Lịch sử', 'Địa lý', 'GDCD']) {
    assert.equal(isLiterature(subject, 'Bài 1', 'Bài 1'), false, `${subject} không nên vào nhánh văn`);
  }
});

test('giáo án môn khoa học dùng enrichment và không rò rỉ nội dung văn học', () => {
  const md = generateLessonPlanLocal({
    title: 'Định luật II Newton',
    subject: 'Vật lý',
    grade: 'Lớp 10',
    duration: 1,
    difficulty: 'trung bình',
    topic: 'Định luật II Newton',
    context: '',
    sources: [],
    enrichment: {
      kienThuc: ['Phát biểu định luật II Newton'],
      noiDungTrongTam: ['F = ma', 'Đơn vị và điều kiện áp dụng', 'Ví dụ thang máy'],
      tinhHuongMoDau: 'GV cho HS đẩy hộp nặng và hộp nhẹ, so sánh gia tốc.',
      questions: [
        { q: 'Tính gia tốc khi F=10N, m=2kg.', a: 'a = 5 m/s²' },
        { q: 'Đơn vị của lực?', a: 'Newton' },
        { q: 'Điều kiện áp dụng?', a: 'Hệ quy chiếu quán tính' },
      ],
    },
  });
  assert.ok(md.includes('đẩy hộp nặng'), 'phải dùng tinhHuongMoDau của LLM');
  assert.ok(md.includes('a = 5 m/s²'));
  assert.deepEqual(leaks(md, ['Đăm Săn', 'Mtao', 'sử thi', 'Hồ Xuân Hương']), []);
});
