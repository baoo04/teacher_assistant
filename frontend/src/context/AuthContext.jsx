import { createContext, useContext, useEffect, useState } from 'react'
import api from '../api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('educopilot_user') || 'null')
    } catch {
      return null
    }
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem('educopilot_token')
    if (!token) {
      setLoading(false)
      return
    }
    api
      .get('/auth/me')
      .then((res) => {
        setUser(res.data.user)
        localStorage.setItem('educopilot_user', JSON.stringify(res.data.user))
      })
      .catch(() => {
        localStorage.removeItem('educopilot_token')
        localStorage.removeItem('educopilot_user')
        setUser(null)
      })
      .finally(() => setLoading(false))
  }, [])

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password })
    localStorage.setItem('educopilot_token', data.token)
    localStorage.setItem('educopilot_user', JSON.stringify(data.user))
    setUser(data.user)
    return data.user
  }

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload)
    localStorage.setItem('educopilot_token', data.token)
    localStorage.setItem('educopilot_user', JSON.stringify(data.user))
    setUser(data.user)
    return data.user
  }

  const logout = () => {
    localStorage.removeItem('educopilot_token')
    localStorage.removeItem('educopilot_user')
    setUser(null)
  }

  const updateProfile = async (payload) => {
    const { data } = await api.put('/auth/profile', payload)
    setUser(data.user)
    localStorage.setItem('educopilot_user', JSON.stringify(data.user))
    return data.user
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, updateProfile }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
