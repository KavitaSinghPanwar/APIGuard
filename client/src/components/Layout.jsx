import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function getInitials(name = '') {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0] || '')
      .join('')
      .toUpperCase() || 'U'
  );
}

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isAuthPage = location.pathname === '/login' || location.pathname === '/register';

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <>
      <header className="navbar">
        <div className="navbar-inner">
          <div className="navbar-left">
            <Link to="/" className="brand">
              <span className="brand-mark" aria-hidden="true">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  <path d="m9 12 2 2 4-4" />
                </svg>
              </span>
              <span>APIGuard</span>
            </Link>

            {user && (
              <nav className="nav-links" aria-label="Main navigation">
                <Link
                  to="/"
                  className={`nav-link ${location.pathname === '/' || location.pathname.startsWith('/projects') ? 'is-active' : ''}`}
                >
                  Projects
                </Link>
              </nav>
            )}
          </div>

          {user && (
            <div className="nav-right">
              <span className="user-pill">
                <span className="user-avatar" aria-hidden="true">
                  {getInitials(user.name)}
                </span>
                <span className="user-name">{user.name}</span>
              </span>
              <button type="button" className="btn btn-sm" onClick={handleLogout}>
                Log out
              </button>
            </div>
          )}
        </div>
      </header>
      <main className={isAuthPage ? 'container-auth' : 'container'}>{children}</main>
    </>
  );
}
