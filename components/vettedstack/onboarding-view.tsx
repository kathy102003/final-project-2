'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { ArrowRight, BadgeCheck, BriefcaseBusiness, Check, Code2, FileUp, Heart, Laptop, MapPin, Sparkles, Target, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { saveOnboardingProfile } from '@/app/actions/onboarding'
import { dislikeOptions, roleOptions, techOptions } from '@/lib/vettedstack-data'
import type { OnboardingAnswers } from '@/lib/onboarding-types'

const steps = ['Basics', 'Roles & craft', 'Boundaries', 'Work preferences']
const workStyles = ['Remote', 'Hybrid', 'On-site']
const companySizes = ['Startup', 'Mid-size', 'Enterprise']
const employmentTypeOptions = ['Full-time', 'Internship', 'Part-time']
const initialRoles = ['Frontend', 'Full-Stack']
const initialSkills = ['React', 'TypeScript']

export function OnboardingView({ initialProfile }: { initialProfile: OnboardingAnswers | null }) {
  const router = useRouter()
  const uploadRef = useRef<HTMLInputElement>(null)
  const [step, setStep] = useState(0)
  const [profileMode, setProfileMode] = useState<'manual' | 'resume' | null>(initialProfile?.profileMode ?? null)
  const [fileName, setFileName] = useState(initialProfile?.resumeFilename ?? '')
  const [fullName, setFullName] = useState(initialProfile?.fullName ?? '')
  const [email, setEmail] = useState(initialProfile?.email ?? '')
  const [phone, setPhone] = useState(initialProfile?.phone ?? '')
  const [location, setLocation] = useState(initialProfile?.location ?? '')
  const [education, setEducation] = useState(initialProfile?.education ?? '')
  const [username, setUsername] = useState(initialProfile?.githubUsername ?? '')
  const [roles, setRoles] = useState<string[]>(initialProfile?.roles ?? initialRoles)
  const [loves, setLoves] = useState<string[]>(initialProfile?.loves ?? initialSkills)
  const [dislikes, setDislikes] = useState<string[]>(initialProfile?.dislikes ?? [])
  const [workStyle, setWorkStyle] = useState(initialProfile?.workStyle ?? 'Remote')
  const [companySize, setCompanySize] = useState(initialProfile?.companySize ?? 'Mid-size')
  const [employmentTypes, setEmploymentTypes] = useState<string[]>(initialProfile?.employmentTypes ?? ['Full-time'])
  const [salaryFloor, setSalaryFloor] = useState(initialProfile?.salaryFloor ?? 70000)
  const [customRole, setCustomRole] = useState('')
  const [customSkill, setCustomSkill] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  function toggle(value: string, current: string[], update: (values: string[]) => void) {
    update(current.includes(value) ? current.filter((item) => item !== value) : [...current, value])
  }

  function addCustom(value: string, current: string[], update: (values: string[]) => void, clear: () => void) {
    const cleaned = value.trim().replace(/\s+/g, ' ').slice(0, 60)
    if (cleaned && !current.some((item) => item.toLowerCase() === cleaned.toLowerCase())) update([...current, cleaned])
    clear()
  }

  async function finish() {
    setBusy(true)
    setError('')
    try {
      await saveOnboardingProfile({ profileMode, resumeFilename: fileName, fullName, email, phone, location, education, githubUsername: username, roles, loves, dislikes, workStyle, companySize, employmentTypes, salaryFloor })
      router.push('/jobs')
    } catch {
      setError('We couldn’t save your calibration just yet. Please try again.')
      setBusy(false)
    }
  }

  function skip() {
    if (step === 0 && !profileMode) setProfileMode('manual')
    if (step === 1) { setRoles([]); setLoves([]) }
    if (step === 2) setDislikes([])
    if (step === 3) { void finish(); return }
    setStep((current) => Math.min(3, current + 1))
  }

  const toggleCard = (value: string, selected: string, onSelect: (item: string) => void, Icon: typeof Laptop) => (
    <button key={value} type="button" onClick={() => onSelect(value)} aria-pressed={selected === value} className={`selection-card ${selected === value ? 'selection-card-active' : ''}`}>
      <Icon size={17} /><span>{value}</span>{selected === value && <Check size={15} className="ml-auto" />}
    </button>
  )

  const customEntry = (label: string, value: string, setValue: (value: string) => void, values: string[], setValues: (values: string[]) => void, placeholder: string) => (
    <form className="custom-entry" onSubmit={(event) => { event.preventDefault(); addCustom(value, values, setValues, () => setValue('')) }}>
      <input aria-label={label} value={value} onChange={(event) => setValue(event.target.value)} placeholder={placeholder} maxLength={60} />
      <button type="submit" className="add-choice-button">+ Add</button>
    </form>
  )

  return (
    <main className="calibration-page calibration-refresh">
      <div className="calibration-intro">
        <div className="eyebrow"><Sparkles size={13} /> A BETTER FIT STARTS HERE</div>
        <h1>Find work that<br /><em>feels like you.</em></h1>
        <p>Tell us what you’re good at and what you’re looking for. We’ll match you with roles worth your time.</p>
        <div className="editorial-note"><span className="editorial-rule" /><p>Thoughtful matches begin with a little context. This takes about two minutes, and you can skip anything you’d rather not share.</p></div>
      </div>

      <section className="calibration-card" aria-labelledby="calibration-heading">
        <div className="wizard-topline"><span>YOUR CALIBRATION</span><span>0{step + 1} <span className="muted">/ 04</span></span></div>
        <div className="progress-track" aria-label={`Step ${step + 1} of 4`}><span style={{ width: `${((step + 1) / 4) * 100}%` }} /></div>
        <nav className="wizard-steps" aria-label="Calibration progress">{steps.map((label, index) => <div key={label} className={`wizard-step ${index === step ? 'is-current' : ''} ${index < step ? 'is-complete' : ''}`}><span>{index < step ? <Check size={12} /> : `0${index + 1}`}</span><span className="wizard-step-label">{label}</span></div>)}</nav>
        <div className="wizard-heading"><div className="eyebrow">STEP {step + 1} OF 4</div><h2 id="calibration-heading">{['Start with the basics', 'Roles & core craft', 'Boundaries & dealbreakers', 'Your ideal work setup'][step]}</h2><p>{['Choose the quickest way to build your profile. You can update everything later.', 'Select the roles you’re targeting and the technologies you command. Add your own, too.', 'Set the boundaries that help us filter out misaligned roles.', 'Tell us what kind of work you want and where you thrive.'][step]}</p></div>

        {step === 0 && <div className="wizard-fields">
          <fieldset><legend className="field-label">How would you like to get started?</legend><div className="profile-choice-grid">
            <button type="button" onClick={() => setProfileMode('manual')} aria-pressed={profileMode === 'manual'} className={`profile-choice ${profileMode === 'manual' ? 'profile-choice-active' : ''}`}><span className="profile-choice-icon"><Users size={19} /></span><strong>Fill it yourself</strong><span>Add your details with a few quick fields.</span></button>
            <button type="button" onClick={() => { setProfileMode('resume'); uploadRef.current?.click() }} aria-pressed={profileMode === 'resume'} className={`profile-choice ${profileMode === 'resume' ? 'profile-choice-active' : ''}`}><span className="profile-choice-icon"><FileUp size={19} /></span><strong>Upload a resume</strong><span>Choose a PDF to use as your starting point.</span></button>
          </div></fieldset>
          {profileMode === 'manual' && <fieldset className="profile-details-grid"><legend className="field-label">Your details</legend>
            <label className="profile-input-label">Full name<input value={fullName} onChange={(event) => setFullName(event.target.value)} autoComplete="name" placeholder="Your name" maxLength={120} /></label>
            <label className="profile-input-label">Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" placeholder="you@example.com" maxLength={254} /></label>
            <label className="profile-input-label">Phone<input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} autoComplete="tel" placeholder="Your phone number" maxLength={40} /></label>
            <label className="profile-input-label">Location<input value={location} onChange={(event) => setLocation(event.target.value)} autoComplete="address-level2" placeholder="City, region" maxLength={120} /></label>
            <label className="profile-input-label profile-input-wide">Education<input value={education} onChange={(event) => setEducation(event.target.value)} placeholder="School, degree, or area of study" maxLength={240} /></label>
          </fieldset>}
          {profileMode === 'resume' && <div className="resume-upload-panel"><input ref={uploadRef} type="file" accept="application/pdf,.pdf" className="sr-only" onChange={(event) => setFileName(event.target.files?.[0]?.name ?? '')} /><FileUp size={18} /><div><strong>{fileName || 'Choose your resume PDF'}</strong><p>PDF up to 10 MB. Resume details can be reviewed and added in a later step.</p></div><button type="button" onClick={() => uploadRef.current?.click()} className="add-choice-button">{fileName ? 'Change file' : 'Choose file'}</button></div>}
          <div><label className="field-label" htmlFor="github-username">GitHub username <span>OPTIONAL</span></label><div className="input-shell"><Code2 size={15} /><span>github.com/</span><input id="github-username" value={username} onChange={(event) => setUsername(event.target.value.replace(/[^a-zA-Z0-9-]/g, '').slice(0, 39))} placeholder="your-username" autoComplete="off" /></div><p className="field-hint"><BadgeCheck size={13} /> Public repositories only. We never run your code.</p></div>
        </div>}

        {step === 1 && <div className="wizard-fields"><fieldset><legend className="field-label">Target roles <span>CHOOSE ANY</span></legend><div className="choice-grid">{[...new Set([...roleOptions, ...roles])].map((role) => <button type="button" key={role} onClick={() => toggle(role, roles, setRoles)} aria-pressed={roles.includes(role)} className={`choice-chip ${roles.includes(role) ? 'choice-chip-active' : ''}`}>{roles.includes(role) && <Check size={13} />}{role}</button>)}</div>{customEntry('Add a custom target role', customRole, setCustomRole, roles, setRoles, 'Add a custom target role…')}</fieldset><fieldset><legend className="field-label">Primary languages, hardware & systems <span>CHOOSE ANY</span></legend><div className="choice-grid">{[...new Set([...techOptions, ...loves])].map((tech) => <button type="button" key={tech} onClick={() => toggle(tech, loves, setLoves)} aria-pressed={loves.includes(tech)} className={`choice-chip ${loves.includes(tech) ? 'choice-chip-active' : ''}`}>{loves.includes(tech) && <Check size={13} />}{tech}</button>)}</div>{customEntry('Add a custom technology', customSkill, setCustomSkill, loves, setLoves, 'Add technology (e.g., FPGA, Go)…')}</fieldset></div>}

        {step === 2 && <div className="wizard-fields"><fieldset><legend className="field-label">Hard exclusions <span>SELECT ALL THAT APPLY</span></legend><div className="choice-grid">{[...new Set([...dislikeOptions, ...dislikes])].map((item) => <button type="button" key={item} onClick={() => toggle(item, dislikes, setDislikes)} aria-pressed={dislikes.includes(item)} className={`choice-chip ${dislikes.includes(item) ? 'choice-chip-negative' : ''}`}>{dislikes.includes(item) && <Heart size={13} />}{item}</button>)}</div></fieldset>
          <fieldset className="salary-panel"><div className="salary-heading"><div><legend className="field-label">Minimum base compensation</legend><p>Roles below this annual floor are automatically excluded.</p></div><strong>${salaryFloor.toLocaleString('en-US')} / yr</strong></div><label className="salary-slider-label" htmlFor="salary-floor"><span>$70K</span><input id="salary-floor" type="range" min="70000" max="260000" step="5000" value={salaryFloor} onChange={(event) => setSalaryFloor(Number(event.target.value))} /><span>$260K+</span></label></fieldset>
        </div>}

        {step === 3 && <div className="wizard-fields"><fieldset><legend className="field-label">Employment type <span>CHOOSE ANY</span></legend><div className="selection-grid">{employmentTypeOptions.map((item) => <button key={item} type="button" onClick={() => toggle(item, employmentTypes, setEmploymentTypes)} aria-pressed={employmentTypes.includes(item)} className={`selection-card ${employmentTypes.includes(item) ? 'selection-card-active' : ''}`}><BriefcaseBusiness size={17} /><span>{item}</span>{employmentTypes.includes(item) && <Check size={15} className="ml-auto" />}</button>)}</div></fieldset><fieldset><legend className="field-label">Work arrangement</legend><div className="selection-grid">{workStyles.map((item) => toggleCard(item, workStyle, setWorkStyle, item === 'Remote' ? Laptop : item === 'Hybrid' ? MapPin : Target))}</div></fieldset><fieldset><legend className="field-label">Company size</legend><div className="selection-grid">{companySizes.map((item) => toggleCard(item, companySize, setCompanySize, Users))}</div></fieldset></div>}

        {error && <p role="alert" className="form-error">{error}</p>}
        <div className="wizard-footer"><button type="button" className="back-link" onClick={() => setStep((current) => Math.max(0, current - 1))} disabled={step === 0 || busy}>Back</button><div className="wizard-actions"><button type="button" className="skip-link" onClick={skip} disabled={busy}>Skip this step <span aria-hidden="true">→</span></button>{step < 3 ? <Button type="button" onClick={() => setStep((current) => Math.min(3, current + 1))} className="action-button">Continue <ArrowRight data-icon="inline-end" /></Button> : <Button type="button" onClick={() => void finish()} disabled={busy} className="action-button">{busy ? 'Saving…' : 'Find my job matches'} {!busy && <ArrowRight data-icon="inline-end" />}</Button>}</div></div>
        <p className="privacy-note"><BadgeCheck size={13} /> Your profile stays private and editable.</p>
      </section>
      <Link href="/jobs" className="calibration-footlink">Already calibrated? <span>Explore job matches <ArrowRight size={13} /></span></Link>
    </main>
  )
}
