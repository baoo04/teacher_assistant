import { useCallback, useEffect, useRef, useState } from 'react'
import { BookOpen, Upload, Search, Trash2, FileText, Eye, RefreshCw, X } from 'lucide-react'
import api from '../api'
import { PageHeader, Card, Button, Select, Badge, EmptyState } from '../components/ui'

export default function Documents() {
  const [docs, setDocs] = useState([])
  const [q, setQ] = useState('')
  const [subject, setSubject] = useState('all')
  const [grade, setGrade] = useState('all')
  const [uploading, setUploading] = useState(false)
  const [message, setMessage] = useState('')
  const [messageTone, setMessageTone] = useState('ok')
  const [drag, setDrag] = useState(false)
  const [viewing, setViewing] = useState(null)
  const [busyId, setBusyId] = useState(null)
  const inputRef = useRef()

  const load = useCallback(async () => {
    const { data } = await api.get('/documents', { params: { q, subject, grade } })
    setDocs(data.documents)
  }, [q, subject, grade])

  useEffect(() => {
    load().catch(console.error)
  }, [load])

  // Tự làm mới khi có file đang OCR
  useEffect(() => {
    const processing = docs.some((d) => d.status === 'processing')
    if (!processing) return undefined
    const t = setInterval(() => {
      load().catch(console.error)
    }, 5000)
    return () => clearInterval(t)
  }, [docs, load])

  const uploadFiles = async (files) => {
    if (!files?.length) return
    setUploading(true)
    setMessage('')
    try {
      for (const file of files) {
        const form = new FormData()
        form.append('file', file)
        const { data } = await api.post('/documents/upload', form, {
          headers: { 'Content-Type': 'multipart/form-data' },
          timeout: 120000,
        })
        setMessageTone(data.processing ? 'ok' : 'ok')
        setMessage(data.message || 'Tải lên thành công')
      }
      await load()
    } catch (err) {
      setMessageTone('err')
      setMessage(err.response?.data?.message || 'Lỗi tải lên')
    } finally {
      setUploading(false)
    }
  }

  const onDrop = (e) => {
    e.preventDefault()
    setDrag(false)
    uploadFiles(e.dataTransfer.files)
  }

  const remove = async (id) => {
    if (!confirm('Xóa tài liệu này khỏi kho học liệu?')) return
    await api.delete(`/documents/${id}`)
    await load()
    if (viewing?.id === id) setViewing(null)
  }

  const openView = async (id) => {
    const { data } = await api.get(`/documents/${id}`)
    setViewing(data.document)
  }

  const reprocess = async (id) => {
    setBusyId(id)
    setMessage('')
    try {
      const { data } = await api.post(`/documents/${id}/reprocess`, {})
      setMessageTone('ok')
      setMessage(data.message)
      await load()
      if (viewing?.id === id) {
        const detail = await api.get(`/documents/${id}`)
        setViewing(detail.data.document)
      }
    } catch (err) {
      setMessageTone('err')
      setMessage(err.response?.data?.message || 'Không đọc lại được file')
    } finally {
      setBusyId(null)
    }
  }

  const formatSize = (n) => {
    if (n < 1024) return `${n} B`
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
    return `${(n / 1024 / 1024).toFixed(1)} MB`
  }

  return (
    <div>
      <PageHeader
        eyebrow="Kho học liệu số"
        title="Học liệu cá nhân"
        subtitle="Kéo-thả PDF/Word. PDF chữ chọn được đọc ngay; PDF ảnh (SGK mới) tự OCR tiếng Việt ở nền."
      />

      <Card
        className={`p-8 mb-6 border-2 border-dashed transition ${
          drag ? 'border-pink-400 bg-pink-50/50' : 'border-blue-200'
        }`}
        onDragOver={(e) => {
          e.preventDefault()
          setDrag(true)
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={onDrop}
      >
        <div className="text-center">
          <div className="w-16 h-16 mx-auto rounded-3xl bg-gradient-to-br from-blue-100 to-pink-100 flex items-center justify-center text-blue-500 mb-4">
            <Upload size={28} />
          </div>
          <h3 className="font-display text-xl font-semibold text-slate-800">Kéo và thả tài liệu vào đây</h3>
          <p className="text-slate-500 text-sm mt-1">
            PDF · DOCX · TXT · MD — SGK scan ảnh vẫn tải được; hệ thống OCR tối đa ~150 trang/file
          </p>
          <div className="mt-5">
            <Button loading={uploading} onClick={() => inputRef.current?.click()}>
              Chọn file từ máy
            </Button>
            <input
              ref={inputRef}
              type="file"
              className="hidden"
              multiple
              accept=".pdf,.docx,.txt,.md"
              onChange={(e) => uploadFiles(e.target.files)}
            />
          </div>
          {message && (
            <p className={`mt-4 text-sm ${messageTone === 'err' ? 'text-pink-600' : 'text-blue-600'}`}>{message}</p>
          )}
        </div>
      </Card>

      <Card className="p-4 mb-6">
        <div className="grid sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              className="w-full pl-10 pr-4 py-3 rounded-2xl border border-slate-200 bg-white/80 focus:outline-none focus:ring-2 focus:ring-blue-400/40"
              placeholder="Tìm bằng câu hỏi / từ khóa..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <Select value={subject} onChange={(e) => setSubject(e.target.value)}>
            <option value="all">Tất cả môn</option>
            {['Toán', 'Vật lý', 'Hóa học', 'Sinh học', 'Ngữ văn', 'Lịch sử', 'Địa lý', 'Tiếng Anh', 'Tin học', 'Chung'].map(
              (s) => (
                <option key={s} value={s}>{s}</option>
              )
            )}
          </Select>
          <Select value={grade} onChange={(e) => setGrade(e.target.value)}>
            <option value="all">Tất cả khối</option>
            {['Chung', ...Array.from({ length: 12 }, (_, i) => `Lớp ${i + 1}`)].map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </Select>
        </div>
      </Card>

      {docs.length === 0 ? (
        <Card>
          <EmptyState
            icon={BookOpen}
            title="Kho học liệu trống"
            description="Hãy tải sách giáo khoa hoặc bài giảng để AI bắt đầu ghi nhớ kiến thức."
          />
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {docs.map((doc) => {
            const processing = doc.status === 'processing'
            const failed = doc.status === 'failed'
            const empty = !doc.content_length && !processing
            return (
              <Card key={doc.id} className="p-5 hover:shadow-md transition">
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-50 to-pink-50 text-blue-500 flex items-center justify-center shrink-0">
                    <FileText size={20} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-slate-800 truncate">{doc.title}</h3>
                    <p className="text-xs text-slate-400 mt-0.5">{doc.original_name} · {formatSize(doc.file_size)}</p>
                  </div>
                </div>
                <p className="text-sm text-slate-500 mt-3 line-clamp-2">
                  {processing
                    ? 'Đang OCR PDF ảnh (SGK scan)… trang tự cập nhật khi xong.'
                    : failed
                      ? doc.summary || 'OCR thất bại — bấm “Đọc lại”.'
                      : empty
                        ? '⚠️ Chưa đọc được nội dung — bấm “Đọc lại”.'
                        : doc.summary}
                </p>
                <div className="flex flex-wrap gap-1.5 mt-3">
                  <Badge>{doc.subject}</Badge>
                  <Badge tone="pink">{doc.grade}</Badge>
                  {processing ? (
                    <Badge tone="pink">Đang OCR…</Badge>
                  ) : failed ? (
                    <Badge tone="pink">OCR lỗi</Badge>
                  ) : (
                    <Badge tone="slate">
                      {empty ? '0 đoạn' : `${doc.chunk_count || 0} đoạn · ${Math.round((doc.content_length || 0) / 1000)}k`}
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-1 mt-4">
                  <button
                    onClick={() => openView(doc.id)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-sm font-medium text-blue-600 hover:bg-blue-50 transition"
                  >
                    <Eye size={15} /> Xem
                  </button>
                  <button
                    onClick={() => reprocess(doc.id)}
                    disabled={busyId === doc.id || processing}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-sm font-medium text-pink-600 hover:bg-pink-50 transition disabled:opacity-50"
                  >
                    <RefreshCw size={15} className={busyId === doc.id || processing ? 'animate-spin' : ''} /> Đọc lại
                  </button>
                  <button
                    onClick={() => remove(doc.id)}
                    className="p-2 rounded-xl text-slate-400 hover:text-pink-600 hover:bg-pink-50 transition"
                    title="Xóa"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {viewing && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setViewing(null)}>
          <div
            className="bg-white rounded-3xl shadow-2xl max-w-3xl w-full max-h-[85vh] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 p-5 border-b border-slate-100">
              <div className="min-w-0">
                <h3 className="font-display text-xl font-semibold text-slate-900 truncate">{viewing.title}</h3>
                <p className="text-sm text-slate-500 mt-1">
                  {viewing.subject} · {viewing.grade} · {viewing.contentLength?.toLocaleString('vi-VN') || 0} ký tự · {viewing.chunkCount || 0} đoạn RAG
                </p>
              </div>
              <button onClick={() => setViewing(null)} className="p-2 rounded-xl hover:bg-slate-100 text-slate-500">
                <X size={18} />
              </button>
            </div>
            <div className="p-5 overflow-y-auto text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
              {viewing.contentLength ? (
                <>
                  <p className="text-slate-500 mb-4 italic">{viewing.summary}</p>
                  <div className="border-t border-slate-100 pt-4 font-mono text-xs sm:text-sm">
                    {viewing.contentPreview}
                    {viewing.contentLength > 8000 ? '\n\n… (đang xem phần đầu tài liệu)' : ''}
                  </div>
                </>
              ) : (
                <div className="text-center py-10">
                  <p className="text-pink-600 font-medium">Chưa có nội dung đã trích xuất.</p>
                  <Button className="mt-4" loading={busyId === viewing.id} onClick={() => reprocess(viewing.id)}>
                    <RefreshCw size={16} /> Đọc lại từ file PDF
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
