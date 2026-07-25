# 🎓 EduCopilot - Trợ lý số thông minh đồng hành cùng giáo viên

**EduCopilot** là một nền tảng hỗ trợ giáo viên quản lý học liệu, soạn thảo giáo án chuẩn Công văn 5512, tạo đề thi theo ma trận kiểm tra và trò chuyện tương tác (chatbot) để giải đáp nghiệp vụ sư phạm. Hệ thống tích hợp công nghệ RAG (Retrieval-Augmented Generation) kết hợp OCR mạnh mẽ giúp khai thác dữ liệu từ các tài liệu PDF sách giáo khoa, tài liệu giảng dạy dạng scan.

---

## 🛠️ Yêu cầu hệ thống (Prerequisites)

Trước khi bắt đầu, hãy đảm bảo máy tính của bạn đã cài đặt các công cụ sau:

- **Node.js**: Phiên bản **v20.x** trở lên.
- **Docker & Docker Compose**: Để khởi chạy nhanh toàn bộ môi trường (Khuyên dùng).
- **MySQL (v8.0+)**: (Chỉ cần nếu chạy local trực tiếp không qua Docker).
- **Poppler-utils & Tesseract OCR**: (Chỉ cần nếu chạy local trực tiếp và muốn sử dụng tính năng đọc sách giáo khoa PDF dạng ảnh quét).

---

## 🚀 Hướng dẫn khởi chạy dự án

Bạn có thể chạy dự án này bằng **2 cách**: Sử dụng **Docker Compose** (nhanh nhất, đã cài sẵn mọi công cụ OCR) hoặc chạy **Local Development** trên máy trực tiếp.

### Cách 1: Sử dụng Docker Compose (Khuyên dùng & Nhanh nhất)

Cách này sẽ tự động thiết lập MySQL, Backend (bao gồm cài sẵn Poppler + Tesseract OCR tiếng Việt) và Frontend (chạy qua Nginx).

#### Bước 1: Cấu hình biến môi trường
Mở file `docker-compose.yml` hoặc tạo một file `.env` ở thư mục gốc chứa các khóa API của bạn:
```env
OPENAI_API_KEY=your_openai_api_key_here
GEMINI_API_KEY=your_gemini_api_key_here
```
*(Hệ thống cần ít nhất một trong hai API Key trên để hoạt động).*

#### Bước 2: Khởi động hệ thống
Tại thư mục gốc của dự án, mở Terminal và chạy lệnh sau:
```bash
npm run docker:up
```
*Hoặc chạy trực tiếp lệnh Docker:*
```bash
docker compose up -d --build
```

