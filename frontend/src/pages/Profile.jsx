import { useState } from 'react'
import { User } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { PageHeader, Card, Button, Input } from '../components/ui'

export default function Profile() {
  const { user, updateProfile } = useAuth()
  const [form, setForm] = useState({
    name: user?.name || '',
    school: user?.school || '',
    subject: user?.subject || '',
  })
  const [msg, setMsg] = useState('')
  const [loading, setLoading] = useState(false)

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const save = async (e) => {
    e.preventDefault()
    setLoading(true)
    setMsg('')
    try {
      await updateProfile(form)
      setMsg('Đã cập nhật hồ sơ thành công')
    } catch {
      setMsg('Không thể cập nhật hồ sơ')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Tài khoản"
        title="Hồ sơ giáo viên"
        subtitle="Thông tin cá nhân giúp cá nhân hóa giáo án và đề thi."
      />

      <div className="max-w-xl">
        <Card className="p-6">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-blue-500 to-pink-500 text-white flex items-center justify-center text-2xl font-display font-bold">
              {(user?.name || 'G')[0]}
            </div>
            <div>
              <div className="font-semibold text-slate-900">{user?.name}</div>
              <div className="text-sm text-slate-500">{user?.email}</div>
            </div>
          </div>

          <form onSubmit={save} className="space-y-4">
            <Input label="Họ và tên" value={form.name} onChange={set('name')} required />
            <Input label="Trường" value={form.school} onChange={set('school')} />
            <Input label="Môn giảng dạy" value={form.subject} onChange={set('subject')} />
            {msg && (
              <div className={`text-sm rounded-xl px-4 py-3 ${msg.includes('thành công') ? 'bg-blue-50 text-blue-700' : 'bg-pink-50 text-pink-600'}`}>
                {msg}
              </div>
            )}
            <Button type="submit" loading={loading}>
              <User size={16} /> Lưu thay đổi
            </Button>
          </form>
        </Card>
      </div>
    </div>
  )
}
