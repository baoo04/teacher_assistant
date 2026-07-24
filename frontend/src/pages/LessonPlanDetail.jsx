import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import { ArrowLeft, Download, Save } from 'lucide-react'
import api from '../api'
import { PageHeader, Card, Button } from '../components/ui'
import RichTextEditor, { isHtmlContent, markdownToHtml } from '../components/RichTextEditor'

export default function LessonPlanDetail() {
  const { id } = useParams()
  const [plan, setPlan] = useState(null)
  const [editing, setEditing] = useState(false)
  const [content, setContent] = useState('')
  const [htmlContent, setHtmlContent] = useState('')
  const [saving, setSaving] = useState(false)
  const [preparing, setPreparing] = useState(false)

  useEffect(() => {
    api.get(`/lesson-plans/${id}`).then(async (res) => {
      const lesson = res.data.lessonPlan
      setPlan(lesson)
      setContent(lesson.content)
      if (isHtmlContent(lesson.content)) {
        setHtmlContent(lesson.content)
      } else {
        setHtmlContent(await markdownToHtml(lesson.content))
      }
    })
  }, [id])

  const startEdit = async () => {
    setPreparing(true)
    try {
      let html = htmlContent
      if (!isHtmlContent(content)) {
        html = await markdownToHtml(content)
        setHtmlContent(html)
      }
      setEditing(true)
    } finally {
      setPreparing(false)
    }
  }

  const save = async () => {
    setSaving(true)
    try {
      const { data } = await api.put(`/lesson-plans/${id}`, { content: htmlContent })
      setPlan(data.lessonPlan)
      setContent(data.lessonPlan.content)
      setHtmlContent(data.lessonPlan.content)
      setEditing(false)
    } finally {
      setSaving(false)
    }
  }

  const exportDoc = async () => {
    const token = localStorage.getItem('educopilot_token')
    // Đang chỉnh sửa: gửi HTML hiện tại (kèm ảnh) để Word không mất ảnh chưa Lưu
    const payload = editing ? { content: htmlContent } : undefined
    const res = await fetch(`/api/lesson-plans/${id}/export`, {
      method: payload ? 'POST' : 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        ...(payload ? { 'Content-Type': 'application/json' } : {}),
      },
      body: payload ? JSON.stringify(payload) : undefined,
    })
    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      alert(err.message || 'Không xuất được file Word')
      return
    }
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `GiaoAn_${plan?.title || 'export'}.docx`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (!plan) {
    return <div className="h-40 shimmer rounded-3xl" />
  }

  const viewAsHtml = isHtmlContent(plan.content)

  return (
    <div className="lesson-detail-wide -mx-2 sm:mx-0">
      <Link to="/app/lesson-plans" className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600 mb-4">
        <ArrowLeft size={16} /> Quay lại danh sách
      </Link>
      <PageHeader
        title={plan.title}
        subtitle={`${plan.subject} · ${plan.grade} · ${plan.duration} tiết · Độ khó ${plan.difficulty}`}
        action={
          <div className="flex flex-wrap gap-2">
            {!editing ? (
              <Button variant="secondary" loading={preparing} onClick={startEdit}>
                Chỉnh sửa
              </Button>
            ) : (
              <>
                <Button variant="secondary" onClick={() => setEditing(false)}>
                  Xem trước
                </Button>
                <Button loading={saving} onClick={save}>
                  <Save size={16} /> Lưu
                </Button>
              </>
            )}
            <Button onClick={exportDoc}>
              <Download size={16} /> Tải Word
            </Button>
          </div>
        }
      />

      <Card className="p-3 sm:p-5 lg:p-8">
        {editing ? (
          <RichTextEditor value={htmlContent} onChange={setHtmlContent} minHeight={780} />
        ) : (
          <div className="lesson-view-pane rounded-2xl bg-white border border-slate-100 px-4 sm:px-8 py-6 sm:py-10 min-h-[75vh]">
            {viewAsHtml ? (
              <div className="prose-edu max-w-none" dangerouslySetInnerHTML={{ __html: plan.content }} />
            ) : (
              <div className="prose-edu max-w-none">
                <ReactMarkdown>{plan.content}</ReactMarkdown>
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  )
}
