import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Shield, ChevronDown, Check } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { motion, AnimatePresence } from 'framer-motion'
import toast from 'react-hot-toast'

const ROLES = [
  { id: 'admin',                label: 'Admin',               badge: 'All Access',  color: '#a78bfa', bg: 'rgba(167,139,250,0.15)' },
  { id: 'inventory_manager',   label: 'Inventory Manager',   badge: 'Stock & Items',color: '#7effd4', bg: 'rgba(126,255,212,0.15)' },
  { id: 'sales_manager',       label: 'Sales Manager',       badge: 'Orders & Map', color: '#60a5fa', bg: 'rgba(96,165,250,0.15)' },
  { id: 'procurement_manager', label: 'Procurement Manager', badge: 'POs & Vendors',color: '#fbbf24', bg: 'rgba(251,191,36,0.15)' },
  { id: 'warehouse_staff',     label: 'Warehouse Staff',     badge: 'Barcode/Catalog', color: '#34d399', bg: 'rgba(52,211,153,0.15)' },
  { id: 'accountant',          label: 'Accountant',          badge: 'Audit & Reports', color: '#f472b6', bg: 'rgba(244,114,182,0.15)' },
  { id: 'manufacturer',        label: 'Manufacturer',        badge: 'Batches & Work',  color: '#f87171', bg: 'rgba(248,113,113,0.15)' },
]

export default function RoleSwitcher() {
  const { profile, switchRole } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)

  const currentRole = profile?.role || 'admin'
  const activeRoleObj = ROLES.find(r => r.id === currentRole) || ROLES[0]

  function handleSelect(roleId) {
    if (switchRole) {
      const targetRoute = switchRole(roleId)
      const selected = ROLES.find(r => r.id === roleId)
      toast.success(`Switched role to ${selected?.label}`)
      setOpen(false)
      navigate(targetRoute)
    }
  }

  return (
    <div className="relative z-50">
      <motion.button
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-medium transition-all"
        style={{
          background: 'rgba(255,255,255,0.04)',
          borderColor: activeRoleObj.color + '40',
          color: 'white',
        }}
      >
        <Shield size={13} style={{ color: activeRoleObj.color }} />
        <span className="font-display font-semibold hidden md:inline">{activeRoleObj.label}</span>
        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-md" style={{ background: activeRoleObj.bg, color: activeRoleObj.color }}>
          Role
        </span>
        <ChevronDown size={12} className={`text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </motion.button>

      <AnimatePresence>
        {open && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.95 }}
              transition={{ duration: 0.15 }}
              className="absolute right-0 top-10 w-64 rounded-2xl overflow-hidden shadow-2xl z-50 p-2"
              style={{
                background: '#0d0e1a',
                border: '1px solid rgba(255,255,255,0.1)',
                backdropFilter: 'blur(20px)',
              }}
            >
              <div className="px-3 py-2 border-b border-white/5 mb-1">
                <p className="text-[10px] uppercase font-mono tracking-wider text-slate-400">Switch Portal / Role</p>
                <p className="text-xs text-slate-300">Select a role to preview its workspace</p>
              </div>

              <div className="space-y-0.5 max-h-72 overflow-y-auto">
                {ROLES.map((r) => {
                  const isSelected = currentRole === r.id
                  return (
                    <button
                      key={r.id}
                      onClick={() => handleSelect(r.id)}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-left transition-all hover:bg-white/5"
                      style={{
                        background: isSelected ? r.bg : 'transparent',
                      }}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className="w-2 h-2 rounded-full flex-shrink-0"
                          style={{ background: r.color }}
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-white truncate">{r.label}</p>
                          <p className="text-[10px] text-slate-400 truncate">{r.badge}</p>
                        </div>
                      </div>
                      {isSelected && <Check size={14} style={{ color: r.color }} />}
                    </button>
                  )
                })}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  )
}
