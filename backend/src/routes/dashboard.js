const express = require('express');
const { query, queryOne } = require('../db');
const auth = require('../middleware/auth');

const router = express.Router();

router.get('/', auth, async (req, res) => {
  try {
    const uid = req.user.id;
    const documents = (await queryOne('SELECT COUNT(*) as c FROM documents WHERE user_id = ?', [uid])).c;
    const lessonPlans = (await queryOne('SELECT COUNT(*) as c FROM lesson_plans WHERE user_id = ?', [uid])).c;
    const exams = (await queryOne('SELECT COUNT(*) as c FROM exams WHERE user_id = ?', [uid])).c;
    const chats = (
      await queryOne('SELECT COUNT(*) as c FROM chat_messages WHERE user_id = ? AND role = ?', [uid, 'user'])
    ).c;

    const recentDocs = await query(
      `SELECT id, title, subject, grade, created_at FROM documents WHERE user_id = ? ORDER BY created_at DESC LIMIT 5`,
      [uid]
    );
    const recentPlans = await query(
      `SELECT id, title, subject, grade, created_at FROM lesson_plans WHERE user_id = ? ORDER BY created_at DESC LIMIT 5`,
      [uid]
    );
    const recentExams = await query(
      `SELECT id, title, subject, grade, created_at FROM exams WHERE user_id = ? ORDER BY created_at DESC LIMIT 5`,
      [uid]
    );

    res.json({
      stats: { documents, lessonPlans, exams, chats },
      recentDocs,
      recentPlans,
      recentExams,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Lỗi tải bảng điều khiển' });
  }
});

module.exports = router;
