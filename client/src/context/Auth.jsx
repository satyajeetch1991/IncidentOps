import { createContext, useContext, useEffect, useState } from "react";
import { api, cache } from "../lib/api";
const Auth = createContext(null);
export const useAuth = () => useContext(Auth);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  function clear() {
    delete api.defaults.headers.common.Authorization;
    cache.clear();
    setUser(null);
  }
  function accept(session) {
    api.defaults.headers.common.Authorization = "Bearer " + session.token;
    setUser(session.user);
  }
  useEffect(() => {
    const id = api.interceptors.response.use(
      (r) => r,
      (e) => {
        const sentToken = e.config?.headers?.Authorization;
        if (e.response?.status === 401 && sentToken && sentToken === api.defaults.headers.common.Authorization)
          clear();
        return Promise.reject(e);
      },
    );
    return () => api.interceptors.response.eject(id);
  }, []);
  async function logout() {
    try {
      await api.post("/auth/logout");
    } finally {
      clear();
    }
  }
  return (
    <Auth.Provider value={{ user, accept, logout, setUser }}>
      {children}
    </Auth.Provider>
  );
}
