import React from 'react';
import { Link } from 'react-router-dom';
import { computeMasteryAverage } from '../lib/platform';

function Dashboard({ profile, progress }) {
  const masteryAverage = computeMasteryAverage(progress);
  const achievementsCount = profile.achievements?.length || 0;

  return (
    <div className="stack-layout dashboard-stack">
      <section className="surface-card dashboard-hero">
        <div className="dashboard-hero-copy">
          <p className="eyebrow">Command center</p>
          <h2 className="section-title">Welcome back, @{profile.username}</h2>
          <p className="section-copy">
            This new command center brings the whole product together: profile setup, Morse chat,
            guided study, and timed challenges now feel like one connected system.
          </p>

          <div className="hero-cta-panel button-row">
            <Link to="/learn" className="action-button">
              Resume learning
            </Link>
            <Link to="/chat" className="action-button secondary">
              Open messenger
            </Link>
          </div>
        </div>

        <div className="dashboard-visual" aria-hidden="true">
          <div className="radar-stage">
            <div className="radar-ring ring-one" />
            <div className="radar-ring ring-two" />
            <div className="radar-ring ring-three" />
            <div className="signal-sweep" />
            <span className="signal-node node-one" />
            <span className="signal-node node-two" />
            <span className="signal-node node-three" />
            <div className="pulse-core">.-</div>
          </div>

          <div className="morse-strip">
            <span>academy uplink</span>
            <strong>.--. ..- .-.. ... .</strong>
          </div>
        </div>
      </section>

      <section className="metric-grid metric-grid-wide">
        <article className="metric-card surface-card">
          <span className="metric-label">Lessons completed</span>
          <strong>{progress.lessonsCompleted.length}</strong>
          <span className="metric-footnote">of 6 academy modules</span>
        </article>
        <article className="metric-card surface-card">
          <span className="metric-label">Overall mastery</span>
          <strong>{masteryAverage}%</strong>
          <span className="metric-footnote">letters, numbers, and phrases</span>
        </article>
        <article className="metric-card surface-card">
          <span className="metric-label">Practice sessions</span>
          <strong>{progress.practiceSessions}</strong>
          <span className="metric-footnote">tracked across lessons and games</span>
        </article>
        <article className="metric-card surface-card">
          <span className="metric-label">Achievements</span>
          <strong>{achievementsCount}</strong>
          <span className="metric-footnote">earned so far</span>
        </article>
      </section>

      <section className="feature-grid dashboard-actions">
        <article className="feature-card surface-card dashboard-feature-card">
          <p className="eyebrow">Learn</p>
          <h3>Guided academy flow</h3>
          <p>
            Move through structured lessons, switch between encode and decode drills, and build
            mastery in measured steps.
          </p>
          <Link to="/learn" className="inline-link">
            Open lessons
          </Link>
        </article>
        <article className="feature-card surface-card dashboard-feature-card">
          <p className="eyebrow">Games</p>
          <h3>Practice under a timer</h3>
          <p>
            Use guess-the-word, rapid pattern selection, and build-the-signal challenges to make
            practice feel active.
          </p>
          <Link to="/games" className="inline-link">
            Enter the arena
          </Link>
        </article>
        <article className="feature-card surface-card dashboard-feature-card">
          <p className="eyebrow">Chat</p>
          <h3>Realtime operator messaging</h3>
          <p>
            Search operators, preview Morse before sending, and read each thread inside a cleaner
            messenger layout.
          </p>
          <Link to="/chat" className="inline-link">
            Open chat
          </Link>
        </article>
        <article className="feature-card surface-card dashboard-feature-card">
          <p className="eyebrow">Lab</p>
          <h3>Live tone console</h3>
          <p>
            Tap dots and dashes, broadcast text as signals, and watch the realtime practice stream
            update around you.
          </p>
          <Link to="/lab" className="inline-link">
            Launch live lab
          </Link>
        </article>
      </section>

      <section className="two-column-grid dashboard-bottom-grid">
        <article className="surface-card dashboard-bottom-card">
          <p className="eyebrow">Daily mission</p>
          <h3 className="section-title">Recommended next steps</h3>
          <ul className="mission-list">
            <li>Complete one lesson from the academy to keep your streak alive.</li>
            <li>Play a timed challenge and try to beat your best score.</li>
            <li>Send one Morse message to validate the redesigned chat flow.</li>
          </ul>
        </article>

        <article className="surface-card dashboard-bottom-card">
          <p className="eyebrow">Best scores</p>
          <h3 className="section-title">Current game records</h3>
          <div className="score-list scoreboard-list">
            <div>
              <strong>{progress.bestScores.guessWord}</strong>
              <span>Guess The Word</span>
            </div>
            <div>
              <strong>{progress.bestScores.signalSprint}</strong>
              <span>Signal Sprint</span>
            </div>
            <div>
              <strong>{progress.bestScores.buildSignal}</strong>
              <span>Build The Signal</span>
            </div>
          </div>
        </article>
      </section>
    </div>
  );
}

export default Dashboard;
