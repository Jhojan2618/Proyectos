const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE" | "PATCH";
  headers?: Record<string, string>;
  body?: any;
}

const getAuthToken = (): string | null => {
  return localStorage.getItem("token");
};

const setAuthToken = (token: string): void => {
  localStorage.setItem("token", token);
};

const removeAuthToken = (): void => {
  localStorage.removeItem("token");
};

export const apiClient = {
  async request<T = any>(
    endpoint: string,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = `${API_BASE_URL}${endpoint}`;
    const token = getAuthToken();

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...options.headers,
    };

    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    console.log(`🌐 ${options.method || "GET"} ${url}`);
    if (options.body) {
      console.log("📦 Request body:", JSON.stringify(options.body, null, 2));
    }

    const response = await fetch(url, {
      method: options.method || "GET",
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });

    console.log(`📥 Response status: ${response.status} ${response.statusText}`);

    if (!response.ok) {
      let errorData: any = {};
      try {
        const text = await response.text();
        console.log("❌ Error response text:", text);
        errorData = JSON.parse(text);
      } catch {
        errorData = { detail: `Error ${response.status}: ${response.statusText}` };
      }
      console.error("❌ Error data:", errorData);
      const error = new Error(errorData.detail || errorData.message || `Error ${response.status}`);
      (error as any).status = response.status;
      (error as any).data = errorData;
      throw error;
    }

    const data = await response.json();
    console.log("✅ Response data:", data);
    return data;
  },

  async get<T = any>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: "GET" });
  },

  async post<T = any>(endpoint: string, body: any): Promise<T> {
    return this.request<T>(endpoint, { method: "POST", body });
  },

  async put<T = any>(endpoint: string, body: any): Promise<T> {
    return this.request<T>(endpoint, { method: "PUT", body });
  },

  async delete<T = any>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: "DELETE" });
  },

  setToken: setAuthToken,
  getToken: getAuthToken,
  removeToken: removeAuthToken,
};

export default apiClient;
