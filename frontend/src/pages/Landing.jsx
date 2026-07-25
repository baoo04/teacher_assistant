import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  BookOpen,
  FileText,
  ClipboardList,
  MessageCircle,
  Sparkles,
  ShieldCheck,
  Clock,
  ArrowRight,
} from 'lucide-react'

const features = [
  {
    icon: BookOpen,
    title: 'Kho học liệu số cá nhân',
    desc: 'Kéo-thả PDF, Word. AI đọc, phân loại theo môn và khối lớp, tìm kiếm bằng ngôn ngữ tự nhiên.',
  },
  {
    icon: FileText,
    title: 'Soạn giáo án chuẩn 5512',
    desc: 'Tự động biên soạn giáo án đúng Công văn 5512 — mục tiêu, thiết bị, tiến trình GV/HS. Xuất Word ngay.',
  },
  {
    icon: ClipboardList,
    title: 'Thiết kế đề thi theo ma trận',
    desc: 'Tạo đề 15 phút / 1 tiết theo tỷ lệ Nhận biết – Thông hiểu – Vận dụng, kèm đáp án chi tiết.',
  },
  {
    icon: MessageCircle,
    title: 'Chatbot giáo vụ RAG',
    desc: 'Hỏi đáp kiến thức chỉ dựa trên tài liệu chính thống bạn tải lên — không bịa, có trích dẫn nguồn.',
  },
]

const steps = [
  { n: '01', t: 'Nạp kiến thức', d: 'Upload sách giáo khoa, bài giảng, tài liệu Bộ GD.' },
  { n: '02', t: 'Đặt lệnh', d: 'Yêu cầu soạn giáo án, tạo đề hoặc hỏi kiến thức.' },
  { n: '03', t: 'Nhận kết quả', d: 'AI lục kho học liệu và trả nội dung chuẩn sư phạm.' },
  { n: '04', t: 'Chỉnh sửa', d: 'Đánh giá, yêu cầu chỉnh lại, tải Word để ký duyệt.' },
]

