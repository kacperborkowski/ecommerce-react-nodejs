export type User = {
  id: number
  email: string
  firstName: string
  lastName: string
  // admin: may also use the admin panel
  role: 'customer' | 'admin'
}

export type LoginRequest = {
  email: string
  password: string
}

export type RegisterRequest = LoginRequest & {
  firstName: string
  lastName: string
}
