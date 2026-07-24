const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { query, parseJson } = require('../db');
const auth = require('../middleware/auth');
const { chatAnswer } = require('../services/aiService');

const router = express.Router();

router.get('/history', auth, async (req, res) => {
  try {
    const rows = await query(
      `SELECT id, role, content, sources, created_at FROM chat_messages
       WHERE user_id = ? ORDER BY created_at ASC LIMIT 100`,
      [req.user.id]
    );
    const messages = rows.map((m) => ({ ...m, sources: parseJson(m.sources, []) }));
    res.json({ messages });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Lỗi tải lịch sử chat' });
  }
});

router.delete('/history', auth, async (req, res) => {
  try {
    await query('DELETE FROM chat_messages WHERE user_id = ?', [req.user.id]);
    res.json({ message: 'Đã xóa lịch sử chat' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Lỗi xóa lịch sử chat' });
  }
});

router.post('/', auth, async (req, res) => {
  try {
    const { message } = req.body;
    if (!message || !message.trim()) {
      return res.status(400).json({ message: 'Vui lòng nhập câu hỏi' });
    }

    const userMsgId = uuidv4();
    await query(
      `INSERT INTO chat_messages (id, user_id, role, content, sources) VALUES (?, ?, 'user', ?, CAST('[]' AS JSON))`,
      [userMsgId, req.user.id, message.trim()]
    );

    const { answer, sources } = await chatAnswer(req.user.id, message.trim());

    const botMsgId = uuidv4();
    await query(
      `INSERT INTO chat_messages (id, user_id, role, content, sources) VALUES (?, ?, 'assistant', ?, ?)`,
      [botMsgId, req.user.id, answer, JSON.stringify(sources || [])]
    );

    res.json({
      userMessage: { id: userMsgId, role: 'user', content: message.trim() },
      assistantMessage: {
        id: botMsgId,
        role: 'assistant',
        content: answer,
        sources: sources || [],
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Lỗi xử lý câu hỏi' });
  }
});

module.exports = router;
