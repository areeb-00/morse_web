import React, { useEffect, useState, useCallback } from 'react';
import { BrowserRouter as Router, Navigate, Route, Routes } from 'react-router-dom';
import { supabase } from './lib/supabaseClient';
import {
  DEFAULT_PROGRESS,
  fetchProfile,
  fetchProgress,
  mergeProgress,
  saveProgress as saveProgressDb,
} from './lib/platform';
import './App.css';
import AppFrame from './components/AppFrame';
import { RequireAuth, RequireProfile } from './components/RouteGuards';
import Dashboard from './pages/Dashboard';
import GameArena from './pages/GameArena';
import HomePage from './pages/HomePage';
import LearnHub from './pages/LearnHub';
import Messenger from './pages/Messenger';
import MorseLab from './pages/MorseLab';
import ProfileSetup from './pages/ProfileSetup';
import ProfileView from './pages/ProfileView';

function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [progress, setProgress] = useState(DEFAULT_PROGRESS);
  const [loadingAuth, setLoadingAuth] = useState(true);

  const loadProfileAndProgress = useCallback(async (userId) => {
    try {
      const profileData = await fetchProfile(userId);
      setProfile(profileData);

      if (profileData) {
        const progressData = await fetchProgress(userId);
        setProgress(progressData);
      } else {
        setProgress(DEFAULT_PROGRESS);
      }
    } catch (error) {
      console.error('Failed to load profile/progress:', error);
      setProfile(null);
      setProgress(DEFAULT_PROGRESS);
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session: existingSession } }) => {
      setSession(existingSession);
      if (existingSession?.user) {
        setLoadingAuth(true);
        loadProfileAndProgress(existingSession.user.id).finally(() => setLoadingAuth(false));
      } else {
        setLoadingAuth(false);
      }
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      if (newSession?.user) {
        setLoadingAuth(true);
        loadProfileAndProgress(newSession.user.id).finally(() => setLoadingAuth(false));
      } else {
        setProfile(null);
        setProgress(DEFAULT_PROGRESS);
        setLoadingAuth(false);
      }
    });

    return () => authListener.subscription.unsubscribe();
  }, [loadProfileAndProgress]);

  const handleEmailAuth = async (mode, email, password) => {
    if (mode === 'signup') {
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) throw error;
      return data;
    }

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  };

  const handleSignOut = async () => {
    setProfile(null);
    setProgress(DEFAULT_PROGRESS);
    await supabase.auth.signOut();
  };

  const saveProgress = useCallback(
    async (partialProgress) => {
      if (!session?.user?.id || !profile?.username) {
        return progress;
      }

      try {
        const result = await saveProgressDb(session.user.id, progress, partialProgress);
        setProgress(result.progress);
        setProfile((current) =>
          current ? { ...current, achievements: result.achievements } : current
        );
        return result.progress;
      } catch (error) {
        console.error('Failed to save progress:', error);
        return progress;
      }
    },
    [session?.user?.id, profile?.username, progress]
  );

  const user = session?.user
    ? { id: session.user.id, email: session.user.email }
    : null;

  if (loadingAuth) {
    return (
      <div className="app-loading">
        <div className="loading-mark">.-</div>
        <p>Initializing the Morse academy...</p>
      </div>
    );
  }

  return (
    <Router>
      <AppFrame user={user} profile={profile} onSignOut={handleSignOut}>
        <Routes>
          <Route
            path="/"
            element={
              <HomePage
                user={user}
                profile={profile}
                progress={progress}
                onEmailAuth={handleEmailAuth}
              />
            }
          />
          <Route
            path="/auth"
            element={
              user ? (
                <Navigate to={profile?.username ? '/dashboard' : '/setup'} replace />
              ) : (
                <HomePage
                  user={user}
                  profile={profile}
                  progress={progress}
                  onEmailAuth={handleEmailAuth}
                  forceAuth
                />
              )
            }
          />
          <Route
            path="/setup"
            element={
              <RequireAuth user={user}>
                <ProfileSetup
                  user={user}
                  profile={profile}
                  setProfile={setProfile}
                  setProgress={setProgress}
                />
              </RequireAuth>
            }
          />
          <Route
            path="/dashboard"
            element={
              <RequireProfile user={user} profile={profile}>
                <Dashboard profile={profile} progress={progress} />
              </RequireProfile>
            }
          />
          <Route
            path="/learn"
            element={
              <RequireProfile user={user} profile={profile}>
                <LearnHub progress={progress} saveProgress={saveProgress} />
              </RequireProfile>
            }
          />
          <Route
            path="/games"
            element={
              <RequireProfile user={user} profile={profile}>
                <GameArena progress={progress} saveProgress={saveProgress} />
              </RequireProfile>
            }
          />
          <Route
            path="/chat"
            element={
              <RequireProfile user={user} profile={profile}>
                <Messenger user={user} profile={profile} />
              </RequireProfile>
            }
          />
          <Route
            path="/lab"
            element={
              <RequireProfile user={user} profile={profile}>
                <MorseLab user={user} profile={profile} />
              </RequireProfile>
            }
          />
          <Route path="/messenger" element={<Navigate to="/chat" replace />} />
          <Route path="/morse" element={<Navigate to="/lab" replace />} />
          <Route path="/profile/:username" element={<ProfileView />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppFrame>
    </Router>
  );
}

export default App;
