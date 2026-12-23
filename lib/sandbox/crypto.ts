export type EncodeResult = { ok: true; value: string } | { ok: false; error: string }

const textEncoder = new TextEncoder()

function bytesToBinaryString(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return binary
}

export function utf8ToBase64(input: string): EncodeResult {
  try {
    return { ok: true, value: btoa(bytesToBinaryString(textEncoder.encode(input))) }
  } catch {
    return { ok: false, error: 'Unable to encode this text in the browser.' }
  }
}

export function base64ToUtf8(input: string): EncodeResult {
  try {
    const normalized = input.replace(/\s+/g, '')
    if (!normalized) return { ok: true, value: '' }
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(normalized) || normalized.length % 4 !== 0) {
      return { ok: false, error: 'Not valid Base64. Check padding and allowed characters.' }
    }
    const binary = atob(normalized)
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
    return { ok: true, value: new TextDecoder('utf-8', { fatal: false }).decode(bytes) }
  } catch {
    return { ok: false, error: 'Base64 decoding failed. Check the input.' }
  }
}

export function utf8ToHex(input: string): EncodeResult {
  try {
    const bytes = textEncoder.encode(input)
    return {
      ok: true,
      value: Array.from(bytes)
        .map((byte) => byte.toString(16).padStart(2, '0'))
        .join(' '),
    }
  } catch {
    return { ok: false, error: 'Unable to encode this text as hex.' }
  }
}

export function hexToUtf8(input: string): EncodeResult {
  try {
    const cleaned = input.replace(/0x/gi, '').replace(/[\s,]+/g, '')
    if (!cleaned) return { ok: true, value: '' }
    if (!/^[0-9a-fA-F]+$/.test(cleaned)) {
      return { ok: false, error: 'Hex input may only contain 0-9 and a-f.' }
    }
    if (cleaned.length % 2 !== 0) {
      return { ok: false, error: 'Hex input needs an even number of digits.' }
    }
    const bytes = new Uint8Array(cleaned.length / 2)
    for (let index = 0; index < bytes.length; index++) {
      bytes[index] = parseInt(cleaned.slice(index * 2, index * 2 + 2), 16)
    }
    return { ok: true, value: new TextDecoder('utf-8', { fatal: false }).decode(bytes) }
  } catch {
    return { ok: false, error: 'Hex decoding failed. Check the input.' }
  }
}

export function utf8ToBinary(input: string): EncodeResult {
  try {
    const bytes = textEncoder.encode(input)
    return {
      ok: true,
      value: Array.from(bytes)
        .map((byte) => byte.toString(2).padStart(8, '0'))
        .join(' '),
    }
  } catch {
    return { ok: false, error: 'Unable to encode this text as binary.' }
  }
}

export function binaryToUtf8(input: string): EncodeResult {
  try {
    const cleaned = input.replace(/\s+/g, '')
    if (!cleaned) return { ok: true, value: '' }
    if (!/^[01]+$/.test(cleaned)) {
      return { ok: false, error: 'Binary input may only contain 0 and 1.' }
    }
    if (cleaned.length % 8 !== 0) {
      return { ok: false, error: 'Binary input must be a multiple of 8 bits.' }
    }
    const bytes = new Uint8Array(cleaned.length / 8)
    for (let index = 0; index < bytes.length; index++) {
      bytes[index] = parseInt(cleaned.slice(index * 8, index * 8 + 8), 2)
    }
    return { ok: true, value: new TextDecoder('utf-8', { fatal: false }).decode(bytes) }
  } catch {
    return { ok: false, error: 'Binary decoding failed. Check the input.' }
  }
}

export function caesarShift(input: string, shift: number): string {
  const normalized = ((shift % 26) + 26) % 26
  return input.replace(/[a-zA-Z]/g, (char) => {
    const base = char <= 'Z' ? 65 : 97
    return String.fromCharCode(((char.charCodeAt(0) - base + normalized) % 26) + base)
  })
}

export function caesarTransform(input: string, shift: number, direction: 'encrypt' | 'decrypt'): string {
  return caesarShift(input, direction === 'encrypt' ? shift : -shift)
}

export function vigenereTransform(
  input: string,
  keyword: string,
  direction: 'encrypt' | 'decrypt',
): EncodeResult {
  const key = keyword.replace(/[^a-zA-Z]/g, '').toUpperCase()
  if (!key) return { ok: false, error: 'Enter a keyword containing A–Z letters.' }
  let keyIndex = 0
  const output = input.replace(/[a-zA-Z]/g, (char) => {
    const base = char <= 'Z' ? 65 : 97
    const keyShift = key.charCodeAt(keyIndex % key.length) - 65
    keyIndex += 1
    const delta = direction === 'encrypt' ? keyShift : -keyShift
    return String.fromCharCode((((char.charCodeAt(0) - base + delta) % 26) + 26) % 26 + base)
  })
  return { ok: true, value: output }
}

