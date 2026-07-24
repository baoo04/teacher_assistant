# EduCopilot — Trợ lý số thông minh đồng hành cùng giáo viên

Hệ thống AI hỗ trợ giáo viên soạn giáo án (chuẩn Công văn 5512), tạo đề thi theo ma trận, quản lý kho học liệu số và hỏi đáp kiến thức bằng RAG.

## Chạy bằng Docker (1 lệnh)

```bash
cd educopilot
docker compose up -d --build
```

| Dịch vụ | URL / Port |
|---------|------------|
| Web (FE) | http://localhost:8080 |
| API (BE) | http://localhost:5000 |
| MySQL | `localhost:3307` (trong container vẫn là 3306) |

Dừng:

```bash
docker compose down
```

## Kết nối MySQL Workbench

Tạo connection mới với thông tin:

| Field | Value |
|-------|-------|
| Connection Name | EduCopilot |
| Hostname | `127.0.0.1` |
| Port | `3307` |
| Username | `educopilot` |
| Password | `educopilot123` |
| Default Schema | `educopilot` |

Hoặc dùng root: `root` / `rootpass`.

Tables: `users`, `documents`, `chunks`, `lesson_plans`, `exams`, `chat_messages`.

## Tính năng

1. Đăng ký / Đăng nhập (JWT)
2. Kho học liệu số — upload PDF/DOCX/TXT, phân loại môn & khối
3. Soạn giáo án chuẩn 5512 — xuất Word
4. Tạo đề thi theo ma trận NB/TH/VD
5. Chatbot giáo vụ RAG

## Cấu trúc

```
educopilot/
├── docker-compose.yml
├── backend/
│   ├── Dockerfile
│   ├── sql/init.sql      # Schema MySQL
│   └── src/
└── frontend/
    ├── Dockerfile
    └── nginx.conf        # Proxy /api → backend
```

## (Tuỳ chọn) Bật LLM cho giáo án chuẩn

Không có API key vẫn gen được (engine local). Có key thì chất lượng câu chữ/câu hỏi tốt hơn nhiều.

1. Mở file `educopilot/.env`
2. Dán **một trong hai**:

```env
GEMINI_API_KEY=dán_key_gemini_vào_đây
```

hoặc

```env
OPENAI_API_KEY=sk-...
```

3. Lấy Gemini miễn phí: https://aistudio.google.com/apikey
4. Restart backend:

```bash
cd educopilot
docker compose up -d --force-recreate backend
```

5. Vào **Soạn giáo án** → gen lại bài.

Kiểm tra key đã vào container:

```bash
docker exec educopilot-backend printenv GEMINI_API_KEY
```


## Dev local (không Docker)

Cần MySQL đang chạy (hoặc chỉ bật service mysql trong compose), rồi:

```bash
# Terminal 1
cd backend && cp ../.env.example ../backend/.env  # chỉnh DB_HOST=127.0.0.1
npm install && npm run dev

# Terminal 2
cd frontend && npm install && npm run dev
```

Frontend dev: http://localhost:5173
