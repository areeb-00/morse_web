import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Navigate, Route, Routes } from 'react-router-dom';
import axios from 'axios';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { auth, googleProvider } from './firebase';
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
import {
  API_ROOT,
  DEFAULT_PROGRESS,
  buildAuthRequest,
  buildDemoUser,
  mergeProgress,
  socket,
} from './lib/platform';

function App() {
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [demoUser, setDemoUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [progress, setProgress] = useState(DEFAULT_PROGRESS);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const activeUser = demoUser || firebaseUser;

  const fetchProfile = async (currentUser) => {
    if (!currentUser) {
      setProfile(null);
      setProgress(DEFAULT_PROGRESS);
      return null;
    }

    try {
      const request = await buildAuthRequest(currentUser);
      const response = await axios.get(`${API_ROOT}/users/me`, request);
      setProfile(response.data);
      setProgress(mergeProgress(DEFAULT_PROGRESS, response.data.academyProgress));
      return response.data;
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 404) {
        setProfile(null);
        setProgress(DEFAULT_PROGRESS);
        return null;
      }

      console.error('Failed to fetch profile:', error);
      setProfile(null);
      setProgress(DEFAULT_PROGRESS);
      return null;
    }
  };

  const saveProgress = async (partialProgress) => {
    if (!activeUser || !profile?.username) {
      return progress;
    }

    try {
      const request = await buildAuthRequest(activeUser);
      const payload = mergeProgress(progress, partialProgress);
      const response = await axios.put(`${API_ROOT}/users/progress`, payload, request);
      const nextProgress = mergeProgress(DEFAULT_PROGRESS, response.data.progress);
      setProgress(nextProgress);
      setProfile((current) =>
        current
          ? {
              ...current,
              achievements: response.data.achievements || current.achievements || [],
            }
          : current
      );
      return nextProgress;
    } catch (error) {
      console.error('Failed to save progress:', error);
      return progress;
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextFirebaseUser) => {
      setFirebaseUser(nextFirebaseUser);

      if (nextFirebaseUser) {
        setDemoUser(null);
        await fetchProfile(nextFirebaseUser);
      } else if (!demoUser) {
        setProfile(null);
        setProgress(DEFAULT_PROGRESS);
      }

      setLoadingAuth(false);
    });

    return () => unsubscribe();
  }, [demoUser]);

  useEffect(() => {
    if (profile?.username) {
      socket.emit('register-user', {
        username: profile.username,
        email: activeUser?.email || '',
      });
    }
  }, [profile?.username, activeUser?.email]);

  const handleEmailAuth = async (mode, email, password) => {
    const action = mode === 'signup' ? createUserWithEmailAndPassword : signInWithEmailAndPassword;
    const result = await action(auth, email, password);
    setDemoUser(null);
    const nextProfile = await fetchProfile(result.user);
    return { user: result.user, profile: nextProfile };
  };

  const handleGoogleAuth = async () => {
    const result = await signInWithPopup(auth, googleProvider);
    setDemoUser(null);
    const nextProfile = await fetchProfile(result.user);
    return { user: result.user, profile: nextProfile };
  };

  const handleDemoAuth = async () => {
    const nextDemoUser = buildDemoUser();
    setDemoUser(nextDemoUser);
    const nextProfile = await fetchProfile(nextDemoUser);
    return { user: nextDemoUser, profile: nextProfile };
  };

  const handleSignOut = async () => {
    setProfile(null);
    setProgress(DEFAULT_PROGRESS);

    if (demoUser) {
      setDemoUser(null);
      return;
    }

    await signOut(auth).catch((error) => {
      console.error('Sign out failed:', error);
    });
  };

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
      <AppFrame user={activeUser} profile={profile} onSignOut={handleSignOut}>
        <Routes>
          <Route
            path="/"
            element={
              <HomePage
                user={activeUser}
                profile={profile}
                progress={progress}
                onEmailAuth={handleEmailAuth}
                onGoogleAuth={handleGoogleAuth}
                onDemoAuth={handleDemoAuth}
              />
            }
          />
          <Route
            path="/auth"
            element={
              activeUser ? (
                <Navigate to={profile?.username ? '/dashboard' : '/setup'} replace />
              ) : (
                <HomePage
                  user={activeUser}
                  profile={profile}
                  progress={progress}
                  onEmailAuth={handleEmailAuth}
                  onGoogleAuth={handleGoogleAuth}
                  onDemoAuth={handleDemoAuth}
                  forceAuth
                />
              )
            }
          />
          <Route
            path="/setup"
            element={
              <RequireAuth user={activeUser}>
                <ProfileSetup
                  user={activeUser}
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
              <RequireProfile user={activeUser} profile={profile}>
                <Dashboard profile={profile} progress={progress} />
              </RequireProfile>
            }
          />
          <Route
            path="/learn"
            element={
              <RequireProfile user={activeUser} profile={profile}>
                <LearnHub progress={progress} saveProgress={saveProgress} />
              </RequireProfile>
            }
          />
          <Route
            path="/games"
            element={
              <RequireProfile user={activeUser} profile={profile}>
                <GameArena progress={progress} saveProgress={saveProgress} />
              </RequireProfile>
            }
          />
          <Route
            path="/chat"
            element={
              <RequireProfile user={activeUser} profile={profile}>
                <Messenger user={activeUser} profile={profile} />
              </RequireProfile>
            }
          />
          <Route
            path="/lab"
            element={
              <RequireProfile user={activeUser} profile={profile}>
                <MorseLab user={activeUser} profile={profile} />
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
