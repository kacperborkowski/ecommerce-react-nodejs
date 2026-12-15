import { Navigate, NavLink, Outlet, useLocation } from 'react-router'
import { useCurrentUser, useLogout } from '@/modules/auth/auth'
import styles from './AdminLayout.module.css'

// Every page except /login. Lets only admins in. The backend checks the role
// on every request anyway (AdminGuard); this only decides what to show.
export function AdminLayout() {
  const location = useLocation()
  const { data: user, isPending, isError } = useCurrentUser()
  const logout = useLogout()

  if (isPending) {
    return <p className={styles.message}>Loading…</p>
  }

  if (isError) {
    return (
      <p className={styles.message} role="alert">
        Could not reach the server. Is the backend running?
      </p>
    )
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />
  }

  // Signed in (e.g. in the shop), but as a customer
  if (user.role !== 'admin') {
    return (
      <div className={styles.message}>
        <h1>Admins only</h1>
        <p>
          You're signed in as {user.email}, which is not an admin account. Ask an admin to run{' '}
          <code>npm run admin:grant -- {user.email}</code>, or sign in with another account.
        </p>
        <button className="button" type="button" onClick={() => logout.mutate()}>
          Log out
        </button>
      </div>
    )
  }

  return (
    <div className={styles.layout}>
      <header className={styles.sidebar}>
        <p className={styles.logo}>Shop Admin</p>
        <nav aria-label="Admin">
          <ul className={styles.nav}>
            <li>
              {/* NavLink marks the link of the current page with aria-current */}
              <NavLink to="/orders" className={styles.navLink}>
                Orders
              </NavLink>
            </li>
            <li>
              <NavLink to="/products" className={styles.navLink}>
                Products
              </NavLink>
            </li>
          </ul>
        </nav>
        <div className={styles.account}>
          <span className={styles.email} title={user.email}>
            {user.email}
          </span>
          <button
            className={styles.logout}
            type="button"
            onClick={() => logout.mutate()}
            disabled={logout.isPending}
          >
            Log out
          </button>
        </div>
      </header>
      <main className={styles.main}>
        <Outlet />
      </main>
    </div>
  )
}
