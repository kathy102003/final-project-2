export type OnboardingAnswers = {
  resumeFilename: string
  githubUsername: string
  roles: string[]
  loves: string[]
  dislikes: string[]
  workStyle?: string
  companySize?: string
  profileMode?: 'manual' | 'resume'
  fullName?: string
  email?: string
  phone?: string
  location?: string
  education?: string
  employmentTypes?: string[]
  salaryFloor?: number
  resumeText?: string
  experienceSummary?: string
  projects?: string[]
}
