// Components
export { AuthProvider } from './components/AuthProvider';
export { ProtectedRoute } from './components/ProtectedRoute';
export { RequireOwner } from './components/RequireOwner';
export { RequireModule } from './components/RequireModule';
export { RequireModuleWrite } from './components/RequireModuleWrite';
export { effectiveRole, canAccessModule, canWriteModule, canFleetProfiler, useEffectiveRole, useRole, useCanAccessModule, useCanWriteModule, useFleetPermissions, normalizeRole } from './rbac';
export type { AppRole, FleetProfilerAction, ModuleKey } from './rbac';

// Views
export { LoginPage } from './views/LoginPage';

// Hooks
export { useAuth } from './hooks/useAuth';

// Services
export { authService } from './services/authService';
export { authStorage } from './services/authStorage';

// Schemas
export { loginSchema } from './schemas/auth.schema';

// Types
export type { AuthUser, LoginCredentials, LoginResponse, AuthContextType } from './types/auth.types';
