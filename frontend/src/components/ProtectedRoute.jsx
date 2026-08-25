import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useSelector } from 'react-redux';

export default function ProtectedRoute() {
  const { userInfo } = useSelector((state) => state.auth);

  if (!userInfo || !userInfo.token) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
