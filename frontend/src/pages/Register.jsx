import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Sparkles } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { Button, Input, Card } from '../components/ui'

export default function Register() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    school: '',
    subject: '',
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const onSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await register(form)
      navigate('/app')
    } catch (err) {
      setError(err.response?.data?.message || 'Đăng ký thất bại')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute top-20 right-10 w-64 h-64 bg-blue-400/20 rounded-full blur-3xl" />
      <div className="absolute bottom-10 left-10 w-72 h-72 bg-pink-400/20 rounded-full blur-3xl" />

      <Card className="w-full max-w-lg p-8 relative z-10">
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-2 mb-4">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-500 to-pink-500 text-white flex items-center justify-center">
              <Sparkles size={20} />
            </div>
          </Link>
          <h1 className="font-display text-2xl font-bold text-slate-900">Tạo tài khoản giáo viên</h1>
          <p className="text-slate-500 mt-1 text-sm">Bắt đầu xây dựng kho học liệu thông minh</p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Input label="Họ và tên" value={form.name} onChange={set('name')} required placeholder="Nguyễn Văn A" />
            <Input label="Môn giảng dạy" value={form.subject} onChange={set('subject')} placeholder="Vật lý" />
          </div>
          <Input label="Email" type="email" value={form.email} onChange={set('email')} required placeholder="email@truong.edu.vn" />
          <Input label="Trường" value={form.school} onChange={set('school')} placeholder="THPT ..." />
          <Input
            label="Mật khẩu"
            type="password"
            value={form.password}
            onChange={set('password')}
            required
            minLength={6}
            placeholder="Ít nhất 6 ký tự"
          />
          {error && (
            <div className="text-sm text-pink-600 bg-pink-50 border border-pink-100 rounded-xl px-4 py-3">
              {error}
            </div>
          )}
          <Button type="submit" loading={loading} className="w-full py-3">
            Đăng ký
          </Button>
        </form>

        <p className="text-center text-sm text-slate-500 mt-6">
          Đã có tài khoản?{' '}
          <Link to="/login" className="text-blue-600 font-semibold hover:text-pink-500">
            Đăng nhập
          </Link>
        </p>
      </Card>
    </div>
  )
}
