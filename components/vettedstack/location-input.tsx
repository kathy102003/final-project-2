'use client'

import { useEffect, useMemo, useRef, useState } from 'react'

type LocationEntry = {
  label: string
  kind: 'city' | 'region' | 'remote'
}

const LOCATION_CATALOG: LocationEntry[] = [
  // Remote options
  { label: 'Remote', kind: 'remote' },
  { label: 'Remote (US)', kind: 'remote' },
  { label: 'Remote (Canada)', kind: 'remote' },
  { label: 'Remote (North America)', kind: 'remote' },
  { label: 'Remote (Global)', kind: 'remote' },
  { label: 'Remote (Europe)', kind: 'remote' },

  // Canada cities
  { label: 'Calgary, Canada', kind: 'city' },
  { label: 'Toronto, Canada', kind: 'city' },
  { label: 'Vancouver, Canada', kind: 'city' },
  { label: 'Montreal, Canada', kind: 'city' },
  { label: 'Ottawa, Canada', kind: 'city' },
  { label: 'Waterloo, Canada', kind: 'city' },
  { label: 'Edmonton, Canada', kind: 'city' },
  { label: 'Victoria, Canada', kind: 'city' },
  { label: 'Winnipeg, Canada', kind: 'city' },
  { label: 'Halifax, Canada', kind: 'city' },
  { label: 'Quebec City, Canada', kind: 'city' },
  { label: 'Mississauga, Canada', kind: 'city' },
  { label: 'Kitchener, Canada', kind: 'city' },
  { label: 'London, Canada', kind: 'city' },

  // United States metros
  { label: 'San Francisco, CA', kind: 'city' },
  { label: 'New York, NY', kind: 'city' },
  { label: 'Seattle, WA', kind: 'city' },
  { label: 'Austin, TX', kind: 'city' },
  { label: 'Boston, MA', kind: 'city' },
  { label: 'Los Angeles, CA', kind: 'city' },
  { label: 'Chicago, IL', kind: 'city' },
  { label: 'Denver, CO', kind: 'city' },
  { label: 'Miami, FL', kind: 'city' },
  { label: 'Atlanta, GA', kind: 'city' },
  { label: 'Dallas, TX', kind: 'city' },
  { label: 'Houston, TX', kind: 'city' },
  { label: 'Washington, DC', kind: 'city' },
  { label: 'San Jose, CA', kind: 'city' },
  { label: 'San Diego, CA', kind: 'city' },
  { label: 'Raleigh, NC', kind: 'city' },
  { label: 'Pittsburgh, PA', kind: 'city' },
  { label: 'Minneapolis, MN', kind: 'city' },
  { label: 'Phoenix, AZ', kind: 'city' },
  { label: 'Portland, OR', kind: 'city' },
  { label: 'Salt Lake City, UT', kind: 'city' },
  { label: 'Philadelphia, PA', kind: 'city' },
  { label: 'Charlotte, NC', kind: 'city' },
  { label: 'Nashville, TN', kind: 'city' },
  { label: 'Detroit, MI', kind: 'city' },
  { label: 'Boulder, CO', kind: 'city' },
  { label: 'Bellevue, WA', kind: 'city' },
  { label: 'Redmond, WA', kind: 'city' },
  { label: 'Palo Alto, CA', kind: 'city' },
  { label: 'Mountain View, CA', kind: 'city' },
  { label: 'Cambridge, MA', kind: 'city' },
  { label: 'Brooklyn, NY', kind: 'city' },
  { label: 'Irvine, CA', kind: 'city' },
  { label: 'Columbus, OH', kind: 'city' },
  { label: 'Indianapolis, IN', kind: 'city' },
  { label: 'Madison, WI', kind: 'city' },
  { label: 'Ann Arbor, MI', kind: 'city' },

  // International hubs
  { label: 'London, UK', kind: 'city' },
  { label: 'Berlin, Germany', kind: 'city' },
  { label: 'Munich, Germany', kind: 'city' },
  { label: 'Amsterdam, Netherlands', kind: 'city' },
  { label: 'Dublin, Ireland', kind: 'city' },
  { label: 'Paris, France', kind: 'city' },
  { label: 'Zurich, Switzerland', kind: 'city' },
  { label: 'Stockholm, Sweden', kind: 'city' },
  { label: 'Barcelona, Spain', kind: 'city' },
  { label: 'Madrid, Spain', kind: 'city' },
  { label: 'Lisbon, Portugal', kind: 'city' },
  { label: 'Warsaw, Poland', kind: 'city' },
  { label: 'Prague, Czechia', kind: 'city' },
  { label: 'Singapore', kind: 'city' },
  { label: 'Tokyo, Japan', kind: 'city' },
  { label: 'Sydney, Australia', kind: 'city' },
  { label: 'Melbourne, Australia', kind: 'city' },
  { label: 'Bengaluru, India', kind: 'city' },
  { label: 'Hyderabad, India', kind: 'city' },
  { label: 'Mumbai, India', kind: 'city' },
  { label: 'Seoul, South Korea', kind: 'city' },
  { label: 'Ho Chi Minh City, Vietnam', kind: 'city' },
  { label: 'Hanoi, Vietnam', kind: 'city' },
  { label: 'Tel Aviv, Israel', kind: 'city' },
  { label: 'Dubai, UAE', kind: 'city' },
  { label: 'Mexico City, Mexico', kind: 'city' },
  { label: 'São Paulo, Brazil', kind: 'city' },
  { label: 'Buenos Aires, Argentina', kind: 'city' },

  // States, provinces & countries
  { label: 'California, United States', kind: 'region' },
  { label: 'Texas, United States', kind: 'region' },
  { label: 'New York, United States', kind: 'region' },
  { label: 'Washington, United States', kind: 'region' },
  { label: 'Massachusetts, United States', kind: 'region' },
  { label: 'Colorado, United States', kind: 'region' },
  { label: 'Florida, United States', kind: 'region' },
  { label: 'Illinois, United States', kind: 'region' },
  { label: 'United States', kind: 'region' },
  { label: 'Canada', kind: 'region' },
  { label: 'United Kingdom', kind: 'region' },
  { label: 'Germany', kind: 'region' },
  { label: 'European Union', kind: 'region' },
  { label: 'Australia', kind: 'region' },
  { label: 'India', kind: 'region' },
]

