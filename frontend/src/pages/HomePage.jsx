import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

function HomePage({ user, profile, progress, onEmailAuth, onGoogleAuth, onDemoAuth, forceAuth = false }) {
  const navigate = useNavigate();
  const [authMode, setAuthMode] = useState('signup');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user && profile?.username) {
    return (
      <div className="surface-card onboarding-card">
        <p className="eyebrow">Operator ready</p>
        <h2 className="section-title">You are already signed in.</h2>
        <p className="section-copy">
          Jump back into the academy, resume your chats, or continue your live practice drills.
        </p>
        <div className="button-row">
          <Link to="/dashboard" className="action-button">
            Open command center
          </Link>
          <Link to="/chat" className="action-button secondary">
            Open chat
          </Link>
        </div>
        <div className="mini-metrics">
          <div>
            <strong>{progress.lessonsCompleted.length}</strong>
            <span>lessons complete</span>
          </div>
          <div>
            <strong>{progress.practiceSessions}</strong>
            <span>practice runs</span>
          </div>
          <div>
            <strong>{profile.achievements?.length || 0}</strong>
            <span>achievements</span>
          </div>
        </div>
      </div>
    );
  }

  if (user) {
    return (
      <div className="surface-card onboarding-card">
        <p className="eyebrow">Almost there</p>
        <h2 className="section-title">Finish your operator profile.</h2>
        <p className="section-copy">
          Choose a handle and public bio so the learning hub, games, and chat system can identify you correctly.
        </p>
        <Link to="/setup" className="action-button">
          Configure my profile
        </Link>
      </div>
    );
  }

  const handleEmailSubmit = async (event) => {
    event.preventDefault();
    setAuthError('');

    if (!emailInput.trim() || !passwordInput.trim()) {
      setAuthError('Enter both your email and password to continue.');
      return;
    }

    setBusy(true);

    try {
      const result = await onEmailAuth(authMode, emailInput.trim(), passwordInput);
      navigate(result.profile?.username ? '/dashboard' : '/setup');
    } catch (error) {
      setAuthError(error.message || 'Authentication failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSubmit = async () => {
    setAuthError('');
    setBusy(true);

    try {
      const result = await onGoogleAuth();
      navigate(result.profile?.username ? '/dashboard' : '/setup');
    } catch (error) {
      setAuthError(error.message || 'Google sign-in is unavailable right now.');
    } finally {
      setBusy(false);
    }
  };

  const handleDemoSubmit = async () => {
    setAuthError('');
    setBusy(true);

    try {
      await onDemoAuth();
      navigate('/setup');
    } catch (error) {
      setAuthError(error.message || 'Demo mode could not start.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`page-grid ${forceAuth ? 'auth-focus' : ''}`}>
      <section className="hero-panel surface-card">
        <div className="hero-badge">Rebuilt for training, chat, and live Morse drills</div>
        <h2 className="hero-title">Learn Morse, chat in real time, and practice under pressure.</h2>
        <p className="hero-copy">
          PulseMorse now combines account setup, direct chat, guided lessons, and arcade-style challenges in one place so the product can grow from prototype to a full learning platform.
        </p>

        <div className="hero-stats">
          <div className="hero-stat-card">
            <strong>3</strong>
            <span>game modes</span>
          </div>
          <div className="hero-stat-card">
            <strong>6</strong>
            <span>lesson tracks</span>
          </div>
          <div className="hero-stat-card">
            <strong>1</strong>
            <span>shared command center</span>
          </div>
        </div>

        <div className="feature-grid">
          <article className="feature-card">
            <p className="eyebrow">Chat system</p>
            <h3>English in, Morse out</h3>
            <p>
              Compose in plain English, preview the transmission, and send a clean Morse version directly to another operator.
            </p>
          </article>
          <article className="feature-card">
            <p className="eyebrow">Learning hub</p>
            <h3>Practice with feedback</h3>
            <p>
              Switch between encoding and decoding drills, replay tones, and build progress lesson by lesson.
            </p>
          </article>
          <article className="feature-card">
            <p className="eyebrow">Timed games</p>
            <h3>Train for speed</h3>
            <p>
              Guess the word, sprint through pattern matches, and build Morse strings before the timer expires.
            </p>
          </article>
        </div>
      </section>

      <section className="auth-card surface-card">
        <div className="tab-row">
          <button
            type="button"
            className={`tab-button ${authMode === 'signup' ? 'active' : ''}`}
            onClick={() => {
              setAuthMode('signup');
              setAuthError('');
            }}
          >
            Create account
          </button>
          <button
            type="button"
            className={`tab-button ${authMode === 'login' ? 'active' : ''}`}
            onClick={() => {
              setAuthMode('login');
              setAuthError('');
            }}
          >
            Log in
          </button>
        </div>

        <div>
          <p className="eyebrow">Authentication</p>
          <h3 className="section-title">Start your operator session</h3>
          <p className="section-copy">
            Use Firebase email login, Google sign-in, or a safe demo session for local testing.
          </p>
        </div>

        {authError && <div className="feedback-banner error">{authError}</div>}

        <form className="form-stack" onSubmit={handleEmailSubmit}>
          <label className="field-label" htmlFor="email-input">
            Email
          </label>
          <input
            id="email-input"
            className="text-input"
            type="email"
            value={emailInput}
            onChange={(event) => setEmailInput(event.target.value)}
            placeholder="operator@example.com"
            autoComplete="email"
          />

          <label className="field-label" htmlFor="password-input">
            Password
          </label>
          <input
            id="password-input"
            className="text-input"
            type="password"
            value={passwordInput}
            onChange={(event) => setPasswordInput(event.target.value)}
            placeholder="Enter a secure password"
            autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
          />

          <button type="submit" className="action-button" disabled={busy}>
            {busy ? 'Working...' : authMode === 'signup' ? 'Create operator account' : 'Log in'}
          </button>
        </form>

        <div className="divider-line">or continue another way</div>

        <div className="stack-actions">
          <button type="button" className="action-button secondary" onClick={handleGoogleSubmit} disabled={busy}>
            Continue with Google
          </button>
          <button type="button" className="action-button ghost" onClick={handleDemoSubmit} disabled={busy}>
            Launch local demo mode
          </button>
        </div>
      </section>
    </div>
  );
}

export default HomePage;
