import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, FileText, ClipboardList, MessageCircle, ArrowRight } from 'lucide-react'
import api from '../api'
import { useAuth } from '../context/AuthContext'
import { PageHeader, Card, Badge } from '../components/ui'

export default function Dashboard() {
  const { user } = useAuth()
  const [data, setData] = useState(null)

  useEffect(() => {
    api.get('/dashboard').then((res) => setData(res.data)).catch(console.error)
  }, [])

  const stats = [
    { label: 'Học liệu', value: data?.stats.documents ?? '—', icon: BookOpen, to: '/app/documents', tone: 'from-blue-500 to-blue-400' },
    { label: 'Giáo án', value: data?.stats.lessonPlans ?? '—', icon: FileText, to: '/app/lesson-plans', tone: 'from-indigo-500 to-pink-400' },
    { label: 'Đề thi', value: data?.stats.exams ?? '—', icon: ClipboardList, to: '/app/exams', tone: 'from-pink-500 to-rose-400' },
    { label: 'Câu hỏi chat', value: data?.stats.chats ?? '—', icon: MessageCircle, to: '/app/chat', tone: 'from-sky-500 to-pink-400' },
  ]

  return (
    <div>
      <PageHeader
        eyebrow="Tổng quan"
        title={`Xin chào, ${user?.name?.split(' ').slice(-1)[0] || 'giáo viên'}!`}
        subtitle="EduCopilot sẵn sàng giúp bạn soạn giáo án, tạo đề thi và tra cứu học liệu."
      />

      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
        {stats.map((s) => (
          <Link key={s.label} to={s.to}>
            <Card className="p-5 hover:shadow-md hover:shadow-pink-100/40 transition group">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-sm text-slate-500">{s.label}</div>
                  <div className="font-display text-3xl font-bold text-slate-900 mt-1">{s.value}</div>
                </div>
                <div className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${s.tone} text-white flex items-center justify-center group-hover:scale-105 transition`}>
                  <s.icon size={20} />
                </div>
              </div>
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-5 mb-8">
        {[
          { to: '/app/documents', title: 'Tải học liệu mới', desc: 'Nạp PDF/Word vào bộ nhớ thông minh', color: 'from-blue-600 to-blue-500' },
          { to: '/app/lesson-plans', title: 'Soạn giáo án 5512', desc: 'Sinh giáo án chuẩn Bộ GD&ĐT', color: 'from-indigo-600 to-pink-500' },
          { to: '/app/exams', title: 'Tạo đề theo ma trận', desc: 'Nhận biết · Thông hiểu · Vận dụng', color: 'from-pink-600 to-rose-500' },
        ].map((a) => (
          <Link key={a.to} to={a.to} className={`rounded-3xl bg-gradient-to-br ${a.color} p-6 text-white shadow-lg hover:scale-[1.01] transition`}>
            <h3 className="font-display text-xl font-semibold">{a.title}</h3>
            <p className="text-white/80 text-sm mt-1">{a.desc}</p>
            <div className="mt-4 inline-flex items-center gap-1 text-sm font-medium">
              Mở ngay <ArrowRight size={16} />
            </div>
          </Link>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <Card className="p-6">
          <h3 className="font-display text-lg font-semibold text-slate-900 mb-4">Học liệu gần đây</h3>
          <div className="space-y-3">
            {(data?.recentDocs || []).length === 0 && (
              <p className="text-sm text-slate-400">Chưa có tài liệu. Hãy tải lên kho học liệu.</p>
            )}
            {(data?.recentDocs || []).map((d) => (
              <div key={d.id} className="flex items-center justify-between gap-3 py-2 border-b border-slate-100 last:border-0">
                <div className="min-w-0">
                  <div className="font-medium text-slate-800 truncate">{d.title}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{new Date(d.created_at).toLocaleString('vi-VN')}</div>
                </div>
                <div className="flex gap-1.5 shrink-0">
                  <Badge>{d.subject}</Badge>
                  <Badge tone="pink">{d.grade}</Badge>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-6">
          <h3 className="font-display text-lg font-semibold text-slate-900 mb-4">Giáo án & đề thi gần đây</h3>
          <div className="space-y-3">
            {[...(data?.recentPlans || []).map((p) => ({ ...p, kind: 'Giáo án', link: `/app/lesson-plans/${p.id}` })),
              ...(data?.recentExams || []).map((e) => ({ ...e, kind: 'Đề thi', link: `/app/exams/${e.id}` })),
            ]
              .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
              .slice(0, 6)
              .map((item) => (
                <Link key={item.id + item.kind} to={item.link} className="flex items-center justify-between gap-3 py-2 border-b border-slate-100 last:border-0 hover:bg-blue-50/40 -mx-2 px-2 rounded-xl transition">
                  <div className="min-w-0">
                    <div className="font-medium text-slate-800 truncate">{item.title}</div>
                    <div className="text-xs text-slate-400 mt-0.5">{item.kind} · {item.subject}</div>
                  </div>
                  <ArrowRight size={16} className="text-slate-300 shrink-0" />
                </Link>
              ))}
            {!data?.recentPlans?.length && !data?.recentExams?.length && (
              <p className="text-sm text-slate-400">Chưa có giáo án hay đề thi nào.</p>
            )}
          </div>
        </Card>
      </div>
    </div>
  )
}
