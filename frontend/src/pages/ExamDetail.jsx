import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import { ArrowLeft, Download } from 'lucide-react'
import api from '../api'
import { PageHeader, Card, Button, Badge } from '../components/ui'

export default function ExamDetail() {
  const { id } = useParams()
  const [exam, setExam] = useState(null)

  useEffect(() => {
    api.get(`/exams/${id}`).then((res) => setExam(res.data.exam))
  }, [id])

  const exportDoc = async () => {
    const token = localStorage.getItem('educopilot_token')
    const res = await fetch(`/api/exams/${id}/export`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `DeThi_${exam?.title || 'export'}.docx`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (!exam) return <div className="h-40 shimmer rounded-3xl" />

  return (
    <div>
      <Link to="/app/exams" className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600 mb-4">
        <ArrowLeft size={16} /> Quay lại danh sách
      </Link>
      <PageHeader
        title={exam.title}
        subtitle={`${exam.subject} · ${exam.grade} · ${exam.exam_type} · ${exam.question_type}`}
        action={
          <Button onClick={exportDoc}>
            <Download size={16} /> Tải Word
          </Button>
        }
      />

      {exam.matrix && (
        <Card className="p-4 mb-5">
          <div className="flex flex-wrap gap-2 items-center">
            <span className="text-sm font-medium text-slate-600 mr-2">Ma trận:</span>
            <Badge>NB {exam.matrix.nhanBiet}%</Badge>
            <Badge tone="pink">TH {exam.matrix.thongHieu}%</Badge>
            <Badge tone="slate">VD {exam.matrix.vanDung}%</Badge>
            <Badge>{exam.matrix.total} câu</Badge>
          </div>
        </Card>
      )}

      {(exam.sources || []).length > 0 && (
        <Card className="p-4 mb-5">
          <div className="text-sm font-medium text-slate-700 mb-2">Nguồn học liệu RAG</div>
          <div className="flex flex-wrap gap-2">
            {exam.sources.map((s, i) => (
              <Badge key={i} tone={i % 2 ? 'pink' : 'blue'}>{s.title}</Badge>
            ))}
          </div>
        </Card>
      )}

      <Card className="p-6 sm:p-8">
        <div className="prose-edu max-w-none">
          <ReactMarkdown>{exam.content}</ReactMarkdown>
        </div>
      </Card>
    </div>
  )
}
