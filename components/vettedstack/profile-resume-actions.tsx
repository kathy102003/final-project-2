'use client'

import { useState } from 'react'
import { Check, Clipboard, Printer } from 'lucide-react'

export function ProfileResumeActions({ resumeText }: { resumeText: string }) {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    if (!resumeText) return
    try {
      await navigator.clipboard.writeText(resumeText)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // Ignore clipboard failures.
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 print:hidden">
      {resumeText.trim().length > 0 && (
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1.5 border border-[#C8BC9F] bg-[#FCFBF8] px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#181715] hover:border-[#181715]"
        >
          {copied ? <Check size={12} className="text-[#8C7245]" /> : <Clipboard size={12} />}
          {copied ? 'COPIED' : 'COPY RESUME TEXT'}
        </button>
      )}
      <button
        type="button"
        onClick={() => window.print()}
        className="inline-flex items-center gap-1.5 border border-[#181715] bg-[#181715] px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#F6F3EC] hover:bg-[#2E2B26]"
      >
        <Printer size={12} /> PRINT / SAVE PDF
      </button>
    </div>
  )
}
