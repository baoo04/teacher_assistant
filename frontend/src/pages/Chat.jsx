import { useEffect, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import { MessageCircle, Send, Trash2, Sparkles } from 'lucide-react'
import api from '../api'
import { PageHeader, Card, Button } from '../components/ui'

const suggestions = [
  'Mtao Mxây có chiến thắng không?',
  'Tóm tắt nội dung bài Chiến thắng Mtao Mxây.',
  'Phân tích xung đột giữa Đăm Săn và Mtao Mxây.',
]

export default function Chat() {
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const bottomRef = useRef()

  useEffect(() => {
    api.get('/chat/history').then((res) => setMessages(res.data.messages))
  }, [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  const send = async (text) => {
    const msg = (text || input).trim()
    if (!msg || loading) return
    setInput('')
    setLoading(true)
    setMessages((m) => [...m, { id: 'temp-u', role: 'user', content: msg }])
    try {
      const { data } = await api.post('/chat', { message: msg })
      setMessages((m) => [
        ...m.filter((x) => x.id !== 'temp-u'),
        data.userMessage,
        data.assistantMessage,
      ])
    } catch (err) {
      setMessages((m) => [
        ...m.filter((x) => x.id !== 'temp-u'),
        { id: 'err', role: 'assistant', content: err.response?.data?.message || 'Lỗi xử lý câu hỏi' },
      ])
    } finally {
      setLoading(false)
    }
  }

  const clear = async () => {
    if (!confirm('Xóa toàn bộ lịch sử chat?')) return
    await api.delete('/chat/history')
    setMessages([])
  }

  return (
    <div className="flex flex-col h-[calc(100vh-6rem)] lg:h-[calc(100vh-4rem)]">
      <PageHeader
        eyebrow="Chatbot giáo vụ"
        title="Hỏi đáp kiến thức"
        subtitle="Tra cứu bằng ngôn ngữ tự nhiên — AI chỉ trả lời từ tài liệu bạn đã tải lên."
        action={
          messages.length > 0 && (
            <Button variant="danger" onClick={clear}>
              <Trash2 size={16} /> Xóa lịch sử
            </Button>
          )
        }
      />

      <Card className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {messages.length === 0 && (
            <div className="text-center py-10">
              <div className="w-16 h-16 mx-auto rounded-3xl bg-gradient-to-br from-blue-100 to-pink-100 flex items-center justify-center text-blue-500 mb-4">
                <MessageCircle size={28} />
              </div>
              <h3 className="font-display text-xl font-semibold text-slate-800">Xin chào! Tôi là trợ lý giáo vụ</h3>
              <p className="text-slate-500 mt-2 max-w-md mx-auto text-sm">
                Hãy hỏi về nội dung trong kho học liệu. Thử một gợi ý bên dưới:
              </p>
              <div className="mt-6 flex flex-col gap-2 max-w-xl mx-auto">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    onClick={() => send(s)}
                    className="text-left text-sm px-4 py-3 rounded-2xl bg-gradient-to-r from-blue-50 to-pink-50 border border-blue-100 hover:border-pink-300 transition text-slate-700"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m) => (
            <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[90%] sm:max-w-[75%] rounded-3xl px-5 py-3.5 ${
                  m.role === 'user'
                    ? 'bg-gradient-to-br from-blue-600 to-pink-500 text-white rounded-br-lg'
                    : 'bg-white border border-slate-100 text-slate-700 rounded-bl-lg shadow-sm'
                }`}
              >
                {m.role === 'assistant' ? (
                  <div className="prose-edu text-sm">
                    <ReactMarkdown>{m.content}</ReactMarkdown>
                  </div>
                ) : (
                  <p className="text-sm leading-relaxed whitespace-pre-wrap">{m.content}</p>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex justify-start">
              <div className="bg-white border border-slate-100 rounded-3xl rounded-bl-lg px-5 py-4 flex items-center gap-2 text-slate-500 text-sm">
                <Sparkles size={16} className="text-pink-500 animate-pulse" />
                Đang lục kho học liệu...
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <div className="p-4 border-t border-slate-100 bg-white/50">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              send()
            }}
            className="flex gap-2"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Hỏi về kiến thức trong kho học liệu..."
              className="flex-1 px-5 py-3.5 rounded-2xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-400/40"
            />
            <Button type="submit" loading={loading} className="px-5">
              <Send size={18} />
            </Button>
          </form>
        </div>
      </Card>
    </div>
  )
}
