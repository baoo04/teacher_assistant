const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const { query, queryOne, withTransaction } = require('../db');
const auth = require('../middleware/auth');
const {
  extractTextDetailed,
  chunkText,
  detectSubjectAndGrade,
  summarizeText,
  MIN_TEXT_LEN,
} = require('../services/documentService');

const router = express.Router();

const uploadDir = path.resolve(process.env.UPLOAD_DIR || path.join(__dirname, '..', '..', 'uploads'));
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const safe = file.originalname.replace(/[^a-zA-Z0-9._\-àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ\s]/g, '_');
    cb(null, `${Date.now()}-${safe}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 80 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/msword',
      'text/plain',
      'text/markdown',
    ];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(file.mimetype) || ['.pdf', '.docx', '.txt', '.md'].includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Chỉ hỗ trợ PDF, DOCX, TXT, MD'));
    }
  },
});

async function persistDocumentContent(tx, { id, userId, text, subject, grade, summary, title }) {
  const chunks = chunkText(text);
  await tx.query('DELETE FROM chunks WHERE document_id = ?', [id]);
  await tx.query(
    `UPDATE documents
     SET title = COALESCE(?, title), subject = ?, grade = ?, content = ?, summary = ?, status = 'ready'
     WHERE id = ?`,
    [title || null, subject, grade, text, summary, id]
  );
  for (let i = 0; i < chunks.length; i += 1) {
    const c = chunks[i];
    await tx.query(
      `INSERT INTO chunks (id, document_id, user_id, chunk_index, content, page_hint) VALUES (?, ?, ?, ?, ?, ?)`,
      [uuidv4(), id, userId, i, c.content, c.pageHint]
    );
  }
  return chunks.length;
}

async function finalizeDocumentFromFile({
  id,
  userId,
  filePath,
  mimeType,
  originalName,
  title,
  subjectHint,
  gradeHint,
}) {
  const extracted = await extractTextDetailed(filePath, mimeType, originalName, { allowOcr: true });
  const text = extracted.text || '';
  if (!text || text.length < MIN_TEXT_LEN) {
    await query(
      `UPDATE documents SET status = 'failed', summary = ? WHERE id = ? AND user_id = ?`,
      [
        'Không đọc được chữ (PDF scan OCR thất bại hoặc file hỏng). Thử “Đọc lại” hoặc dùng DOCX.',
        id,
        userId,
      ]
    );
    return { ok: false, text: '', method: extracted.method };
  }

  const detected = detectSubjectAndGrade(text, originalName);
  const subject = subjectHint || detected.subject;
  const grade = gradeHint || detected.grade;
  let summary = summarizeText(text, title);
  if (extracted.method === 'ocr') {
    const pages = extracted.ocrMeta?.pages || '?';
    const note = extracted.ocrMeta?.truncated
      ? ` (OCR ${pages} trang đầu — sách dài hơn giới hạn OCR_MAX_PAGES)`
      : ` (OCR ${pages} trang)`;
    summary = `${summary}${note}`.slice(0, 500);
  }

  const chunkCount = await withTransaction(async (tx) =>
    persistDocumentContent(tx, {
      id,
      userId,
      text,
      subject,
      grade,
      summary,
      title,
    })
  );

  return { ok: true, text, method: extracted.method, chunkCount, subject, grade, summary };
}

function runOcrJobInBackground(job) {
  setImmediate(async () => {
    try {
      console.log(`[OCR job] Bắt đầu document ${job.id}`);
      const result = await finalizeDocumentFromFile(job);
      console.log(
        `[OCR job] Xong ${job.id}: ok=${result.ok} method=${result.method} chars=${result.text?.length || 0}`
      );
    } catch (err) {
      console.error(`[OCR job] Lỗi ${job.id}:`, err.message);
      try {
        await query(
          `UPDATE documents SET status = 'failed', summary = ? WHERE id = ?`,
          [`OCR lỗi: ${err.message}`.slice(0, 500), job.id]
        );
      } catch {
        /* ignore */
      }
    }
  });
}

router.get('/', auth, async (req, res) => {
  try {
    const { q, subject, grade } = req.query;
    let sql = `SELECT d.id, d.title, d.original_name, d.mime_type, d.file_size, d.subject, d.grade,
                      d.summary, d.status, d.created_at,
                      CHAR_LENGTH(IFNULL(d.content, '')) AS content_length,
                      (SELECT COUNT(*) FROM chunks c WHERE c.document_id = d.id) AS chunk_count
               FROM documents d WHERE d.user_id = ?`;
    const params = [req.user.id];
    if (subject && subject !== 'all') {
      sql += ' AND d.subject = ?';
      params.push(subject);
    }
    if (grade && grade !== 'all') {
      sql += ' AND d.grade = ?';
      params.push(grade);
    }
    if (q) {
      sql += ' AND (d.title LIKE ? OR d.summary LIKE ? OR d.content LIKE ?)';
      const like = `%${q}%`;
      params.push(like, like, like);
    }
    sql += ' ORDER BY d.created_at DESC';
    const docs = await query(sql, params);
    res.json({ documents: docs });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Lỗi tải danh sách tài liệu' });
  }
});

router.get('/stats', auth, async (req, res) => {
  try {
    const totalRow = await queryOne('SELECT COUNT(*) as c FROM documents WHERE user_id = ?', [req.user.id]);
    const subjects = await query(
      `SELECT subject, COUNT(*) as count FROM documents WHERE user_id = ? GROUP BY subject ORDER BY count DESC`,
      [req.user.id]
    );
    const grades = await query(
      `SELECT grade, COUNT(*) as count FROM documents WHERE user_id = ? GROUP BY grade ORDER BY count DESC`,
      [req.user.id]
    );
    res.json({ total: totalRow.c, subjects, grades });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Lỗi thống kê tài liệu' });
  }
});

router.post('/upload', auth, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'Chưa chọn file tải lên' });

    const id = uuidv4();
    const title = ((req.body && req.body.title) || req.file.originalname).replace(/\.[^.]+$/, '');
    const subjectHint = (req.body && req.body.subject) || '';
    const gradeHint = (req.body && req.body.grade) || '';
    const isPdf =
      path.extname(req.file.originalname).toLowerCase() === '.pdf' ||
      req.file.mimetype === 'application/pdf';

    // Thử lớp chữ nhanh; PDF ảnh → OCR nền (không giữ request quá lâu)
    let quick;
    try {
      quick = await extractTextDetailed(req.file.path, req.file.mimetype, req.file.originalname, {
        allowOcr: false,
      });
    } catch (extractErr) {
      if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      return res.status(422).json({
        message: extractErr.message || 'Không đọc được nội dung file PDF/Word',
      });
    }

    const hasText = quick.text && quick.text.length >= MIN_TEXT_LEN && !quick.needsOcr;

    if (hasText) {
      const detected = detectSubjectAndGrade(quick.text, req.file.originalname);
      const subject = subjectHint || detected.subject;
      const grade = gradeHint || detected.grade;
      const summary = summarizeText(quick.text, title);
      const chunks = chunkText(quick.text);

      await withTransaction(async (tx) => {
        await tx.query(
          `INSERT INTO documents
           (id, user_id, title, original_name, filename, mime_type, file_size, subject, grade, content, summary, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ready')`,
          [
            id,
            req.user.id,
            title,
            req.file.originalname,
            req.file.filename,
            req.file.mimetype,
            req.file.size,
            subject,
            grade,
            quick.text,
            summary,
          ]
        );
        for (let i = 0; i < chunks.length; i += 1) {
          const c = chunks[i];
          await tx.query(
            `INSERT INTO chunks (id, document_id, user_id, chunk_index, content, page_hint) VALUES (?, ?, ?, ?, ?, ?)`,
            [uuidv4(), id, req.user.id, i, c.content, c.pageHint]
          );
        }
      });

      const doc = await queryOne(
        `SELECT id, title, original_name, mime_type, file_size, subject, grade, summary, status, created_at,
                CHAR_LENGTH(IFNULL(content, '')) AS content_length
         FROM documents WHERE id = ?`,
        [id]
      );

      return res.status(201).json({
        document: { ...doc, chunk_count: chunks.length },
        message: `Đã đọc và phân loại tài liệu thành ${chunks.length} đoạn kiến thức (~${Math.round(quick.text.length / 1000)}k ký tự)`,
        chunks: chunks.length,
      });
    }

    if (!isPdf) {
      if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      return res.status(422).json({
        message: 'Không trích xuất được chữ từ file. Với Word hãy dùng .docx; với PDF ảnh hệ thống sẽ OCR tự động.',
      });
    }

    // PDF scan → lưu metadata, OCR nền
    await query(
      `INSERT INTO documents
       (id, user_id, title, original_name, filename, mime_type, file_size, subject, grade, content, summary, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, 'processing')`,
      [
        id,
        req.user.id,
        title,
        req.file.originalname,
        req.file.filename,
        req.file.mimetype,
        req.file.size,
        subjectHint || 'Chung',
        gradeHint || 'Chung',
        'Đang OCR PDF ảnh (SGK scan)… Có thể mất vài–vài chục phút tùy số trang. Trang sẽ tự cập nhật khi xong.',
      ]
    );

    runOcrJobInBackground({
      id,
      userId: req.user.id,
      filePath: req.file.path,
      mimeType: req.file.mimetype,
      originalName: req.file.originalname,
      title,
      subjectHint,
      gradeHint,
    });

    const doc = await queryOne(
      `SELECT id, title, original_name, mime_type, file_size, subject, grade, summary, status, created_at,
              CHAR_LENGTH(IFNULL(content, '')) AS content_length
       FROM documents WHERE id = ?`,
      [id]
    );

    res.status(202).json({
      document: { ...doc, chunk_count: 0 },
      message:
        'Phát hiện PDF dạng ảnh (SGK mới). Đã nhận file và đang OCR tiếng Việt trên máy chủ — chờ trạng thái chuyển sang “Sẵn sàng”.',
      processing: true,
    });
  } catch (err) {
    console.error(err);
    if (req.file?.path && fs.existsSync(req.file.path)) {
      try {
        fs.unlinkSync(req.file.path);
      } catch {
        /* ignore */
      }
    }
    res.status(500).json({ message: err.message || 'Lỗi tải lên tài liệu' });
  }
});

