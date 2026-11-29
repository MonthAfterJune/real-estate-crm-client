import { useEffect, useRef, useState } from 'react'
import { Navigate } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import { usersService } from '../../services'
import type { UserResponse } from '../../services'
import Panel from '../../components/Panel'
import { workflowError } from './workflowHelpers'

export default function Settings() {
  const { user } = useAuth()
  const [rows, setRows] = useState<UserResponse[]>([]), [loading, setLoading] = useState(true), [error, setError] = useState('')
  const [confirming, setConfirming] = useState<number | null>(null), [saving, setSaving] = useState(false), [retry, setRetry] = useState(0), [notice, setNotice] = useState('')
  const busy = useRef(false)
  useEffect(() => {
    if (user?.role !== 'admin') return
    const controller = new AbortController()
    usersService.getAll({ signal: controller.signal }).then(items => { if (!controller.signal.aborted) setRows(items) })
      .catch((failure: unknown) => { if (!controller.signal.aborted) setError(workflowError(failure, 'Unable to load user access.')) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [user?.role, retry])
  if (user?.role !== 'admin') return <Navigate to="/agent/dashboard" replace />
  async function deactivate(id: number) {
    if (busy.current) return
    busy.current = true; setSaving(true); setError(''); setNotice('')
    try {
      await usersService.delete(id)
      setRows(items => items.map(item => item.id === id ? { ...item, isActive: false } : item)); setConfirming(null); setNotice('User deactivated. Historical records are retained.')
      try { setRows(await usersService.getAll()) } catch { setNotice('User deactivated, but user access could not be refreshed.'); }
    } catch (failure) { setError(workflowError(failure, 'Unable to deactivate user.')) }
    finally { busy.current = false; setSaving(false) }
  }
  return <div className="min-w-0 text-left"><h1 className="mb-6 font-display text-[26px]">Settings</h1><Panel title="User access"><div className="space-y-4 p-5">
    {loading && <p role="status">Loading user access…</p>}{error && <p role="alert" className="text-[13px] text-brick">{error}</p>}{notice && <p role="status" className="text-[13px]">{notice}</p>}
    <button type="button" disabled={saving} onClick={() => { setLoading(true); setError(''); setRetry(n => n + 1) }} className="text-[13px] text-secondary underline">Refresh</button>
    <ul className="space-y-3">{rows.map(row => <li key={row.id} data-user-id={row.id} className="min-w-0 rounded-sm border border-line p-3 text-[13px] wrap-anywhere"><p className="font-semibold">{row.fullName}</p><p>{row.email} · {row.role?.name} · {row.isActive ? 'Active' : 'Inactive'}</p>{row.isActive && (confirming === row.id ? <div className="mt-3 flex flex-wrap gap-3"><button type="button" disabled={saving} onClick={() => { void deactivate(row.id) }} className="text-brick underline">Confirm deactivation</button><button type="button" disabled={saving} onClick={() => setConfirming(null)} className="text-secondary underline">Cancel</button></div> : <button type="button" disabled={saving} onClick={() => setConfirming(row.id)} className="mt-3 text-secondary underline">Deactivate user</button>)}</li>)}</ul>
  </div></Panel></div>
}
