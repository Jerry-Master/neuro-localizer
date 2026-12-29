// Short notices: a toast (gone in 2 s) and an alert (something was lost or refused: it stays until the doctor closes it).
import { useCallback, useRef, useState } from 'react'

export const useNotices = () => {
  const [toastMsg, setToastMsg] = useState<string | null>(null)
  const [alertMsg, setAlertMsg] = useState<string | null>(null)
  const toastT = useRef<number | undefined>(undefined)
  const toast = useCallback((m: string) => { setToastMsg(m); window.clearTimeout(toastT.current); toastT.current = window.setTimeout(() => setToastMsg(null), 2000) }, [])
  return { toastMsg, setToastMsg, alertMsg, setAlertMsg, toast }
}
