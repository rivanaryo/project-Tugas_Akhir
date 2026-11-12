import React, { useContext } from 'react';
import type { ReactNode } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { AuthContext } from './AuthContext';
import { canWriteModule, type ModuleKey } from '../rbac';

interface RequireModuleWriteProps {
  module: ModuleKey;
  children?: ReactNode;
}

/**
 * Route guard untuk halaman/form WRITE pada suatu modul.
 * Role read-only diarahkan ke dashboard modul terkait.
 */
export const RequireModuleWrite: React.FC<RequireModuleWriteProps> = ({ module, children }) => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('RequireModuleWrite must be used within AuthProvider');
  }

  if (!canWriteModule(context.user?.role, module)) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <>
      {children}
      <Outlet />
    </>
  );
};
