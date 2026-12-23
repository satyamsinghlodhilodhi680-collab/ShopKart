import {
  useCallback,
  useEffect,
  useState,
} from "react";
import api from "../api/axios";
import { AuthContext } from "./authContext.js";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState("");

  const checkAuth = useCallback(async () => {
    setLoading(true);

    try {
      const response = await api.get("/auth/me");
      setUser(response.data.user || null);
      setAuthError("");
    } catch (error) {
      if (error.response?.status === 401) {
        setUser(null);
        setAuthError("");
      } else {
        setAuthError(
          error.response?.data?.message ||
            error.message ||
            "Unable to verify your session. Please try again."
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(checkAuth);
  }, [checkAuth]);

  const login = async (credentials) => {
    const response = await api.post("/auth/login", credentials);
    let sessionResponse;
    try {
      sessionResponse = await api.get("/auth/me");
    } catch (error) {
      setUser(null);
      setAuthError("");
      throw error;
    }
    const authenticatedUser = sessionResponse.data.user;
    if (!authenticatedUser?.role) {
      setUser(null);
      throw new Error("The authenticated account role could not be verified.");
    }

    setUser(authenticatedUser);
    setAuthError("");
    return { ...response.data, user: authenticatedUser };
  };

  const loginWithFirebase = async (idToken) => {
    const response = await api.post("/auth/firebase/google", { idToken });
    let sessionResponse;
    try {
      sessionResponse = await api.get("/auth/me");
    } catch (error) {
      setUser(null);
      setAuthError("");
      throw error;
    }
    const authenticatedUser = sessionResponse.data?.user;
    if (!authenticatedUser?.role) {
      throw new Error("The authenticated account role could not be verified.");
    }

    setUser(authenticatedUser);
    setAuthError("");
    return { ...response.data, user: authenticatedUser };
  };

  const register = async (userData) => {
    const response = await api.post("/auth/register", userData);
    return response.data;
  };

  const logout = async () => {
    await api.post("/auth/logout");
    setUser(null);
    setAuthError("");
  };

  const value = {
    user,
    loading,
    authError,
    isAuthenticated: Boolean(user),
    checkAuth,
    login,
    loginWithFirebase,
    register,
    logout,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}
