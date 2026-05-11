import { useState, useCallback } from "react";
import apiClient from "@/api/client";

interface LoginCredentials {
  email: string;
  password: string;
}

interface RegisterCredentials extends LoginCredentials {
  username: string;
  rol: "padre" | "estudiante" | "docente";
  edad?: number;
}

interface User {
  id: string;
  email: string;
  nombre: string;
  username?: string;
  rol: string;
}

export const useAuth = () => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const login = useCallback(async (credentials: LoginCredentials) => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiClient.post<{ access_token: string; usuario: User }>(
        "/auth/login",
        {
          email: credentials.email,
          password: credentials.password,
        }
      );

      apiClient.setToken(response.access_token);
      setUser(response.usuario);
      return response;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Error al iniciar sesión";
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const register = useCallback(async (credentials: RegisterCredentials) => {
    setLoading(true);
    setError(null);
    try {
      const payload: any = {
        email: credentials.email,
        password: credentials.password,
        nombre: credentials.username,
        rol: credentials.rol,
      };
      
      if (credentials.rol === "estudiante" && credentials.edad) {
        payload.edad = credentials.edad;
      }
      
      const response = await apiClient.post<{ mensaje: string }>(
        "/auth/registro",
        payload
      );

      // El registro ahora devuelve un mensaje, no un token
      // El usuario debe verificar su email antes de poder iniciar sesión
      return response;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Error al registrarse";
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    apiClient.removeToken();
    setUser(null);
  }, []);

  const isAuthenticated = !!user;

  return {
    user,
    loading,
    error,
    login,
    register,
    logout,
    isAuthenticated,
  };
};
