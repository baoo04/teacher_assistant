const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { query, queryOne } = require('../db');
const auth = require('../middleware/auth');

const router = express.Router();

router.post('/register', async (req, res) => {
  try {
    const { name, email, password, school, subject } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Vui lòng điền đầy đủ họ tên, email và mật khẩu' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Mật khẩu phải có ít nhất 6 ký tự' });
    }
    const exists = await queryOne('SELECT id FROM users WHERE email = ?', [email.toLowerCase()]);
    if (exists) return res.status(409).json({ message: 'Email đã được đăng ký' });

    const id = uuidv4();
    const hash = bcrypt.hashSync(password, 10);
    await query(
      `INSERT INTO users (id, name, email, password, school, subject) VALUES (?, ?, ?, ?, ?, ?)`,
      [id, name.trim(), email.toLowerCase().trim(), hash, school || '', subject || '']
    );

    const token = jwt.sign({ id, email: email.toLowerCase(), name }, process.env.JWT_SECRET, {
      expiresIn: '7d',
    });

    res.status(201).json({
      token,
      user: { id, name, email: email.toLowerCase(), school: school || '', subject: subject || '' },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Lỗi đăng ký tài khoản' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Vui lòng nhập email và mật khẩu' });
    }
    const user = await queryOne('SELECT * FROM users WHERE email = ?', [email.toLowerCase()]);
    if (!user || !bcrypt.compareSync(password, user.password)) {
      return res.status(401).json({ message: 'Email hoặc mật khẩu không đúng' });
    }
    const token = jwt.sign(
      { id: user.id, email: user.email, name: user.name },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );
    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        school: user.school,
        subject: user.subject,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Lỗi đăng nhập' });
  }
});

router.get('/me', auth, async (req, res) => {
  try {
    const user = await queryOne(
      'SELECT id, name, email, school, subject, created_at FROM users WHERE id = ?',
      [req.user.id]
    );
    if (!user) return res.status(404).json({ message: 'Không tìm thấy người dùng' });
    res.json({ user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Lỗi lấy thông tin người dùng' });
  }
});

router.put('/profile', auth, async (req, res) => {
  try {
    const { name, school, subject } = req.body;
    await query('UPDATE users SET name = ?, school = ?, subject = ? WHERE id = ?', [
      name || req.user.name,
      school || '',
      subject || '',
      req.user.id,
    ]);
    const user = await queryOne('SELECT id, name, email, school, subject FROM users WHERE id = ?', [
      req.user.id,
    ]);
    res.json({ user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Lỗi cập nhật hồ sơ' });
  }
});

module.exports = router;
