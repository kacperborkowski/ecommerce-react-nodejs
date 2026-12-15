import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiGet, apiPost } from '@/shared/api/client'

// The same accounts and sessions as the shop (/api/auth). The session cookie
// belongs to localhost, not to a port, so signing in to the shop also signs
// you in here, and the other way round.

export type User = {
  id: number
  email: string
  firstName: string
  lastName: string
  role: 'customer' | 'admin'
}

const CURRENT_USER_KEY = ['currentUser']

export function useCurrentUser() {
  return useQuery({
    queryKey: CURRENT_USER_KEY,
    queryFn: async () => (await apiGet<{ user: User | null }>('/auth/me')).user,
  })
}

export function useLogin() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: { email: string; password: string }) =>
      apiPost<User>('/auth/login', body),
    onSuccess: (user) => queryClient.setQueryData(CURRENT_USER_KEY, user),
  })
}

export function useLogout() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => apiPost<void>('/auth/logout'),
    // Forget everything loaded as this admin, not just the user
    onSuccess: () => {
      queryClient.clear()
      queryClient.setQueryData(CURRENT_USER_KEY, null)
    },
  })
}
