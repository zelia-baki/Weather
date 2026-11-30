import '@testing-library/jest-dom/vitest'
import { afterEach, vi } from 'vitest'
import { cleanup } from '@testing-library/react'

afterEach(() => { cleanup(); vi.clearAllMocks(); localStorage.clear() })

// Jeton factice (non signé) : jwtDecode ne fait que lire la charge utile
export const fakeToken = (sub) => {
  const b64 = (o) => btoa(JSON.stringify(o)).replace(/=+$/, '')
  return `${b64({ alg: 'none' })}.${b64({ sub })}.x`
}

// window.scrollTo n'existe pas dans jsdom
window.scrollTo = () => {}
