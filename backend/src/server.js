require('dotenv').config();
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const path = require('path');
const fs = require('fs');
const { waitForDb } = require('./db');

const authRoutes = require('./routes/auth');
const documentRoutes = require('./routes/documents');
const lessonPlanRoutes = require('./routes/lessonPlans');
const examRoutes = require('./routes/exams');
const chatRoutes = require('./routes/chat');
const dashboardRoutes = require('./routes/dashboard');

const app = express();
const PORT = process.env.PORT || 5000;

const uploadDir = path.resolve(process.env.UPLOAD_DIR || path.join(__dirname, '..', 'uploads'));
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

app.use(cors());
app.use(morgan('dev'));
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    name: 'EduCopilot API',
    version: '1.0.0',
    database: 'mysql',
    message: 'Trợ lý số thông minh đồng hành cùng giáo viên',
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/lesson-plans', lessonPlanRoutes);
app.use('/api/exams', examRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/dashboard', dashboardRoutes);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({ message: err.message || 'Lỗi máy chủ' });
});

async function start() {
  await waitForDb();
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`\n🎓 EduCopilot API đang chạy tại http://localhost:${PORT}`);
    console.log(`   Health check: http://localhost:${PORT}/api/health\n`);
  });
}

start().catch((err) => {
  console.error('Không khởi động được server:', err);
  process.exit(1);
});
