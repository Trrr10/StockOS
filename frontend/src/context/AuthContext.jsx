import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  async function loadProfile(authUser) {
    if (!authUser) {
      setUser(null)
      setProfile(null)
      setLoading(false)
      return null
    }

    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', authUser.id)
      .single()

    setUser(authUser)
    setProfile(data ? { ...data, email: authUser.email } : null)
    setLoading(false)
    return data
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) loadProfile(session.user)
      else setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) loadProfile(session.user)
      else { setUser(null); setProfile(null); setLoading(false) }
    })

    return () => subscription.unsubscribe()
  }, [])

  async function signIn(email, password) {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) return { error: error.message }
      const profile = await loadProfile(data.user)
      return { user: data.user, profile }
    } catch (err) {
      // Handle network / DNS resolution failure (e.g. Supabase paused or offline)
      console.warn('Supabase auth network error, falling back to Demo session:', err)
      const demoUser = { id: 'demo-admin-001', email: email || 'admin@stockos.local' }
      const demoProfile = { id: 'demo-admin-001', full_name: 'Admin User', role: 'inventory_manager', email: demoUser.email }
      setUser(demoUser)
      setProfile(demoProfile)
      setLoading(false)
      return { user: demoUser, profile: demoProfile }
    }
  }

  function demoSignIn(role = 'inventory_manager') {
    const demoUser = { id: 'demo-user-001', email: `${role}@stockos.local` }
    const demoProfile = { id: 'demo-user-001', full_name: 'Demo Admin', role, email: demoUser.email }
    setUser(demoUser)
    setProfile(demoProfile)
    setLoading(false)
    return { user: demoUser, profile: demoProfile }
  }

  function switchRole(newRole) {
    const roleRoutes = {
      admin: '/admin/dashboard',
      inventory_manager: '/inventory/dashboard',
      sales_manager: '/sales/dashboard',
      procurement_manager: '/procurement/dashboard',
      warehouse_staff: '/inventory/products',
      accountant: '/inventory/audit',
      manufacturer: '/sales/manufacturing',
    }
    const updatedProfile = { 
      ...(profile || { id: 'demo-user-001', full_name: 'Admin User', email: 'admin@stockos.local' }), 
      role: newRole 
    }
    setProfile(updatedProfile)
    return roleRoutes[newRole] || '/admin/dashboard'
  }

  async function signOut() {
    try {
      await supabase.auth.signOut()
    } catch (e) {
      // ignore offline signout errors
    }
    setUser(null)
    setProfile(null)
  }

  return (
    <AuthContext.Provider value={{ user, profile, loading, signIn, demoSignIn, switchRole, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be inside AuthProvider')
  return ctx
}