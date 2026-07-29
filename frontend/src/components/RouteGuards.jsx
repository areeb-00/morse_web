import React from 'react';
import { Navigate } from 'react-router-dom';

export function RequireAuth({ user, children }) {
  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  return children;
}

export function RequireProfile({ user, profile, children }) {
  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  if (!profile?.username) {
    return <Navigate to="/setup" replace />;
  }

  return children;
}