export default function Landing() {
  return (
    <div className="min-h-screen overflow-hidden">
      <nav className="relative z-20 max-w-6xl mx-auto px-4 sm:px-6 py-5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-blue-500 to-pink-500 flex items-center justify-center text-white shadow-lg shadow-pink-200/50">
            <Sparkles size={20} />
          </div>
          <span className="font-display text-2xl font-bold gradient-text">EduCopilot</span>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/login" className="text-sm font-medium text-slate-600 hover:text-blue-600 px-3 py-2">
            Đăng nhập
          </Link>
          <Link
            to="/register"
            className="gradient-btn text-sm font-semibold px-5 py-2.5 rounded-2xl inline-flex items-center gap-2"
          >
            Bắt đầu miễn phí <ArrowRight size={16} />
          </Link>
        </div>
      </nav>

      <section className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-10 sm:pt-16 pb-20">
        <div className="absolute inset-0 -z-10 pointer-events-none">
          <div className="absolute top-10 left-10 w-72 h-72 bg-blue-400/20 rounded-full blur-3xl animate-float" />
          <div className="absolute top-32 right-0 w-80 h-80 bg-pink-400/20 rounded-full blur-3xl animate-float" style={{ animationDelay: '1.5s' }} />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-center max-w-3xl mx-auto"
        >
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/70 border border-blue-100 text-sm text-blue-700 mb-6">
            <ShieldCheck size={16} className="text-pink-500" />
            RAG 100% dựa trên tài liệu chính thống của giáo viên
          </div>
          <h1 className="font-display text-4xl sm:text-6xl font-bold leading-tight text-slate-900">
            <span className="gradient-text">EduCopilot</span>
          </h1>
          <p className="mt-4 text-lg sm:text-xl text-slate-600 leading-relaxed">
            Trợ lý số thông minh đồng hành cùng giáo viên — giảm gánh nặng soạn bài, thiết kế đề thi,
            ngân hàng bài tập chính xác từ kho học liệu của bạn.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              to="/register"
              className="gradient-btn px-8 py-3.5 rounded-2xl font-semibold inline-flex items-center gap-2 text-base"
            >
              Dùng thử ngay <ArrowRight size={18} />
            </Link>
            <Link
              to="/login"
              className="px-8 py-3.5 rounded-2xl font-semibold bg-white/80 border border-slate-200 text-slate-700 hover:border-blue-300 transition"
            >
              Đã có tài khoản
            </Link>
          </div>
          <p className="mt-4 text-xs text-slate-400">
            Đăng ký tài khoản giáo viên để bắt đầu sử dụng
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.2 }}
          className="mt-16 glass rounded-[2rem] p-2 shadow-xl shadow-blue-200/30 border border-white"
        >
          <div className="rounded-[1.6rem] bg-gradient-to-br from-blue-600 via-indigo-500 to-pink-500 p-8 sm:p-12 text-white relative overflow-hidden">
            <div className="absolute -right-10 -top-10 w-48 h-48 bg-white/10 rounded-full blur-2xl" />
            <div className="absolute -left-6 bottom-0 w-40 h-40 bg-pink-300/20 rounded-full blur-2xl" />
            <div className="relative grid sm:grid-cols-3 gap-6">
              {[
                { icon: Clock, label: 'Tiết kiệm thời gian', value: 'Vài phút / giáo án' },
                { icon: ShieldCheck, label: 'Chính xác sư phạm', value: 'RAG không bịa kiến thức' },
                { icon: Sparkles, label: 'Cá nhân hóa', value: 'Theo kho tài liệu riêng' },
              ].map((item) => (
                <div key={item.label} className="bg-white/10 backdrop-blur rounded-2xl p-5 border border-white/20">
                  <item.icon className="mb-3 opacity-90" size={22} />
                  <div className="text-sm text-white/80">{item.label}</div>
                  <div className="font-display text-xl font-semibold mt-1">{item.value}</div>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
        <div className="text-center mb-12">
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-slate-900">Bốn trụ cột chức năng</h2>
          <p className="text-slate-500 mt-3">Đầy đủ theo hồ sơ dự thi CN AI Phú Thọ</p>
        </div>
        <div className="grid sm:grid-cols-2 gap-5">
          {features.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.08 }}
              className="glass rounded-3xl p-6 hover:shadow-lg hover:shadow-pink-100/50 transition group"
            >
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-pink-500 text-white flex items-center justify-center mb-4 group-hover:scale-105 transition">
                <f.icon size={22} />
              </div>
              <h3 className="font-display text-xl font-semibold text-slate-900">{f.title}</h3>
              <p className="text-slate-500 mt-2 leading-relaxed">{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
        <div className="text-center mb-12">
          <h2 className="font-display text-3xl font-bold text-slate-900">Hoạt động chỉ 4 bước</h2>
        </div>
        <div className="grid sm:grid-cols-4 gap-4">
          {steps.map((s) => (
            <div key={s.n} className="rounded-3xl bg-white/70 border border-white p-5 text-center">
              <div className="font-display text-3xl font-bold gradient-text">{s.n}</div>
              <div className="font-semibold text-slate-800 mt-2">{s.t}</div>
              <p className="text-sm text-slate-500 mt-1">{s.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10 pb-20">
        <div className="rounded-[2rem] bg-gradient-to-r from-blue-600 to-pink-500 p-10 sm:p-14 text-center text-white relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(255,255,255,0.15),transparent_40%)]" />
          <div className="relative">
            <h2 className="font-display text-3xl sm:text-4xl font-bold">Sẵn sàng đồng hành cùng lớp học?</h2>
            <p className="mt-3 text-white/85 max-w-xl mx-auto">
              Tạo tài khoản miễn phí và trải nghiệm EduCopilot — trợ lý số cho giáo viên Việt Nam.
            </p>
            <Link
              to="/register"
              className="inline-flex items-center gap-2 mt-8 bg-white text-blue-700 font-semibold px-8 py-3.5 rounded-2xl hover:bg-blue-50 transition"
            >
              Đăng ký ngay <ArrowRight size={18} />
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200/60 py-8 text-center text-sm text-slate-400">
        EduCopilot · Dự thi CN AI Phú Thọ 2026 · Khoa học quản lý, Giáo dục và đào tạo
      </footer>
    </div>
  )
}
