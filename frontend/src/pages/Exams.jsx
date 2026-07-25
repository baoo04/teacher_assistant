import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ClipboardList, Sparkles, Trash2, ArrowRight } from 'lucide-react'
import api from '../api'
import { PageHeader, Card, Button, Input, Select, Badge, EmptyState } from '../components/ui'

export default function Exams() {
  const [exams, setExams] = useState([])
  const [docs, setDocs] = useState([])
  const [form, setForm] = useState({
    title: '',
    subject: 'Vật lý',
    grade: 'Lớp 11',
    examType: '15 phút',
    questionType: 'trắc nghiệm',
    documentId: '',
    matrix: { nhanBiet: 50, thongHieu: 30, vanDung: 20, total: 10 },
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const load = async () => {
    const [examsRes, docsRes] = await Promise.all([
      api.get('/exams'),
      api.get('/documents'),
    ])
    setExams(examsRes.data.exams)
    setDocs(docsRes.data.documents || [])
  }

  useEffect(() => {
    load().catch(console.error)
  }, [])

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const setMatrix = (k) => (e) =>
    setForm((f) => ({ ...f, matrix: { ...f.matrix, [k]: Number(e.target.value) } }))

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
        title: doc.title ? `Đề kiểm tra: ${doc.title}` : f.title,
        subject: doc.subject || f.subject,
        grade: doc.grade || f.grade,
      }
    })
  }

  const generate = async (e) => {
    e.preventDefault()
    if (!form.documentId) {
      setError('Vui lòng chọn học liệu để tạo đề thi')
      return
    }
    setLoading(true)
    setError('')
    try {
      const { data } = await api.post('/exams/generate', form)
      await load()
      window.location.href = `/app/exams/${data.exam.id}`
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tạo đề')
    } finally {
      setLoading(false)
    }
  }

  const remove = async (id) => {
    if (!confirm('Xóa đề thi này?')) return
    await api.delete(`/exams/${id}`)
    await load()
  }

  return (
    <div>
      <PageHeader
        eyebrow="Ma trận đề"
        title="Thiết kế đề thi & câu hỏi"
        subtitle="Tạo đề kiểm tra bài cũ, 15 phút, 1 tiết — trắc nghiệm hoặc tự luận, kèm đáp án."
      />

      <div className="grid lg:grid-cols-5 gap-6">
        <Card className="lg:col-span-2 p-6 h-fit">
          <div className="flex items-center gap-2 mb-5">
            <Sparkles className="text-pink-500" size={20} />
            <h2 className="font-display text-lg font-semibold">Cấu hình đề thi</h2>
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

            <Input label="Tên đề *" value={form.title} onChange={set('title')} required placeholder="Kiểm tra 15 phút – Phản xạ toàn phần" />
            
            <div className="grid grid-cols-2 gap-3">
              <Input label="Môn" value={form.subject} onChange={set('subject')} />
              <Select label="Lớp" value={form.grade} onChange={set('grade')}>
                {Array.from({ length: 12 }, (_, i) => `Lớp ${i + 1}`).map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Select label="Loại đề" value={form.examType} onChange={set('examType')}>
                <option>Kiểm tra bài cũ</option>
                <option>15 phút</option>
                <option>1 tiết</option>
                <option>Học kỳ</option>
              </Select>
              <Select label="Dạng câu" value={form.questionType} onChange={set('questionType')}>
                <option value="trắc nghiệm">Trắc nghiệm</option>
                <option value="tự luận">Tự luận</option>
              </Select>
            </div>

            <div className="rounded-2xl bg-gradient-to-br from-blue-50 to-pink-50 p-4 space-y-3">
              <div className="text-sm font-semibold text-slate-700">Ma trận kiến thức (%)</div>
              <div className="grid grid-cols-2 gap-3">
                <Input label="Nhận biết" type="number" min={0} max={100} value={form.matrix.nhanBiet} onChange={setMatrix('nhanBiet')} />
                <Input label="Thông hiểu" type="number" min={0} max={100} value={form.matrix.thongHieu} onChange={setMatrix('thongHieu')} />
                <Input label="Vận dụng" type="number" min={0} max={100} value={form.matrix.vanDung} onChange={setMatrix('vanDung')} />
                <Input label="Số câu" type="number" min={5} max={20} value={form.matrix.total} onChange={setMatrix('total')} />
              </div>
            </div>

            {error && <div className="text-sm text-pink-600 bg-pink-50 rounded-xl px-3 py-2">{error}</div>}
            <Button type="submit" loading={loading} className="w-full py-3">
              {loading ? 'Đang tạo đề...' : 'Tạo đề tự động'}
            </Button>
          </form>
        </Card>

        <div className="lg:col-span-3">
          <Card className="p-6">
            <h2 className="font-display text-lg font-semibold mb-4">Đề thi đã lưu</h2>
            {exams.length === 0 ? (
              <EmptyState
                icon={ClipboardList}
                title="Chưa có đề thi"
                description="Cấu hình ma trận và tạo đề. Câu hỏi được rút từ kho học liệu của bạn."
              />
            ) : (
              <div className="space-y-3">
                {exams.map((ex) => (
                  <div
                    key={ex.id}
                    className="flex items-center gap-3 p-4 rounded-2xl bg-gradient-to-r from-blue-50/80 to-pink-50/50 border border-white"
                  >
                    <div className="flex-1 min-w-0">
                      <Link to={`/app/exams/${ex.id}`} className="font-semibold text-slate-800 hover:text-blue-600 block truncate">
                        {ex.title}
                      </Link>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        <Badge>{ex.subject}</Badge>
                        <Badge tone="pink">{ex.exam_type}</Badge>
                        <Badge tone="slate">{ex.question_type}</Badge>
                      </div>
                    </div>
                    <Link to={`/app/exams/${ex.id}`} className="p-2 text-blue-500 hover:bg-white rounded-xl">
                      <ArrowRight size={18} />
                    </Link>
                    <button onClick={() => remove(ex.id)} className="p-2 text-slate-400 hover:text-pink-600 hover:bg-white rounded-xl">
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