router.get('/:id', auth, async (req, res) => {
  try {
    const doc = await queryOne('SELECT * FROM documents WHERE id = ? AND user_id = ?', [
      req.params.id,
      req.user.id,
    ]);
    if (!doc) return res.status(404).json({ message: 'Không tìm thấy tài liệu' });
    const chunkCount = await queryOne('SELECT COUNT(*) AS c FROM chunks WHERE document_id = ?', [doc.id]);
    const { content, filename, ...rest } = doc;
    res.json({
      document: {
        ...rest,
        filename,
        contentPreview: (content || '').slice(0, 8000),
        contentLength: (content || '').length,
        chunkCount: chunkCount?.c || 0,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Lỗi lấy tài liệu' });
  }
});

router.post('/:id/reprocess', auth, async (req, res) => {
  try {
    const doc = await queryOne('SELECT * FROM documents WHERE id = ? AND user_id = ?', [
      req.params.id,
      req.user.id,
    ]);
    if (!doc) return res.status(404).json({ message: 'Không tìm thấy tài liệu' });
    if (doc.status === 'processing') {
      return res.status(409).json({ message: 'Tài liệu đang OCR, vui lòng chờ xong rồi thử lại.' });
    }

    const filePath = path.join(uploadDir, doc.filename);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ message: 'File gốc không còn trên máy chủ, hãy tải lên lại' });
    }

    const isPdf =
      path.extname(doc.original_name || '').toLowerCase() === '.pdf' ||
      doc.mime_type === 'application/pdf';

    let quick;
    try {
      quick = await extractTextDetailed(filePath, doc.mime_type, doc.original_name, { allowOcr: false });
    } catch (err) {
      return res.status(422).json({ message: err.message || 'Không đọc được file' });
    }

    if (quick.text && quick.text.length >= MIN_TEXT_LEN && !quick.needsOcr) {
      const detected = detectSubjectAndGrade(quick.text, doc.original_name);
      const subject = (req.body && req.body.subject) || detected.subject;
      const grade = (req.body && req.body.grade) || detected.grade;
      const summary = summarizeText(quick.text, doc.title);
      const chunkCount = await withTransaction(async (tx) =>
        persistDocumentContent(tx, {
          id: doc.id,
          userId: req.user.id,
          text: quick.text,
          subject,
          grade,
          summary,
        })
      );
      const updated = await queryOne(
        `SELECT id, title, original_name, mime_type, file_size, subject, grade, summary, status, created_at,
                CHAR_LENGTH(IFNULL(content, '')) AS content_length
         FROM documents WHERE id = ?`,
        [doc.id]
      );
      return res.json({
        document: { ...updated, chunk_count: chunkCount },
        message: `Đã đọc lại thành công: ${chunkCount} đoạn (~${Math.round(quick.text.length / 1000)}k ký tự)`,
        chunks: chunkCount,
      });
    }

    if (!isPdf) {
      return res.status(422).json({
        message: 'Vẫn không đọc được chữ trong file. Hãy dùng .docx hoặc PDF có lớp chữ.',
      });
    }

    const body = req.body || {};
    const job = {
      id: doc.id,
      userId: req.user.id,
      filePath,
      mimeType: doc.mime_type,
      originalName: doc.original_name,
      title: doc.title,
      subjectHint: body.subject || doc.subject || '',
      gradeHint: body.grade || doc.grade || '',
    };

    await query(
      `UPDATE documents SET status = 'processing', content = '', summary = ? WHERE id = ?`,
      ['Đang OCR lại PDF ảnh…', doc.id]
    );
    await query('DELETE FROM chunks WHERE document_id = ?', [doc.id]);

    runOcrJobInBackground(job);

    res.status(202).json({
      message: 'Đã bắt đầu OCR lại PDF ảnh. Trạng thái sẽ cập nhật khi xong.',
      processing: true,
    });
  } catch (err) {
    console.error(err);
    // Tránh kẹt status=processing nếu lỗi giữa chừng
    try {
      if (req.params?.id) {
        await query(
          `UPDATE documents SET status = 'failed', summary = ? WHERE id = ? AND status = 'processing' AND CHAR_LENGTH(IFNULL(content,'')) = 0`,
          [`Lỗi đọc lại: ${err.message}`.slice(0, 500), req.params.id]
        );
      }
    } catch {
      /* ignore */
    }
    res.status(500).json({ message: err.message || 'Lỗi đọc lại tài liệu' });
  }
});

