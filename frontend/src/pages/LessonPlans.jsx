import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { FileText, Sparkles, Trash2, ArrowRight } from 'lucide-react'
import api from '../api'
import { PageHeader, Card, Button, Input, Select, Badge, EmptyState } from '../components/ui'

export default function LessonPlans() {
  const [plans, setPlans] = useState([])
  const [docs, setDocs] = useState([])
  const [form, setForm] = useState({
    title: '',
    subject: 'Ngữ văn',
    grade: 'Lớp 10',
    duration: 1,
    difficulty: 'trung bình',
    documentId: '',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const load = async () => {
    const [plansRes, docsRes] = await Promise.all([
      api.get('/lesson-plans'),
      api.get('/documents'),
    ])
    setPlans(plansRes.data.lessonPlans)
    setDocs(docsRes.data.documents || [])
  }

  useEffect(() => {
    load().catch(console.error)
  }, [])

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const handleDocChange = (e) => {
    const docId = e.target.value
    const doc = docs.find((d) => d.id === docId)
    setForm((f) => {
      if (!doc) {
        return { ...f, documentId: '' }
      }
      return {
        ...f,
        documentId: docId,
        title: doc.title || f.title,
        subject: doc.subject || f.subject,
        grade: doc.grade || f.grade,
      }
    })
  }

  const generate = async (e) => {
    e.preventDefault()
    if (!form.documentId) {
      setError('Vui lòng chọn học liệu để soạn giáo án')
      return
    }
    setLoading(true)
    setError('')
    try {
      const { data } = await api.post('/lesson-plans/generate', form)
      await load()
      window.location.href = `/app/lesson-plans/${data.lessonPlan.id}`
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể sinh giáo án')
    } finally {
      setLoading(false)
    }
  }

  const remove = async (id) => {
    if (!confirm('Xóa giáo án này?')) return
    await api.delete(`/lesson-plans/${id}`)
    await load()
  }

  return (
    <div>
      <PageHeader
        eyebrow="Công văn 5512"
        title="Soạn giáo án tự động"
        subtitle="Biên soạn giáo án chi tiết theo cấu trúc Bộ GD&ĐT, dựa trên kho học liệu của bạn."
      />

      <div className="grid lg:grid-cols-5 gap-6">
        <Card className="lg:col-span-2 p-6 h-fit">
          <div className="flex items-center gap-2 mb-5">
            <Sparkles className="text-pink-500" size={20} />
            <h2 className="font-display text-lg font-semibold">Yêu cầu soạn giáo án</h2>
          </div>
          <form onSubmit={generate} className="space-y-4">
            <Select
              label="Chọn học liệu *"
              value={form.documentId}
              onChange={handleDocChange}
              required
            >
              <option value="">-- Chọn tài liệu từ kho học liệu --</option>
              {docs.filter((d) => d.status === 'ready').map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.title} ({doc.subject} - {doc.grade})
                </option>
              ))}
            </Select>
            {docs.filter((d) => d.status === 'ready').length === 0 && (
              <p className="text-xs text-pink-500 -mt-2">
                Không tìm thấy tài liệu nào sẵn sàng. Vui lòng tải tài liệu lên{' '}
                <Link to="/app/documents" className="underline font-semibold">
                  Kho học liệu
                </Link>{' '}
                trước.
              </p>
            )}

            <Input label="Tên bài dạy *" value={form.title} onChange={set('title')} required placeholder="Chiến thắng Mtao Mxây" />
            
            <div className="grid grid-cols-2 gap-3">
              <Input label="Môn học" value={form.subject} onChange={set('subject')} />
              <Select label="Lớp" value={form.grade} onChange={set('grade')}>
                {Array.from({ length: 12 }, (_, i) => `Lớp ${i + 1}`).map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Select label="Thời lượng" value={form.duration} onChange={set('duration')}>
                <option value={1}>1 tiết (45 phút)</option>
                <option value={2}>2 tiết (90 phút)</option>
              </Select>
              <Select label="Độ khó" value={form.difficulty} onChange={set('difficulty')}>
                <option value="dễ">Dễ</option>
                <option value="trung bình">Trung bình</option>
                <option value="khó">Khó</option>
              </Select>
            </div>
            {error && <div className="text-sm text-pink-600 bg-pink-50 rounded-xl px-3 py-2">{error}</div>}
            <Button type="submit" loading={loading} className="w-full py-3">
              {loading ? 'Đang biên soạn...' : 'Sinh giáo án chuẩn 5512'}
            </Button>
            <div className="rounded-2xl bg-blue-50/80 border border-blue-100 p-3 text-xs text-slate-600 leading-relaxed">
              <div className="font-semibold text-blue-700 mb-1">Muốn gen chuẩn bằng LLM?</div>
              Mở file <code className="bg-white px-1 rounded">educopilot/.env</code>, dán key rồi restart:
              <pre className="mt-2 bg-white/90 rounded-xl p-2 overflow-x-auto text-[11px]">{`GEMINI_API_KEY=your_key_here
# hoặc
OPENAI_API_KEY=sk-...`}</pre>
              Sau đó chạy: <code className="bg-white px-1 rounded">docker compose up -d --force-recreate backend</code>
              <div className="mt-1">Lấy Gemini miễn phí: <span className="text-blue-600">aistudio.google.com/apikey</span></div>
            </div>
          </form>
        </Card>

        <div className="lg:col-span-3">
          <Card className="p-6">
            <h2 className="font-display text-lg font-semibold mb-4">Giáo án đã lưu</h2>
            {plans.length === 0 ? (
              <EmptyState
                icon={FileText}
                title="Chưa có giáo án"
                description="Điền form bên trái và nhấn Sinh giáo án. Nên tải học liệu trước để kết quả bám sách."
              />
            ) : (
              <div className="space-y-3">
                {plans.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center gap-3 p-4 rounded-2xl bg-gradient-to-r from-blue-50/80 to-pink-50/50 border border-white hover:shadow-sm transition"
                  >
                    <div className="flex-1 min-w-0">
                      <Link to={`/app/lesson-plans/${p.id}`} className="font-semibold text-slate-800 hover:text-blue-600 truncate block">
                        {p.title}
                      </Link>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        <Badge>{p.subject}</Badge>
                        <Badge tone="pink">{p.grade}</Badge>
                        <Badge tone="slate">{p.duration} tiết · {p.difficulty}</Badge>
                      </div>
                    </div>
                    <Link to={`/app/lesson-plans/${p.id}`} className="p-2 text-blue-500 hover:bg-white rounded-xl">
                      <ArrowRight size={18} />
                    </Link>
                    <button onClick={() => remove(p.id)} className="p-2 text-slate-400 hover:text-pink-600 hover:bg-white rounded-xl">
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}
