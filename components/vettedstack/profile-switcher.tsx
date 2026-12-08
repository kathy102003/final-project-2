'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

export type SwitcherProfileOption = {
  id: string
  label: string
  isActive: boolean
}

export function ProfileSwitcher({
  profiles,
  className = '',
}: {
  profiles: SwitcherProfileOption[]
  className?: string
}) {
  const router = useRouter()
  const active = profiles.find((p) => p.isActive) ?? profiles[0] ?? null
  const [selectedId, setSelectedId] = useState(active?.id ?? '')
  const [switching, setSwitching] = useState(false)

  useEffect(() => {
    setSelectedId(active?.id ?? '')
  }, [active?.id])

  if (profiles.length === 0) return null

  async function handleChange(nextId: string) {
    if (!nextId || nextId === active?.id) return
    const previousId = selectedId
    setSelectedId(nextId)
    setSwitching(true)
    try {
      const response = await fetch('/api/profiles', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileId: nextId, isActive: true }),
      })
      if (!response.ok) {
        setSelectedId(previousId)
        return
      }
      router.refresh()
    } catch {
      setSelectedId(previousId)
    } finally {
      setSwitching(false)
    }
  }

  return (
    <select
      aria-label="Switch active calibration profile"
      disabled={switching}
      value={selectedId}
      onChange={(event) => void handleChange(event.target.value)}
      className={`h-[33px] max-w-[175px] truncate border border-[#C8BC9F] bg-[#FCFBF8] px-2.5 text-[9.5px] font-medium uppercase tracking-[0.14em] text-[#181715] outline-none transition hover:border-[#181715] focus:border-[#181715] disabled:opacity-60 ${className}`}
    >
      {profiles.map((prof) => (
        <option key={prof.id} value={prof.id}>
          {prof.label}
        </option>
      ))}
    </select>
  )
}
