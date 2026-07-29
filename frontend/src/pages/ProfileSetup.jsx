import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { API_ROOT, DEFAULT_AVATAR, DEFAULT_PROGRESS, buildAuthRequest, mergeProgress } from '../lib/platform';

function ProfileSetup({ user, profile, setProfile, setProgress }) {
  const navigate = useNavigate();
  const [username, setUsername] = useState(profile?.username || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [profilePic, setProfilePic] = useState(profile?.profilePic || user?.photoURL || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setUsername(profile?.username || '');
    setBio(profile?.bio || '');
    setProfilePic(profile?.profilePic || user?.photoURL || '');
  }, [profile, user]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (!username.trim()) {
      setError('Choose a handle so other operators can find you.');
      return;
    }

    setSaving(true);

    try {
      const request = await buildAuthRequest(user);
      const response = await axios.post(
        `${API_ROOT}/users/profile`,
        {
          username: username.trim().toLowerCase().replace(/[^a-z0-9_]/g, ''),
          bio: bio.trim(),
          profilePic: profilePic.trim(),
        },
        request
      );

      setProfile(response.data);
      setProgress(mergeProgress(DEFAULT_PROGRESS, response.data.academyProgress));
      navigate('/dashboard');
    } catch (requestError) {
      setError(requestError.response?.data?.error || requestError.message || 'Unable to save your profile right now.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="form-layout surface-card profile-setup-card">
      <div>
        <p className="eyebrow">Profile setup</p>
        <h2 className="section-title">Create your operator identity</h2>
        <p className="section-copy">
          Your handle powers the messenger, achievements, and public profile. This is the first step after login for both real and demo sessions.
        </p>
      </div>

      {error && <div className="feedback-banner error">{error}</div>}

      <form className="form-stack" onSubmit={handleSubmit}>
        <div className="avatar-editor">
          <img
            src={profilePic || DEFAULT_AVATAR}
            alt="Profile preview"
            className="avatar-preview"
            onError={(event) => {
              event.currentTarget.src = DEFAULT_AVATAR;
            }}
          />
          <div>
            <p className="field-label">Signed in as</p>
            <p className="helper-text">{user?.email}</p>
          </div>
        </div>

        <label className="field-label" htmlFor="username-input">
          Operator handle
        </label>
        <input
          id="username-input"
          className="text-input"
          type="text"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          placeholder="signal_captain"
          autoComplete="nickname"
        />

        <label className="field-label" htmlFor="bio-input">
          Public bio
        </label>
        <textarea
          id="bio-input"
          className="text-area"
          value={bio}
          onChange={(event) => setBio(event.target.value)}
          placeholder="Tell other operators what you are practicing right now."
          rows={4}
        />

        <label className="field-label" htmlFor="avatar-input">
          Avatar URL
        </label>
        <input
          id="avatar-input"
          className="text-input"
          type="url"
          value={profilePic}
          onChange={(event) => setProfilePic(event.target.value)}
          placeholder="https://example.com/avatar.png"
        />

        <button type="submit" className="action-button" disabled={saving}>
          {saving ? 'Saving profile...' : 'Save operator profile'}
        </button>
      </form>
    </div>
  );
}

export default ProfileSetup;
