import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  BookOpen,
  FileText,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  ClipboardList,
  User,
  Sparkles,
  Menu,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '../context/AuthContext'

const nav = [
  { to: '/app', end: true, label: 'Tổng quan', icon: LayoutDashboard },
  { to: '/app/documents', label: 'Kho học liệu', icon: BookOpen },
  { to: '/app/lesson-plans', label: 'Soạn giáo án', icon: FileText },
  { to: '/app/exams', label: 'Tạo đề thi', icon: ClipboardList },
  { to: '/app/chat', label: 'Chatbot giáo vụ', icon: MessageCircle },
  { to: '/app/profile', label: 'Hồ sơ', icon: User },
]

export default function AppLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const NavItems = ({ onClick }) =>
    nav.map((item) => (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.end}
        onClick={onClick}
        className={({ isActive }) =>
          `flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-medium transition-all ${
            isActive
              ? 'bg-gradient-to-r from-blue-500 to-pink-500 text-white shadow-lg shadow-pink-200/50'
              : 'text-slate-600 hover:bg-white/80 hover:text-blue-600'
          }`
        }
      >
        <item.icon size={18} />
        {item.label}
      </NavLink>
    ))

  return (
    <div className="min-h-screen flex">
      <aside className="hidden lg:flex w-72 flex-col glass border-r border-white/60 sticky top-0 h-screen p-5">
        <div className="flex items-center gap-3 px-2 mb-8">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-500 to-pink-500 flex items-center justify-center text-white shadow-lg shadow-blue-200">
            <Sparkles size={22} />
          </div>
          <div>
            <div className="font-display text-xl font-bold gradient-text">EduCopilot</div>
            <div className="text-xs text-slate-500">Trợ lý số giáo viên</div>
          </div>
        </div>
        <nav className="flex flex-col gap-1.5 flex-1">
          <NavItems />
        </nav>
        <div className="mt-4 p-4 rounded-2xl bg-gradient-to-br from-blue-50 to-pink-50 border border-blue-100">
          <div className="text-sm font-semibold text-slate-800">{user?.name}</div>
          <div className="text-xs text-slate-500 mt-0.5 truncate">{user?.email}</div>
          <button
            onClick={handleLogout}
            className="mt-3 w-full flex items-center justify-center gap-2 text-sm text-pink-600 hover:text-pink-700 font-medium py-2 rounded-xl hover:bg-white/70 transition"
          >
            <LogOut size={16} /> Đăng xuất
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="lg:hidden sticky top-0 z-30 glass border-b border-white/60 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-pink-500 flex items-center justify-center text-white">
              <Sparkles size={18} />
            </div>
            <span className="font-display font-bold gradient-text">EduCopilot</span>
          </div>
          <button
            onClick={() => setOpen(!open)}
            className="p-2 rounded-xl hover:bg-white/80 text-slate-600"
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </header>

        {open && (
          <div className="lg:hidden fixed inset-0 z-40 bg-slate-900/30 backdrop-blur-sm" onClick={() => setOpen(false)}>
            <div
              className="absolute right-0 top-0 h-full w-72 bg-white p-5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <nav className="flex flex-col gap-1.5 mt-8">
                <NavItems onClick={() => setOpen(false)} />
              </nav>
              <button
                onClick={handleLogout}
                className="mt-6 w-full flex items-center gap-2 px-4 py-3 text-pink-600 font-medium"
              >
                <LogOut size={18} /> Đăng xuất
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
