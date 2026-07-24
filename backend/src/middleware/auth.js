const jwt = require('jsonwebtoken');

function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ message: 'Vui lòng đăng nhập để tiếp tục' });
  }
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET || 'educopilot_secret');
    req.user = payload;
    next();
  } catch {
    return res.status(401).json({ message: 'Phiên đăng nhập đã hết hạn' });
  }
}

module.exports = auth;
