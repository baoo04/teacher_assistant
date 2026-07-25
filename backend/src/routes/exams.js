const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { query, queryOne, parseJson } = require('../db');
const auth = require('../middleware/auth');
const { generateExam } = require('../services/aiService');
const { exportDocx } = require('../services/docxService');

const router = express.Router();

router.get('/', auth, async (req, res) => {
  try {
    const rows = await query(
      `SELECT id, title, subject, grade, exam_type, question_type, matrix, created_at
       FROM exams WHERE user_id = ? ORDER BY created_at DESC`,
      [req.user.id]
    );
    const exams = rows.map((e) => ({ ...e, matrix: parseJson(e.matrix, {}) }));
    res.json({ exams });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Lỗi tải danh sách đề thi' });
  }
});

router.get('/:id', auth, async (req, res) => {
  try {
    const exam = await queryOne('SELECT * FROM exams WHERE id = ? AND user_id = ?', [
      req.params.id,
      req.user.id,
    ]);
    if (!exam) return res.status(404).json({ message: 'Không tìm thấy đề thi' });
    res.json({
      exam: {
        ...exam,
        matrix: parseJson(exam.matrix, {}),
        sources: parseJson(exam.sources, []),
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Lỗi lấy đề thi' });
  }
});

router.post('/generate', auth, async (req, res) => {
  try {
    const {
      title,
      subject = '',
      grade = '',
      examType = '15 phút',
      questionType = 'trắc nghiệm',
      topic = '',
      matrix = { nhanBiet: 50, thongHieu: 30, vanDung: 20, total: 10 },
      documentId,
    } = req.body;
    if (!title) return res.status(400).json({ message: 'Vui lòng nhập tên đề thi' });
    if (!documentId) return res.status(400).json({ message: 'Vui lòng chọn học liệu để tạo đề thi' });

    const result = await generateExam(req.user.id, {
      title,
      subject,
      grade,
      examType,
      questionType,
      topic: topic || title,
      matrix,
      documentId,
    });

    const id = uuidv4();
    await query(
      `INSERT INTO exams (id, user_id, title, subject, grade, exam_type, question_type, matrix, content, sources)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        req.user.id,
        title,
        subject,
        grade,
        examType,
        questionType,
        JSON.stringify(matrix),
        result.content,
        JSON.stringify(result.sources),
      ]
    );

    res.status(201).json({
      exam: {
        id,
        title,
        subject,
        grade,
        examType,
        questionType,
        matrix,
        content: result.content,
        sources: result.sources,
        questions: result.questions,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Lỗi tạo đề thi' });
  }
});

router.get('/:id/export', auth, async (req, res) => {
  try {
    const exam = await queryOne('SELECT * FROM exams WHERE id = ? AND user_id = ?', [
      req.params.id,
      req.user.id,
    ]);
    if (!exam) return res.status(404).json({ message: 'Không tìm thấy đề thi' });
    const buffer = await exportDocx(exam.title, exam.content);
    const filename = `DeThi_${exam.title.replace(/[^\w\s\-]/g, '').slice(0, 40)}.docx`;
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`);
    res.send(buffer);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Lỗi xuất file Word' });
  }
});

router.delete('/:id', auth, async (req, res) => {
  try {
    const exam = await queryOne('SELECT id FROM exams WHERE id = ? AND user_id = ?', [
      req.params.id,
      req.user.id,
    ]);
    if (!exam) return res.status(404).json({ message: 'Không tìm thấy đề thi' });
    await query('DELETE FROM exams WHERE id = ?', [req.params.id]);
    res.json({ message: 'Đã xóa đề thi' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Lỗi xóa đề thi' });
  }
});

module.exports = router;
