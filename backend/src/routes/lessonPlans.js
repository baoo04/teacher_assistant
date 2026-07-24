const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { query, queryOne, parseJson } = require('../db');
const auth = require('../middleware/auth');
const { generateLessonPlan } = require('../services/aiService');
const { exportDocx, normalizeLessonHtml } = require('../services/docxService');

const router = express.Router();

router.get('/', auth, async (req, res) => {
  try {
    const plans = await query(
      `SELECT id, title, subject, grade, duration, difficulty, topic, created_at
       FROM lesson_plans WHERE user_id = ? ORDER BY created_at DESC`,
      [req.user.id]
    );
    res.json({ lessonPlans: plans });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Lỗi tải danh sách giáo án' });
  }
});

router.get('/:id', auth, async (req, res) => {
  try {
    const plan = await queryOne('SELECT * FROM lesson_plans WHERE id = ? AND user_id = ?', [
      req.params.id,
      req.user.id,
    ]);
    if (!plan) return res.status(404).json({ message: 'Không tìm thấy giáo án' });
    const content = normalizeLessonHtml(plan.content || '');
    // Tự sửa entity cũ trong DB (không chặn response nếu lỗi)
    if (content !== plan.content) {
      query('UPDATE lesson_plans SET content = ? WHERE id = ?', [content, plan.id]).catch(() => {});
    }
    res.json({
      lessonPlan: { ...plan, content, sources: parseJson(plan.sources, []) },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Lỗi lấy giáo án' });
  }
});

router.post('/generate', auth, async (req, res) => {
  try {
    const {
      title,
      subject = '',
      grade = '',
      duration = 1,
      difficulty = 'trung bình',
      topic = '',
    } = req.body;
    if (!title) return res.status(400).json({ message: 'Vui lòng nhập tên bài dạy' });

    const { content, sources } = await generateLessonPlan(req.user.id, {
      title,
      subject,
      grade,
      duration: Number(duration) || 1,
      difficulty,
      topic: topic || title,
    });

    const id = uuidv4();
    await query(
      `INSERT INTO lesson_plans (id, user_id, title, subject, grade, duration, difficulty, topic, content, sources)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        req.user.id,
        title,
        subject,
        grade,
        Number(duration) || 1,
        difficulty,
        topic || title,
        content,
        JSON.stringify(sources),
      ]
    );

    res.status(201).json({
      lessonPlan: {
        id,
        title,
        subject,
        grade,
        duration: Number(duration) || 1,
        difficulty,
        topic: topic || title,
        content,
        sources,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Lỗi sinh giáo án' });
  }
});

router.put('/:id', auth, async (req, res) => {
  try {
    const plan = await queryOne('SELECT * FROM lesson_plans WHERE id = ? AND user_id = ?', [
      req.params.id,
      req.user.id,
    ]);
    if (!plan) return res.status(404).json({ message: 'Không tìm thấy giáo án' });

    const { content, title } = req.body;
    const normalized = content != null ? normalizeLessonHtml(content) : null;
    await query(
      'UPDATE lesson_plans SET content = COALESCE(?, content), title = COALESCE(?, title) WHERE id = ?',
      [normalized, title || null, req.params.id]
    );
    const updated = await queryOne('SELECT * FROM lesson_plans WHERE id = ?', [req.params.id]);
    res.json({ lessonPlan: { ...updated, sources: parseJson(updated.sources, []) } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Lỗi cập nhật giáo án' });
  }
});

router.get('/:id/export', auth, async (req, res) => {
  try {
    const plan = await queryOne('SELECT * FROM lesson_plans WHERE id = ? AND user_id = ?', [
      req.params.id,
      req.user.id,
    ]);
    if (!plan) return res.status(404).json({ message: 'Không tìm thấy giáo án' });
    const buffer = await exportDocx(plan.title, normalizeLessonHtml(plan.content || ''));
    const filename = `GiaoAn_${plan.title.replace(/[^\w\s\-]/g, '').slice(0, 40)}.docx`;
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`);
    res.send(buffer);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message || 'Lỗi xuất file Word' });
  }
});

/** Xuất Word từ nội dung đang soạn (kèm ảnh vừa thêm, chưa cần Lưu). */
router.post('/:id/export', auth, async (req, res) => {
  try {
    const plan = await queryOne('SELECT * FROM lesson_plans WHERE id = ? AND user_id = ?', [
      req.params.id,
      req.user.id,
    ]);
    if (!plan) return res.status(404).json({ message: 'Không tìm thấy giáo án' });
    const content = normalizeLessonHtml(req.body?.content || plan.content || '');
    const buffer = await exportDocx(plan.title, content);
    const filename = `GiaoAn_${plan.title.replace(/[^\w\s\-]/g, '').slice(0, 40)}.docx`;
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`);
    res.send(Buffer.from(buffer));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message || 'Lỗi xuất file Word' });
  }
});

router.delete('/:id', auth, async (req, res) => {
  try {
    const plan = await queryOne('SELECT id FROM lesson_plans WHERE id = ? AND user_id = ?', [
      req.params.id,
      req.user.id,
    ]);
    if (!plan) return res.status(404).json({ message: 'Không tìm thấy giáo án' });
    await query('DELETE FROM lesson_plans WHERE id = ?', [req.params.id]);
    res.json({ message: 'Đã xóa giáo án' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Lỗi xóa giáo án' });
  }
});

module.exports = router;
