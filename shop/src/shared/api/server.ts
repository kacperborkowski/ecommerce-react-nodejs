import { ApiError, type QueryParams } from './client'

// For Server Components: they run on the server, so they call the NestJS
// backend directly instead of going through /api on this site.
//
// No cookies are sent: this is only for public data (products), which is the
// same for everyone. Data of the signed-in user (cart, orders) is loaded in
// the browser with client.ts, where the cookies are.
const API_URL = `${process.env.BACKEND_URL ?? 'http://localhost:3000'}/api`

export async function serverGet<T>(path: string, params: QueryParams = {}): Promise<T> {
  const searchParams = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    for (const item of Array.isArray(value) ? value : [value]) {
      if (item !== undefined && item !== '') searchParams.append(key, String(item))
    }
  }
  const query = searchParams.toString()

  const response = await fetch(`${API_URL}${path}${query ? `?${query}` : ''}`, {
    headers: { Accept: 'application/json' },
  })

  if (!response.ok) {
    throw new ApiError(response.status, `GET ${path} failed with status ${response.status}`)
  }
  return response.json() as Promise<T>
}
