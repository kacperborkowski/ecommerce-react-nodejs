import { createBrowserRouter, Navigate } from 'react-router'
import { LoginPage } from '@/pages/LoginPage'
import { OrderPage } from '@/pages/OrderPage'
import { OrdersPage } from '@/pages/OrdersPage'
import { NewProductPage, ProductEditPage } from '@/pages/ProductEditPage'
import { ProductsPage } from '@/pages/ProductsPage'
import { AdminLayout } from './AdminLayout'

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    // Everything inside is for admins only (see AdminLayout)
    element: <AdminLayout />,
    children: [
      { path: '/', element: <Navigate to="/orders" replace /> },
      { path: '/orders', element: <OrdersPage /> },
      { path: '/orders/:id', element: <OrderPage /> },
      { path: '/products', element: <ProductsPage /> },
      { path: '/products/new', element: <NewProductPage /> },
      { path: '/products/:id', element: <ProductEditPage /> },
      { path: '*', element: <Navigate to="/orders" replace /> },
    ],
  },
])
