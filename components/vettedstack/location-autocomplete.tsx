'use client'

import { useId, useMemo, useState } from 'react'

const popularLocations = [
  'Calgary, Alberta, Canada',
  'Toronto, Ontario, Canada',
  'Vancouver, British Columbia, Canada',
  'Montreal, Quebec, Canada',
  'Ottawa, Ontario, Canada',
  'New York, NY, United States',
  'San Francisco, CA, United States',
  'Seattle, WA, United States',
  'Austin, TX, United States',
  'London, United Kingdom',
  'Sydney, New South Wales, Australia',
  'Remote',
]

export function LocationAutocomplete({
  id,
  value,
  onChange,
  placeholder = 'City, region or country',
  className,
}: {
  id?: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  className?: string
}) {
  const generatedId = useId()
  const listId = id || `location-suggestions-${generatedId}`
  const [focused, setFocused] = useState(false)
  const suggestions = useMemo(() => {
    const query = value.trim().toLowerCase()
    if (query.length < 2) return []
    return popularLocations.filter((location) => location.toLowerCase().includes(query)).slice(0, 5)
  }, [value])

  return (
    <div className="location-autocomplete">
      <input
        id={id}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={focused && suggestions.length > 0}
        aria-controls={listId}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => window.setTimeout(() => setFocused(false), 120)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setFocused(false)
          if (event.key === 'Enter' && focused && suggestions[0]) {
            event.preventDefault()
            onChange(suggestions[0])
            setFocused(false)
          }
        }}
        placeholder={placeholder}
        autoComplete="off"
        className={className}
      />
      {focused && suggestions.length > 0 && (
        <ul id={listId} role="listbox" className="location-suggestions">
          {suggestions.map((location) => (
            <li key={location} role="option" aria-selected={value === location}>
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  onChange(location)
                  setFocused(false)
                }}
              >
                {location}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