export function letterFrequency(input: string): { letter: string; count: number }[] {
  const counts = new Array<number>(26).fill(0)
  for (const char of input.toUpperCase()) {
    const code = char.charCodeAt(0)
    if (code >= 65 && code <= 90) counts[code - 65] += 1
  }
  return counts.map((count, index) => ({ letter: String.fromCharCode(65 + index), count }))
}

const COMMON_PATTERNS = [
  'password',
  '123456',
  'qwerty',
  'admin',
  'welcome',
  'letmein',
  'nexus',
  'novus',
  'iloveyou',
  'dragon',
  'monkey',
  'football',
  'secret',
  'login',
  '111111',
  'abc123',
]

export type PasswordAnalysis = {
  entropy: number
  rawEntropy: number
  poolSize: number
  label: string
  tone: 'crit' | 'warn' | 'accent' | 'ok'
  checks: { label: string; pass: boolean }[]
  warnings: string[]
  length: number
}

export function analyzePassword(password: string): PasswordAnalysis {
  const length = password.length
  const hasLower = /[a-z]/.test(password)
  const hasUpper = /[A-Z]/.test(password)
  const hasDigit = /[0-9]/.test(password)
  const hasSymbol = /[^a-zA-Z0-9]/.test(password)

  let poolSize = 0
  if (hasLower) poolSize += 26
  if (hasUpper) poolSize += 26
  if (hasDigit) poolSize += 10
  if (hasSymbol) poolSize += 33

  const rawEntropy = length > 0 && poolSize > 0 ? length * Math.log2(poolSize) : 0
  const lower = password.toLowerCase()
  const warnings: string[] = []
  let penalty = 0

  if (COMMON_PATTERNS.some((pattern) => lower.includes(pattern))) {
    warnings.push('Contains a common word or sequence that attackers try first.')
    penalty += 32
  }
  if (/(.)\1{2,}/.test(password)) {
    warnings.push('Contains three or more repeated characters in a row.')
    penalty += 14
  }
  if (/(?:abc|bcd|cde|def|123|234|345|456|567|678|789|qwe|wer|ert|asd|sdf)/i.test(password)) {
    warnings.push('Contains an alphabet, number, or keyboard sequence.')
    penalty += 14
  }
  if (length > 0 && length < 8) {
    warnings.push('Shorter than 8 characters.')
  }

  const entropy = Math.max(0, Math.round(rawEntropy - penalty))

  let label = 'Very weak'
  let tone: PasswordAnalysis['tone'] = 'crit'
  if (entropy >= 80) {
    label = 'Excellent'
    tone = 'ok'
  } else if (entropy >= 60) {
    label = 'Strong'
    tone = 'ok'
  } else if (entropy >= 36) {
    label = 'Fair'
    tone = 'accent'
  } else if (entropy >= 28) {
    label = 'Weak'
    tone = 'warn'
  }

  return {
    entropy,
    rawEntropy: Math.round(rawEntropy),
    poolSize,
    label,
    tone,
    length,
    warnings,
    checks: [
      { label: 'At least 8 characters', pass: length >= 8 },
      { label: 'At least 12 characters', pass: length >= 12 },
      { label: 'Mix of upper and lower case', pass: hasUpper && hasLower },
      { label: 'Contains a number', pass: hasDigit },
      { label: 'Contains a symbol', pass: hasSymbol },
    ],
  }
}

export async function hashText(
  algorithm: 'SHA-256' | 'SHA-512',
  text: string,
): Promise<string> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('Web Crypto API is unavailable in this browser context.')
  }
  const data = new TextEncoder().encode(text)
  const digest = await crypto.subtle.digest(algorithm, data)
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}

function popcount(value: number): number {
  let count = 0
  let current = value
  while (current > 0) {
    count += current & 1
    current >>>= 1
  }
  return count
}

export type HashDiff = {
  differingChars: number
  totalChars: number
  bitPercent: number
  same: boolean
}

export function diffHashes(a: string, b: string): HashDiff {
  const length = Math.max(a.length, b.length)
  let differingChars = 0
  let differingBits = 0
  for (let index = 0; index < length; index++) {
    const charA = a[index] ?? ''
    const charB = b[index] ?? ''
    if (charA !== charB) differingChars += 1
    const nibbleA = parseInt(charA || '0', 16) || 0
    const nibbleB = parseInt(charB || '0', 16) || 0
    differingBits += popcount(nibbleA ^ nibbleB) || (charA !== charB ? 4 : 0)
  }
  const same = a === b && a.length > 0
  const bitPercent = length > 0 ? Math.round((differingBits / (length * 4)) * 100) : 0
  return { differingChars, totalChars: length, bitPercent, same }
}
