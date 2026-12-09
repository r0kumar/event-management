import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  fetchCurrentOrg,
  loginOrg,
  logoutOrg,
  registerOrg,
  updateOrgProfile,
} from '../api/authApi.js';

export const AuthContext = createContext(null);

/**
 * Provides authenticated organization state and auth actions across the app.
 */
export function AuthProvider({ children }) {
  const [organization, setOrganization] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshMe = useCallback(async () => {
    try {
      const org = await fetchCurrentOrg();
      setOrganization(org);
      return org;
    } catch {
      setOrganization(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const login = useCallback(async (credentials) => {
    const org = await loginOrg(credentials);
    setOrganization(org);
    return org;
  }, []);

  const register = useCallback(async (formData) => {
    const org = await registerOrg(formData);
    setOrganization(org);
    return org;
  }, []);

  const logout = useCallback(async () => {
    await logoutOrg();
    setOrganization(null);
  }, []);

  const updateProfile = useCallback(async (formData) => {
    const org = await updateOrgProfile(formData);
    setOrganization(org);
    return org;
  }, []);

  const value = useMemo(
    () => ({
      organization,
      loading,
      login,
      register,
      logout,
      refreshMe,
      updateProfile,
    }),
    [organization, loading, login, register, logout, refreshMe, updateProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