function rankLocationSuggestions(query: string): LocationEntry[] {
  const q = query.trim().toLowerCase()
  if (!q) {
    return LOCATION_CATALOG.filter((item) =>
      [
        'Calgary, Canada',
        'Toronto, Canada',
        'San Francisco, CA',
        'New York, NY',
        'Seattle, WA',
        'Remote',
        'London, UK',
      ].includes(item.label),
    )
  }

  const scored: Array<{ entry: LocationEntry; tier: number }> = []
  for (const entry of LOCATION_CATALOG) {
    const lower = entry.label.toLowerCase()
    const idx = lower.indexOf(q)
    if (idx === -1) continue

    let tier: number
    if (idx === 0) {
      tier = entry.kind === 'city' ? 0 : 1
    } else if (/[\s,(]/.test(lower[idx - 1] || '')) {
      tier = entry.kind === 'city' ? 2 : 3
    } else {
      tier = entry.kind === 'city' ? 4 : 5
    }
    scored.push({ entry, tier })
  }

  scored.sort(
    (a, b) => a.tier - b.tier || a.entry.label.localeCompare(b.entry.label),
  )

  return scored.slice(0, 7).map((s) => s.entry)
}

export function LocationInput({
  id,
  value,
  onChange,
  placeholder = 'City, region or Remote',
  className = '',
  maxLength = 120,
  autoComplete = 'off',
}: {
  id?: string
  value: string
  onChange: (next: string) => void
  placeholder?: string
  className?: string
  maxLength?: number
  autoComplete?: string
}) {
  const [open, setOpen] = useState(false)
  const [highlighted, setHighlighted] = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)

  const suggestions = useMemo(() => rankLocationSuggestions(value), [value])

  useEffect(() => {
    setHighlighted(0)
  }, [value])

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  function selectSuggestion(label: string) {
    onChange(label)
    setOpen(false)
  }

  return (
    <div ref={containerRef} className="relative w-full">
      <input
        id={id}
        type="text"
        role="combobox"
        aria-expanded={open && suggestions.length > 0}
        aria-autocomplete="list"
        value={value}
        maxLength={maxLength}
        autoComplete={autoComplete}
        placeholder={placeholder}
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          onChange(event.target.value)
          setOpen(true)
        }}
        onKeyDown={(event) => {
          if (!open || suggestions.length === 0) return
          if (event.key === 'ArrowDown') {
            event.preventDefault()
            setHighlighted((idx) => (idx + 1) % suggestions.length)
          } else if (event.key === 'ArrowUp') {
            event.preventDefault()
            setHighlighted((idx) => (idx - 1 + suggestions.length) % suggestions.length)
          } else if (event.key === 'Enter' && highlighted >= 0 && highlighted < suggestions.length) {
            event.preventDefault()
            selectSuggestion(suggestions[highlighted].label)
          } else if (event.key === 'Escape') {
            setOpen(false)
          }
        }}
        className={className}
      />

      {open && suggestions.length > 0 && (
        <ul
          role="listbox"
          className="absolute left-0 right-0 top-full z-40 mt-1 max-h-56 overflow-y-auto border border-[#BFA97E] bg-[#FCFBF8] shadow-sm"
        >
          {suggestions.map((item, idx) => {
            const active = idx === highlighted
            return (
              <li
                key={item.label}
                role="option"
                aria-selected={active}
                onMouseDown={(event) => {
                  event.preventDefault()
                  selectSuggestion(item.label)
                }}
                onMouseEnter={() => setHighlighted(idx)}
                className={`flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-xs transition ${
                  active ? 'bg-[#181715] text-[#F6F3EC]' : 'text-[#181715] hover:bg-[#F2EDE3]'
                }`}
              >
                <span>{item.label}</span>
                <span
                  className={`text-[9px] uppercase tracking-[0.12em] ${
                    active ? 'text-[#D6CBB8]' : 'text-[#8C7245]'
                  }`}
                >
                  {item.kind}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
