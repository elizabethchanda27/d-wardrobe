import { useState, useCallback } from 'react'

/**
 * State that can be refreshed from an external source (e.g. localStorage).
 * Call setState(newValue) to update, or refresh() to re-read from getValue().
 */
export function useSyncState<T>(getValue: () => T): [T, (value: T | (() => T)) => void, () => void] {
  const [state, setState] = useState<T>(getValue)
  const refresh = useCallback(() => setState(getValue()), [getValue])
  const setAndRefresh = useCallback(
    (value: T | (() => T)) => {
      setState(value)
      if (typeof value !== 'function') return
      refresh()
    },
    [refresh]
  )
  return [state, setAndRefresh, refresh]
}