router.patch('/:id', auth, async (req, res) => {
  try {
    const doc = await queryOne('SELECT id FROM documents WHERE id = ? AND user_id = ?', [
      req.params.id,
      req.user.id,
    ]);
    if (!doc) return res.status(404).json({ message: 'Không tìm thấy tài liệu' });
    const { title, subject, grade } = req.body;
    await query(
      'UPDATE documents SET title = COALESCE(?, title), subject = COALESCE(?, subject), grade = COALESCE(?, grade) WHERE id = ?',
      [title || null, subject || null, grade || null, req.params.id]
    );
    const updated = await queryOne(
      `SELECT id, title, original_name, mime_type, file_size, subject, grade, summary, status, created_at,
              CHAR_LENGTH(IFNULL(content, '')) AS content_length
       FROM documents WHERE id = ?`,
      [req.params.id]
    );
    res.json({ document: updated });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Lỗi cập nhật tài liệu' });
  }
});

router.delete('/:id', auth, async (req, res) => {
  try {
    const doc = await queryOne('SELECT * FROM documents WHERE id = ? AND user_id = ?', [
      req.params.id,
      req.user.id,
    ]);
    if (!doc) return res.status(404).json({ message: 'Không tìm thấy tài liệu' });
    const filePath = path.join(uploadDir, doc.filename);
    await query('DELETE FROM documents WHERE id = ?', [doc.id]);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    res.json({ message: 'Đã xóa tài liệu' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Lỗi xóa tài liệu' });
  }
});

module.exports = router;
