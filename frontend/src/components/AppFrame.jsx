import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { DEFAULT_AVATAR } from '../lib/platform';

const isRouteActive = (pathname, target) =>
  pathname === target || (target !== '/' && pathname.startsWith(`${target}/`));

function AppFrame({ user, profile, onSignOut, children }) {
  const location = useLocation();
  const primaryNav = profile?.username
    ? [
        { to: '/dashboard', label: 'Command' },
        { to: '/learn', label: 'Learn' },
        { to: '/games', label: 'Games' },
        { to: '/chat', label: 'Chat' },
        { to: '/lab', label: 'Live Lab' },
      ]
    : user
      ? [{ to: '/setup', label: 'Finish Setup' }]
      : [];

  return (
    <div className="app-shell">
      <div className="app-atmosphere" aria-hidden="true">
        <span className="atmosphere-orb orb-left" />
        <span className="atmosphere-orb orb-right" />
        <span className="atmosphere-orb orb-bottom" />
        <span className="atmosphere-grid" />
        <span className="atmosphere-signal signal-a" />
        <span className="atmosphere-signal signal-b" />
      </div>

      <header className="topbar surface-card">
        <Link to="/" className="brand-lockup">
          <div className="brand-mark">.-</div>
          <div>
            <p className="eyebrow">Morse Academy</p>
            <h1 className="brand-title">PulseMorse</h1>
          </div>
        </Link>

        <div className="topbar-actions">
          {primaryNav.length > 0 && (
            <nav className="nav-cluster">
              {primaryNav.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`nav-link ${isRouteActive(location.pathname, item.to) ? 'active' : ''}`}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          )}

          {user ? (
            <div className="session-cluster">
              <div className="status-pill">
                <span className="status-dot" />
                {user.isDemo ? 'Demo session' : 'Live session'}
              </div>

              {profile?.username ? (
                <Link to={`/profile/${profile.username}`} className="profile-pill">
                  <img
                    src={profile.profilePic || DEFAULT_AVATAR}
                    alt={profile.username}
                    className="profile-pill-avatar"
                  />
                  <span>@{profile.username}</span>
                </Link>
              ) : (
                <Link to="/setup" className="action-button secondary compact">
                  Setup profile
                </Link>
              )}

              <button type="button" className="action-button ghost compact" onClick={onSignOut}>
                Sign out
              </button>
            </div>
          ) : (
            <Link to="/auth" className="action-button compact">
              Sign in
            </Link>
          )}
        </div>
      </header>

      <main className="app-main">{children}</main>
    </div>
  );
}

export default AppFrame;
