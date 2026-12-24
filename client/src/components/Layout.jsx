import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <>
      <header className="navbar">
        <div className="navbar-inner">
          <Link to="/" className="brand">
            <span className="brand-mark">AG</span>
            <span>APIGuard</span>
          </Link>

          {user && (
            <div className="nav-right">
              <span className="nav-user">{user.name}</span>
              <button type="button" className="btn btn-sm" onClick={handleLogout}>
                Log out
              </button>
            </div>
          )}
        </div>
      </header>
      <main className="container">{children}</main>
    </>
  );
}
