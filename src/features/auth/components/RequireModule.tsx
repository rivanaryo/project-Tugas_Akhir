import React, { useContext, useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { toast } from 'sonner';
import { AuthContext } from './AuthContext';
import { canAccessModule, type ModuleKey } from '../rbac';

interface RequireModuleProps {
  module: ModuleKey;
  children?: ReactNode;
}

/**
 * Route guard per modul. Role yang tidak punya akses diarahkan ke /dashboard
 * dengan toast "Anda tidak memiliki akses ke modul ini".
 * Backend tetap menegakkan 403 untuk request di luar wewenang.
 */
export const RequireModule: React.FC<RequireModuleProps> = ({ module, children }) => {
  const context = useContext(AuthContext);
  const notifiedRef = useRef(false);

  if (!context) {
    throw new Error('RequireModule must be used within AuthProvider');
  }

  const allowed = canAccessModule(context.user?.role, module);

  useEffect(() => {
    if (!allowed && !notifiedRef.current) {
      notifiedRef.current = true;
      toast.error('Anda tidak memiliki akses ke modul ini.');
    }
  }, [allowed]);

  if (!allowed) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <>
      {children}
      <Outlet />
    </>
  );
};
