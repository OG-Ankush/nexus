'use client'

import { useCallback, useRef, useSyncExternalStore } from 'react'
import { sandbox } from './store'
import type { SandboxSnapshot } from './types'

/**
 * Subscribes to a slice of the sandbox snapshot.
 * Selectors should return primitives or stable slice references (e.g. `s => s.nodes`).
 */
export function useSandbox<T>(
  selector: (snapshot: SandboxSnapshot) => T,
  equals: (a: T, b: T) => boolean = Object.is,
): T {
  const selectorRef = useRef(selector)
  selectorRef.current = selector
  const equalsRef = useRef(equals)
  equalsRef.current = equals
  const cache = useRef<{ snap: SandboxSnapshot; selector: typeof selector; value: T } | null>(null)
  const serverCache = useRef<{ selector: typeof selector; value: T } | null>(null)

  const getSelection = useCallback(() => {
    const snap = sandbox.getSnapshot()
    const currentSelector = selectorRef.current
    const cached = cache.current
    if (cached && cached.snap === snap && cached.selector === currentSelector) {
      return cached.value
    }
    const next = currentSelector(snap)
    if (cached && equalsRef.current(cached.value, next)) {
      cache.current = { snap, selector: currentSelector, value: cached.value }
      return cached.value
    }
    cache.current = { snap, selector: currentSelector, value: next }
    return next
  }, [])

  const getServerSelection = useCallback(() => {
    const currentSelector = selectorRef.current
    const cached = serverCache.current
    if (cached && cached.selector === currentSelector) return cached.value
    const value = currentSelector(sandbox.getServerSnapshot())
    serverCache.current = { selector: currentSelector, value }
    return value
  }, [])

  return useSyncExternalStore(sandbox.subscribe, getSelection, getServerSelection)
}
