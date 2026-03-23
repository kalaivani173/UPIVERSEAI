import { createContext, useContext, useState, useCallback } from 'react'

const FeatureToastContext = createContext(null)
let _id = 0

export function FeatureToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const addToast = useCallback((message, type = 'info', duration = 4000) => {
    const id = ++_id
    setToasts(prev => [...prev, { id, message, type, duration }])
    if (duration > 0) setTimeout(() => removeToast(id), duration)
    return id
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const removeToast = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id))
  }, [])

  const success = useCallback((msg, dur) => addToast(msg, 'success', dur), [addToast])
  const error   = useCallback((msg, dur) => addToast(msg, 'error',   dur || 6000), [addToast])
  const info    = useCallback((msg, dur) => addToast(msg, 'info',    dur), [addToast])
  const warning = useCallback((msg, dur) => addToast(msg, 'warning', dur), [addToast])

  return (
    <FeatureToastContext.Provider value={{ toasts, addToast, removeToast, success, error, info, warning }}>
      {children}
    </FeatureToastContext.Provider>
  )
}

export function useFeatureToast() {
  const ctx = useContext(FeatureToastContext)
  if (!ctx) throw new Error('useFeatureToast must be used within FeatureToastProvider')
  return ctx
}
