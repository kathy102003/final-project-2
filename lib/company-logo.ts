const JOB_BOARD_HOSTS = new Set([
  'linkedin.com',
  'indeed.com',
  'glassdoor.com',
  'ziprecruiter.com',
  'monster.com',
  'dice.com',
  'simplyhired.com',
  'clearancejobs.com',
  'builtin.com',
  'wellfound.com',
  'angel.co',
  'greenhouse.io',
  'lever.co',
  'ashbyhq.com',
  'myworkdayjobs.com',
  'workday.com',
  'icims.com',
  'smartrecruiters.com',
  'jobvite.com',
  'breezy.hr',
  'bamboohr.com',
  'taleo.net',
  'ultipro.com',
  'adp.com',
  'workable.com',
  'recruitee.com',
  'google.com',
  'serpapi.com',
  'snagajob.com',
  'talent.com',
  'jooble.org',
  'lensa.com',
  'jobgether.com',
  'remotive.com',
  'weworkremotely.com',
  'ycombinator.com',
  'workatastartup.com',
  'otta.com',
  'hired.com',
  'careerbuilder.com',
  'adzuna.com',
  'flexjobs.com',
  'appcast.io',
  'paylocity.com',
  'paycomonline.net',
  'dayforcehcm.com',
  'successfactors.com',
  'brassring.com',
  'oraclecloud.com',
  'avature.net',
  'eightfold.ai',
  'phenompeople.com',
  'gem.com',
])

const KNOWN_COMPANY_DOMAINS: Record<string, string> = {
  oracle: 'oracle.com',
  google: 'google.com',
  meta: 'meta.com',
  amazon: 'amazon.com',
  'amazon web services': 'aws.amazon.com',
  aws: 'aws.amazon.com',
  microsoft: 'microsoft.com',
  apple: 'apple.com',
  netflix: 'netflix.com',
  stripe: 'stripe.com',
  datadog: 'datadoghq.com',
  snowflake: 'snowflake.com',
  cloudflare: 'cloudflare.com',
  openai: 'openai.com',
  anthropic: 'anthropic.com',
  nvidia: 'nvidia.com',
  saic: 'saic.com',
  'innova solutions': 'innovasolutions.com',
  xanterra: 'xanterra.com',
  'capital one': 'capitalone.com',
  jpmorgan: 'jpmorganchase.com',
  'jp morgan': 'jpmorganchase.com',
  'goldman sachs': 'goldmansachs.com',
  salesforce: 'salesforce.com',
  adobe: 'adobe.com',
  atlassian: 'atlassian.com',
  shopify: 'shopify.com',
  uber: 'uber.com',
  airbnb: 'airbnb.com',
  doordash: 'doordash.com',
  coinbase: 'coinbase.com',
  robinhood: 'robinhood.com',
  figma: 'figma.com',
  notion: 'notion.so',
  linear: 'linear.app',
  vercel: 'vercel.com',
  supabase: 'supabase.com',
  palantir: 'palantir.com',
  databricks: 'databricks.com',
  confluent: 'confluent.io',
  mongodb: 'mongodb.com',
  elastic: 'elastic.co',
  hashicorp: 'hashicorp.com',
  cisco: 'cisco.com',
  ibm: 'ibm.com',
  intel: 'intel.com',
  amd: 'amd.com',
  qualcomm: 'qualcomm.com',
  broadcom: 'broadcom.com',
  servicenow: 'servicenow.com',
  workday: 'workday.com',
  intuit: 'intuit.com',
  paypal: 'paypal.com',
  block: 'block.xyz',
  square: 'squareup.com',
  twilio: 'twilio.com',
  okta: 'okta.com',
  crowdstrike: 'crowdstrike.com',
  'palo alto networks': 'paloaltonetworks.com',
  'lockheed martin': 'lockheedmartin.com',
  'northrop grumman': 'northropgrumman.com',
  raytheon: 'rtx.com',
  rtx: 'rtx.com',
  boeing: 'boeing.com',
  deloitte: 'deloitte.com',
  accenture: 'accenture.com',
  walmart: 'walmart.com',
  target: 'target.com',
  spotify: 'spotify.com',
  discord: 'discord.com',
  slack: 'slack.com',
  dropbox: 'dropbox.com',
  pinterest: 'pinterest.com',
  snap: 'snap.com',
  reddit: 'reddit.com',
  lyft: 'lyft.com',
  instacart: 'instacart.com',
  ramp: 'ramp.com',
  brex: 'brex.com',
  plaid: 'plaid.com',
  rippling: 'rippling.com',
  gusto: 'gusto.com',
  'scale ai': 'scale.com',
  cursor: 'cursor.com',
  perplexity: 'perplexity.ai',
}

const MULTI_PART_TLDS = new Set(['co.uk', 'com.au', 'co.jp', 'com.br'])

const LEGAL_SUFFIXES = new Set([
  'inc',
  'llc',
  'ltd',
  'corp',
  'corporation',
  'co',
  'company',
  'plc',
  'gmbh',
  'lp',
  'llp',
  'group',
  'holdings',
  'international',
  'global',
  'usa',
  'us',
])

