import type { Schemas } from '@/shared/api/types'

// Types from the API (backend/openapi.json)
export type User = Schemas['User']
export type LoginRequest = Schemas['LoginDto']
export type RegisterRequest = Schemas['RegisterDto']
