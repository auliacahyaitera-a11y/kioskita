// Penilai kekuatan password — 4 syarat, sama seperti mockup v1.3.
// Dipakai halaman Reset Password dan modal reset di Panel Admin.

export interface PasswordRule {
  label: string
  ok: boolean
}

export function passwordRules(password: string): PasswordRule[] {
  return [
    { label: 'Minimal 8 karakter', ok: password.length >= 8 },
    { label: 'Huruf besar & huruf kecil', ok: /[a-z]/.test(password) && /[A-Z]/.test(password) },
    { label: 'Ada angka', ok: /[0-9]/.test(password) },
    { label: 'Ada simbol (!@#$% dan sejenisnya)', ok: /[^a-zA-Z0-9]/.test(password) },
  ]
}

export function passwordScore(password: string): number {
  return passwordRules(password).filter((r) => r.ok).length
}

export function passwordLabel(score: number): string {
  if (score <= 1) return 'Lemah'
  if (score === 2) return 'Cukup'
  if (score === 3) return 'Kuat'
  return 'Sangat kuat'
}

export function passwordBarColor(score: number): string {
  if (score <= 1) return '#d96a5f'
  if (score === 2) return '#e9b949'
  if (score === 3) return '#5da271'
  return '#166534'
}
