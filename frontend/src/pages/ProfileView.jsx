import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  DEFAULT_AVATAR,
  DEFAULT_PROGRESS,
  fetchPublicProfile,
  mergeProgress,
} from '../lib/platform';

function ProfileView() {
  const navigate = useNavigate();
  const { username } = useParams();
  const [viewProfile, setViewProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const data = await fetchPublicProfile(username);
        setViewProfile(data);
      } catch (err) {
        console.error('Unable to load profile:', err);
        setError('Unable to load this profile right now.');
      } finally {
        setLoading(false);
      }
    };
    loadProfile();
  }, [username]);

  if (loading) {
    return <div className="surface-card helper-text">Loading operator profile...</div>;
  }

  if (error) {
    return <div className="surface-card feedback-banner error">{error}</div>;
  }

  if (!viewProfile) {
    return <div className="surface-card feedback-banner error">Operator profile not found.</div>;
  }

  const academyProgress = mergeProgress(DEFAULT_PROGRESS, viewProfile.academyProgress);

  return (
    <div className="profile-view surface-card">
      <button type="button" className="action-button ghost compact" onClick={() => navigate(-1)}>
        Back
      </button>

      <div className="profile-header">
        <img
          src={viewProfile.profilePic || DEFAULT_AVATAR}
          alt={viewProfile.username}
          className="profile-page-avatar"
          onError={(event) => {
            event.currentTarget.src = DEFAULT_AVATAR;
          }}
        />
        <div>
          <p className="eyebrow">Public profile</p>
          <h2 className="section-title">@{viewProfile.username}</h2>
          <p className="section-copy">{viewProfile.bio || 'No bio has been added yet.'}</p>
        </div>
      </div>

      <div className="metric-grid">
        <article className="metric-card surface-card nested-card">
          <span className="metric-label">Lessons</span>
          <strong>{academyProgress.lessonsCompleted.length}</strong>
          <span className="metric-footnote">modules completed</span>
        </article>
        <article className="metric-card surface-card nested-card">
          <span className="metric-label">Practice sessions</span>
          <strong>{academyProgress.practiceSessions}</strong>
          <span className="metric-footnote">tracked runs</span>
        </article>
        <article className="metric-card surface-card nested-card">
          <span className="metric-label">Best guess score</span>
          <strong>{academyProgress.bestScores.guessWord}</strong>
          <span className="metric-footnote">Guess The Word</span>
        </article>
      </div>

      <div className="callout-card subtle">
        <strong>Achievements</strong>
        <p>
          {viewProfile.achievements?.length
            ? viewProfile.achievements.join(' • ')
            : 'No achievements have been unlocked yet.'}
        </p>
      </div>
    </div>
  );
}

export default ProfileView;
