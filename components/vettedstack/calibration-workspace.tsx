'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { OnboardingView } from '@/components/vettedstack/onboarding-view'
import { RoleLedgerView } from '@/components/vettedstack/role-ledger-view'
import type { OnboardingAnswers } from '@/lib/onboarding-types'
import type { SavedCalibrationProfile } from '@/lib/role-ledger'

export function CalibrationWorkspace({
  isSignedIn,
  initialProfiles,
  startNewProfile = false,
}: {
  isSignedIn: boolean
  initialProfiles: SavedCalibrationProfile[]
  startNewProfile?: boolean
}) {
  const router = useRouter()
  const [profiles, setProfiles] = useState<SavedCalibrationProfile[]>(initialProfiles)

  useEffect(() => {
    setProfiles(initialProfiles)
  }, [initialProfiles])
  const activeProfile = profiles.find((p) => p.isActive) ?? profiles[0] ?? null

  const [guestProfile, setGuestProfile] = useState<OnboardingAnswers | null>(null)
  const [viewMode, setViewMode] = useState<'wizard' | 'ledger'>(
    !startNewProfile && isSignedIn && initialProfiles.length > 0 ? 'ledger' : 'wizard',
  )
  const [editingProfileId, setEditingProfileId] = useState<string | null>(
    startNewProfile ? null : (activeProfile?.id ?? null),
  )

  useEffect(() => {
    if (startNewProfile) {
      setEditingProfileId(null)
      setViewMode('wizard')
    }
  }, [startNewProfile])

  function clearNewProfileParam() {
    if (typeof window !== 'undefined' && window.location.search.includes('newProfile=')) {
      window.history.replaceState(null, '', '/')
    }
  }

  async function handleWizardComplete(answers: OnboardingAnswers) {
    if (isSignedIn) {
      const response = await fetch('/api/profiles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingProfileId ?? undefined,
          answers,
          scrapeIntervalHours: activeProfile?.scrapeIntervalHours ?? 24,
        }),
      })
      const payload = (await response.json()) as {
        profiles?: SavedCalibrationProfile[]
        error?: string
      }
      if (!response.ok || !Array.isArray(payload.profiles)) {
        throw new Error(payload.error || 'Could not save calibration profile.')
      }
      setProfiles(payload.profiles)
      clearNewProfileParam()
      setViewMode('ledger')
      router.refresh()
      return
    }

    setGuestProfile(answers)
    clearNewProfileParam()
    setViewMode('ledger')
  }

  if (viewMode === 'ledger' && ((isSignedIn && activeProfile) || guestProfile)) {
    return (
      <RoleLedgerView
        isSignedIn={isSignedIn}
        profiles={profiles}
        activeProfile={activeProfile}
        guestProfile={guestProfile}
        onGuestProfileUpdated={(updated) => setGuestProfile(updated)}
        onNewProfile={() => {
          setEditingProfileId(null)
          setViewMode('wizard')
        }}
        onProfilesUpdated={(updated) => setProfiles(updated)}
      />
    )
  }

  const wizardInitial = editingProfileId
    ? (profiles.find((p) => p.id === editingProfileId)?.answers ?? guestProfile)
    : null

  const canCancel = Boolean((isSignedIn && profiles.length > 0) || guestProfile)

  return (
    <OnboardingView
      key={editingProfileId || 'new-profile'}
      initialProfile={wizardInitial}
      onComplete={handleWizardComplete}
      onCancel={
        canCancel
          ? () => {
              clearNewProfileParam()
              setViewMode('ledger')
            }
          : undefined
      }
      submitLabel="Find my matching roles"
    />
  )
}