const GENERIC_FIRST_WORDS = new Set([
  'the',
  'new',
  'american',
  'national',
  'united',
  'first',
  'global',
  'digital',
  'tech',
  'data',
  'cloud',
  'smart',
  'next',
  'open',
  'blue',
  'red',
  'north',
  'south',
  'east',
  'west',
])

function toFaviconUrl(domain: string) {
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`
}

export function extractCompanyDomainFromUrl(rawUrl?: string | null): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null
  const trimmed = rawUrl.trim()
  if (!trimmed) return null

  let hostname: string
  try {
    hostname = new URL(trimmed).hostname.toLowerCase()
  } catch {
    return null
  }
  if (!hostname || !hostname.includes('.')) return null

  const strippedHost = hostname.replace(
    /^(www|careers|jobs|apply|boards|work|recruiting|talent|hire)\./i,
    '',
  )

  if (strippedHost.endsWith('.myworkdayjobs.com') || strippedHost === 'myworkdayjobs.com') {
    const firstLabel = strippedHost.split('.')[0]
    if (
      firstLabel &&
      firstLabel !== 'myworkdayjobs' &&
      !/^wd\d+$/i.test(firstLabel) &&
      firstLabel.length >= 2
    ) {
      return `${firstLabel}.com`
    }
    return null
  }

  const parts = strippedHost.split('.').filter(Boolean)
  if (parts.length < 2) return null

  const lastTwo = parts.slice(-2).join('.')
  const rootDomain =
    parts.length >= 3 && MULTI_PART_TLDS.has(lastTwo)
      ? parts.slice(-3).join('.')
      : lastTwo

  if (JOB_BOARD_HOSTS.has(rootDomain) || JOB_BOARD_HOSTS.has(strippedHost)) {
    return null
  }

  return rootDomain
}

function cleanCompanyTokens(company: string): string[] {
  const normalized = company
    .toLowerCase()
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .trim()
  if (!normalized) return []

  const words = normalized.split(/\s+/).filter(Boolean)
  const stripped = [...words]
  while (stripped.length > 1 && LEGAL_SUFFIXES.has(stripped[stripped.length - 1])) {
    stripped.pop()
  }
  return stripped
}

function findKnownCompanyDomain(company: string): string | null {
  const cleaned = company
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!cleaned) return null

  if (KNOWN_COMPANY_DOMAINS[cleaned]) {
    return KNOWN_COMPANY_DOMAINS[cleaned]
  }

  const strippedWords = cleanCompanyTokens(company)
  const strippedPhrase = strippedWords.join(' ')
  if (strippedPhrase && KNOWN_COMPANY_DOMAINS[strippedPhrase]) {
    return KNOWN_COMPANY_DOMAINS[strippedPhrase]
  }

  const matches = Object.keys(KNOWN_COMPANY_DOMAINS)
    .filter((key) => {
      if (strippedPhrase === key || cleaned === key) return true
      if (strippedPhrase.startsWith(`${key} `) || cleaned.startsWith(`${key} `)) return true
      const wordBoundary = new RegExp(`\\b${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`)
      return wordBoundary.test(strippedPhrase) || wordBoundary.test(cleaned)
    })
    .sort((a, b) => b.length - a.length)

  return matches.length > 0 ? KNOWN_COMPANY_DOMAINS[matches[0]] : null
}

export function buildCompanyLogoCandidates({
  company,
  primaryLogo,
  applyUrls = [],
}: {
  company: string
  primaryLogo?: string | null
  applyUrls?: Array<string | null | undefined>
}): string[] {
  const seen = new Set<string>()
  const candidates: string[] = []

  const add = (url: string | null | undefined) => {
    if (!url || seen.has(url)) return
    seen.add(url)
    candidates.push(url)
  }

  if (typeof primaryLogo === 'string') {
    const trimmed = primaryLogo.trim()
    if (/^https?:\/\//i.test(trimmed)) {
      add(trimmed.replace(/^http:\/\//i, 'https://'))
    }
  }

  for (const url of applyUrls) {
    const domain = extractCompanyDomainFromUrl(url)
    if (domain) {
      add(toFaviconUrl(domain))
    }
  }

  const knownDomain = findKnownCompanyDomain(company || '')
  if (knownDomain) {
    add(toFaviconUrl(knownDomain))
  }

  const tokens = cleanCompanyTokens(company || '')
  if (tokens.length > 0) {
    const fullSlug = tokens.join('').replace(/[^a-z0-9]/g, '')
    if (fullSlug.length >= 2) {
      add(toFaviconUrl(`${fullSlug}.com`))
    }
    if (tokens.length > 1) {
      const firstWord = tokens[0].replace(/[^a-z0-9]/g, '')
      if (firstWord.length >= 3 && !GENERIC_FIRST_WORDS.has(firstWord)) {
        add(toFaviconUrl(`${firstWord}.com`))
      }
    }
  }

  return candidates.slice(0, 5)
}
