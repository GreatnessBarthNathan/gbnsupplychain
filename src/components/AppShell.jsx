import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const navItems = [
  { to: '/', label: 'Overview', icon: '◫', end: true },
  { to: '/funnels', label: 'Sales funnels', icon: '⌁' },
  { to: '/analytics', label: 'Funnel visits', icon: '▥' },
  { to: '/orders', label: 'Orders', icon: '▤' },
  { to: '/completed-orders', label: 'Completed orders', icon: '✓' },
  { to: '/riders', label: 'Dispatch riders', icon: '⌖' },
  { to: '/expenses', label: 'Expenses & profit', icon: '₦', adminOnly: true },
  { to: '/settings', label: 'Settings', icon: '⚙' }
];

const titles = {
  '/': ['Good business starts here', 'Your business at a glance'],
  '/funnels': ['Sales funnels', 'Turn your ads into paid deliveries'],
  '/analytics': ['Funnel visits', 'See how often each product page is visited'],
  '/orders': ['Orders', 'Every order, moving forward'],
  '/completed-orders': ['Completed orders', 'Transferred and failed orders'],
  '/riders': ['Dispatch riders', 'Keep your last-mile team in sync'],
  '/expenses': ['Expenses & profit', 'Track costs and see profit by period'],
  '/settings': ['Settings', 'Manage invites and notifications']
};

export default function AppShell() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    setMobileNavOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileNavOpen) return undefined;
    function closeOnEscape(event) {
      if (event.key === 'Escape') setMobileNavOpen(false);
    }
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [mobileNavOpen]);

  const [eyebrow, title] = titles[location.pathname] || titles['/'];

  return (
    <div className="app-frame">
      {mobileNavOpen && (
        <button
          className="mobile-nav-backdrop"
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setMobileNavOpen(false)}
        />
      )}
      <aside className={`sidebar ${mobileNavOpen ? 'mobile-nav-open' : ''}`} id="mobile-navigation">
        <a className="brand" href="/">
          <span className="brand-mark">G</span>
          <span>GBN <b>Supply Chain</b></span>
        </a>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="main-nav">
          {navItems.filter((item) => !item.adminOnly || isAdmin).map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} onClick={() => setMobileNavOpen(false)} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              <span className="nav-icon">{item.icon}</span><span>{item.label}</span>
              {item.to === '/orders' && <span className="nav-dot" />}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card">
            <span className="help-spark">✳</span>
            <strong>Built for the long run.</strong>
            <p>From first click to doorstep, keep every detail in view.</p>
          </div>
          <button className="profile-button" onClick={logout}>
            <span className="avatar">{user?.name?.slice(0, 1).toUpperCase()}</span>
            <span className="profile-copy"><strong>{user?.name}</strong><small>{user?.email}</small></span>
            <span className="profile-menu">↗</span>
          </button>
        </div>
      </aside>
      <main className="main-area">
        <header className="topbar">
          <div className="mobile-header-brand">
            <button
              className="mobile-nav-toggle"
              type="button"
              aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-controls="mobile-navigation"
              aria-expanded={mobileNavOpen}
              onClick={() => setMobileNavOpen(!mobileNavOpen)}
            >
              <span />
              <span />
              <span />
            </button>
            <div className="mobile-brand"><span className="brand-mark">G</span> GBN Supply Chain</div>
          </div>
          <div className="breadcrumbs"><span>Workspace</span><b>/</b><strong>{title}</strong></div>
          <div className="topbar-actions">
            <button className="button secondary mobile-logout" onClick={logout}>Log out</button>
            <div className="user-short"><span className="avatar small">{user?.name?.slice(0, 1).toUpperCase()}</span><span>{user?.name?.split(' ')[0]}</span></div>
          </div>
        </header>
        <section className="page-heading">
          <div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1></div>
          <div className="heading-date">{new Intl.DateTimeFormat('en-NG', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date())}</div>
        </section>
        <Outlet />
      </main>
    </div>
  );
}
