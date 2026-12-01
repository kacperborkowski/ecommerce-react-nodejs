import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError } from '@/shared/api/client'
import { getCheckoutOptions, getMyOrders, getOrder, placeOrder } from '../api/checkoutApi'

const MY_ORDERS_KEY = 'myOrders'

export function useCheckoutOptions() {
  return useQuery({
    queryKey: ['checkoutOptions'],
    queryFn: getCheckoutOptions,
    // Delivery prices rarely change, no need to refetch them during a visit
    staleTime: Infinity,
  })
}

export function usePlaceOrder() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: placeOrder,
    onSuccess: (order) => {
      // The confirmation page can show the order without loading it again
      queryClient.setQueryData(['order', order.id], order)
      // The server deleted the cart, so the header badge must reload it
      void queryClient.invalidateQueries({ queryKey: ['cart'] })
      // Stock changed, so cached product pages and lists are out of date
      void queryClient.invalidateQueries({ queryKey: ['product'] })
      void queryClient.invalidateQueries({ queryKey: ['products'] })
      // A signed-in user's history gets a new order
      void queryClient.invalidateQueries({ queryKey: [MY_ORDERS_KEY] })
    },
  })
}

export function useOrder(id: string) {
  return useQuery({
    queryKey: ['order', id],
    queryFn: () => getOrder(id),
    retry: (failureCount, error) =>
      !(error instanceof ApiError && [400, 404].includes(error.status)) && failureCount < 1,
  })
}

// The signed-in user's order history. The user id is part of the key, so after
// signing out and in as someone else, the previous person's orders are never
// shown from the cache. Pass null for a guest: nothing is loaded then.
export function useMyOrders(userId: number | null) {
  return useQuery({
    queryKey: [MY_ORDERS_KEY, userId],
    queryFn: getMyOrders,
    enabled: userId !== null,
  })
}
