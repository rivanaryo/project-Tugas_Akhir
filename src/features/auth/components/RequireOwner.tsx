import React, { useContext } from 'react';
import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { AuthContext } from './AuthContext';
import { effectiveRole } from '../rbac';

/**
 * Hanya owner/admin yang boleh mengakses modul ERP di luar Fleet Profiler.
 * Role sales & warehouse dialihkan ke Fleet Profiler (satu-satunya modul
 * yang bisa mereka akses, dengan pembatasan read/compute).
 */
export const RequireOwner: React.FC<{ children: ReactNode }> = ({ children }) => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('RequireOwner must be used within AuthProvider');
  }

  if (effectiveRole(context.user?.role) !== 'owner') {
    return <Navigate to="/fleet-profiler" replace />;
  }

  return <>{children}</>;
};
