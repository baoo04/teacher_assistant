export function PageHeader({ eyebrow, title, subtitle, action }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
      <div>
        {eyebrow && (
          <div className="text-xs font-semibold uppercase tracking-wider text-pink-500 mb-2">
            {eyebrow}
          </div>
        )}
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900">{title}</h1>
        {subtitle && <p className="text-slate-500 mt-2 max-w-2xl">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

export function Card({ children, className = '', ...props }) {
  return (
    <div className={`glass rounded-3xl shadow-sm shadow-blue-100/40 ${className}`} {...props}>
      {children}
    </div>
  )
}

export function Button({ children, variant = 'primary', className = '', loading, ...props }) {
  const base =
    'inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl text-sm font-semibold transition disabled:opacity-60 disabled:cursor-not-allowed'
  const variants = {
    primary: 'gradient-btn',
    secondary: 'bg-white text-blue-600 border border-blue-200 hover:bg-blue-50',
    ghost: 'text-slate-600 hover:bg-white/80',
    danger: 'bg-pink-50 text-pink-600 hover:bg-pink-100',
  }
  return (
    <button className={`${base} ${variants[variant]} ${className}`} disabled={loading || props.disabled} {...props}>
      {loading && (
        <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
      )}
      {children}
    </button>
  )
}

export function Input({ label, className = '', ...props }) {
  return (
    <label className="block">
      {label && <span className="block text-sm font-medium text-slate-700 mb-1.5">{label}</span>}
      <input
        className={`w-full px-4 py-3 rounded-2xl border border-slate-200 bg-white/80 focus:outline-none focus:ring-2 focus:ring-blue-400/40 focus:border-blue-400 transition ${className}`}
        {...props}
      />
    </label>
  )
}

export function Select({ label, children, className = '', ...props }) {
  return (
    <label className="block">
      {label && <span className="block text-sm font-medium text-slate-700 mb-1.5">{label}</span>}
      <select
        className={`w-full px-4 py-3 rounded-2xl border border-slate-200 bg-white/80 focus:outline-none focus:ring-2 focus:ring-blue-400/40 focus:border-blue-400 transition ${className}`}
        {...props}
      >
        {children}
      </select>
    </label>
  )
}

export function Textarea({ label, className = '', ...props }) {
  return (
    <label className="block">
      {label && <span className="block text-sm font-medium text-slate-700 mb-1.5">{label}</span>}
      <textarea
        className={`w-full px-4 py-3 rounded-2xl border border-slate-200 bg-white/80 focus:outline-none focus:ring-2 focus:ring-blue-400/40 focus:border-blue-400 transition resize-y min-h-[100px] ${className}`}
        {...props}
      />
    </label>
  )
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="text-center py-16 px-6">
      <div className="w-16 h-16 mx-auto rounded-3xl bg-gradient-to-br from-blue-100 to-pink-100 flex items-center justify-center text-blue-500 mb-4">
        {Icon && <Icon size={28} />}
      </div>
      <h3 className="font-display text-xl font-semibold text-slate-800">{title}</h3>
      {description && <p className="text-slate-500 mt-2 max-w-md mx-auto">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}

export function Badge({ children, tone = 'blue' }) {
  const tones = {
    blue: 'bg-blue-50 text-blue-700 border-blue-100',
    pink: 'bg-pink-50 text-pink-700 border-pink-100',
    slate: 'bg-slate-50 text-slate-600 border-slate-100',
  }
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${tones[tone]}`}>
      {children}
    </span>
  )
}