#### Bước 3: Truy cập ứng dụng
Sau khi các dịch vụ khởi chạy thành công:
- **Giao diện người dùng (Frontend)**: [http://localhost:8080](http://localhost:8080)
- **Cổng API (Backend)**: [http://localhost:5000](http://localhost:5000) (Kiểm tra trạng thái tại: [http://localhost:5000/api/health](http://localhost:5000/api/health))
- **Cơ sở dữ liệu (MySQL)**: Mở trên cổng máy host `3307` (Tránh trùng với MySQL local mặc định `3306`). Bạn có thể dùng Workbench hoặc DBeaver kết nối qua cổng `3307` với tài khoản mặc định `educopilot` / mật khẩu `educopilot123`.

#### Các lệnh quản lý Docker hữu ích khác:
- **Xem logs hệ thống**: `npm run docker:logs` (hoặc `docker compose logs -f`)
- **Dừng hệ thống**: `npm run docker:down` (hoặc `docker compose down`)

---

### Cách 2: Khởi chạy thủ công trên máy cục bộ (Local Development)

Phương pháp này thích hợp khi bạn muốn chỉnh sửa code và xem thay đổi ngay lập tức (Hot-reload) mà không cần build lại container.

#### Bước 1: Cài đặt thư viện phụ thuộc (Dependencies)
Tại thư mục gốc, cài đặt node_modules cho cả Backend và Frontend chỉ bằng một lệnh duy nhất:
```bash
npm run install:all
```

#### Bước 2: Cấu hình Cơ sở dữ liệu MySQL
1. Khởi động dịch vụ MySQL trên máy của bạn (mặc định cổng `3306`).
2. Tạo một database mới tên là `educopilot` với bảng mã `utf8mb4_unicode_ci`.
3. Import file cơ sở dữ liệu đã chuẩn bị sẵn tại:
   `backend/sql/init.sql` vào cơ sở dữ liệu vừa tạo để khởi tạo toàn bộ cấu trúc bảng cần thiết.

#### Bước 3: Cấu hình file môi trường cho Backend
1. Truy cập vào thư mục `backend/`.
2. Nhân bản file `.env.example` thành file `.env`:
   ```bash
   cp .env.example .env
   ```
3. Mở file `.env` lên và điền cấu hình MySQL và API Keys AI của bạn:
   ```env
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_USER=root           # Thay bằng username MySQL của bạn
   DB_PASSWORD=your_password  # Thay bằng password MySQL của bạn
   DB_NAME=educopilot

   GEMINI_API_KEY=your_gemini_api_key_here
   # Hoặc OPENAI_API_KEY=your_openai_api_key_here
   ```

#### Bước 4 (Tùy chọn): Cài đặt công cụ OCR
Nếu bạn muốn sử dụng tính năng tải lên tài liệu PDF dạng quét (Scan) để hệ thống trích xuất văn bản làm học liệu:
- **Windows**: Cài đặt [Tesseract OCR](https://github.com/UB-Mannheim/tesseract/wiki) (nhớ tích chọn gói ngôn ngữ Tiếng Việt khi cài đặt) và cài đặt [Poppler](http://blog.alivate.com.au/poppler-windows/) rồi thêm cả hai vào biến môi trường `PATH` của Windows.
- **macOS**: Chạy lệnh `brew install poppler tesseract tesseract-lang`.
- **Linux (Ubuntu/Debian)**: Chạy lệnh `sudo apt-get install poppler-utils tesseract-ocr tesseract-ocr-vie`.

#### Bước 5: Chạy dự án
Mở hai cửa sổ Terminal độc lập (hoặc dùng tab terminal trong VS Code):

1. **Khởi động Backend (cổng 5000)**:
   ```bash
   npm run dev:backend
   ```
2. **Khởi động Frontend (cổng 5173)**:
   ```bash
   npm run dev:frontend
   ```

Truy cập ứng dụng ngay tại: [http://localhost:5173](http://localhost:5173). Mọi API gửi đi từ Frontend sẽ được tự động proxy sang cổng `5000` của Backend thông qua cấu hình trong `vite.config.js`.

---

## 📁 Cấu trúc thư mục chính

```text
├── backend/
│   ├── sql/                 # Chứa file init.sql khởi tạo cơ sở dữ liệu
│   ├── src/
│   │   ├── db.js            # Khởi tạo kết nối MySQL pool
│   │   ├── server.js        # File khởi chạy ứng dụng Express API
│   │   ├── routes/          # Các endpoint API (auth, tài liệu, giáo án, chatbot...)
│   │   └── services/        # Logic nghiệp vụ (AI Integration, OCR PDF, RAG...)
│   └── test/                # Chứa mã kiểm thử unit test cho backend
│
├── frontend/
│   ├── src/                 # Mã nguồn React (Components, Pages, CSS...)
│   ├── vite.config.js       # Cấu hình đóng gói và proxy API của Vite
│   └── scripts/             # Script copy tài nguyên bổ trợ (như soạn thảo TinyMCE)
│
├── docker-compose.yml       # Định nghĩa các dịch vụ Docker (mysql, backend, frontend)
├── package.json             # Lệnh chạy và quản lý chung toàn dự án ở thư mục gốc
└── README.md                # Tài liệu hướng dẫn sử dụng này
```

---

## 💡 Một số lưu ý quan trọng khi phát triển

- **Quy tắc ký hiệu Toán/Hóa học**: Để tránh việc khi xuất file word giáo án dạng `.docx` bị lỗi định dạng LaTeX (Ví dụ: `$$a = \frac{F}{m}$$`), hệ thống đã được cấu hình trong Prompt yêu cầu các Model AI trả về định dạng Unicode trực tiếp kết hợp các thẻ HTML như `<sub>` và `<sup>` (Ví dụ: `H₂O` hoặc `H<sub>2</sub>O`).
- **Chọn mô hình AI**:
  - Đối với **Gemini**: Sử dụng các dòng mô hình mới nhất theo thứ tự ưu tiên: `gemini-3.6-flash`, `gemini-2.5-flash`, `gemini-3.1-flash-lite` để có hiệu suất tối ưu và tránh lỗi tắt model cũ từ nhà phát triển.
  - Đối với **OpenAI**: Mặc định sử dụng `gpt-4o` (cho tác vụ mạnh cần độ chính xác cao như tạo giáo án) và `gpt-4o-mini` (cho tác vụ nhanh như phân tích ngắn).
