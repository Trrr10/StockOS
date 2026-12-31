// Single source of truth for the 4 application roles.
// Database values in Supabase `profiles.role` remain:
//   admin | inventory_manager | procurement_manager | sales_manager

export const ROLES = {
  ADMIN: 'admin',
  INVENTORY_MANAGER: 'inventory_manager',
  SALES_AND_PROCUREMENT: 'procurement_manager',
  ORDER: 'sales_manager',
}

export const ROLE_IDS = Object.values(ROLES)

export const ROLE_META = {
  [ROLES.ADMIN]: {
    label: 'Admin',
    homeRoute: '/admin/dashboard',
    color: '#a78bfa',
  },
  [ROLES.INVENTORY_MANAGER]: {
    label: 'Inventory Manager',
    homeRoute: '/inventory/dashboard',
    color: '#7effd4',
  },
  [ROLES.SALES_AND_PROCUREMENT]: {
    label: 'Sales & Procurement',
    homeRoute: '/procurement/dashboard',
    color: '#fbbf24',
  },
  [ROLES.ORDER]: {
    label: 'Order',
    homeRoute: '/sales/orders',
    color: '#60a5fa',
  },
}

export function getRoleLabel(role) {
  return ROLE_META[role]?.label || 'Unknown'
}

export function getRoleHomeRoute(role) {
  return ROLE_META[role]?.homeRoute || '/login'
}

export function getRoleColor(role) {
  return ROLE_META[role]?.color || '#7effd4'
}

export function isValidRole(role) {
  return Boolean(ROLE_META[role])
}
