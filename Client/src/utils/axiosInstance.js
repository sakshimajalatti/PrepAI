import axios from 'axios';
import { API_PATHS } from './apiPath';

// `??` not `||`: an EMPTY VITE_BASE_URL is meaningful. In the Docker setup nginx
// serves the app AND proxies /api on the same origin, so requests use relative
// URLs ("" base). Unset (plain `npm run dev`) falls back to the local API.
const BASE_URL = import.meta.env.VITE_BASE_URL ?? "http://localhost:8000";

const axiosInstance = axios.create({
    baseURL: BASE_URL,
    timeout: 120000, // AI jobs can queue + retry server-side (server waits up to 110s)
    // Send cookies (the httpOnly refresh token) with cross-origin requests.
    // Requires the server to answer with Access-Control-Allow-Credentials and an explicit origin.
    withCredentials: true,
    headers:{
        "Content-Type":"application/json",
        Accept:"application/json",
    },
});

// Attach the short-lived access token to every request.
axiosInstance.interceptors.request.use((config) => {
    const accessToken = localStorage.getItem("token");
    if (accessToken) {
        config.headers.Authorization = `Bearer ${accessToken}`;
    }
    return config;
});

/*
 * SILENT TOKEN REFRESH
 * The access token now expires after 15 minutes. When a request fails with 401:
 *   1. call POST /auth/refresh (the browser sends the httpOnly cookie on its own)
 *   2. save the new access token
 *   3. retry the original request once
 * The user never notices. If refresh also fails, the session is really over:
 * clear the token and go to the landing page.
 *
 * If 5 requests fail at the same moment, we must NOT call /refresh 5 times
 * (with rotation, each call would invalidate the previous cookie). So every
 * waiting request shares ONE in-flight refresh promise.
 */
let refreshPromise = null;

const refreshAccessToken = () => {
    if (!refreshPromise) {
        refreshPromise = axios
            .post(`${BASE_URL}${API_PATHS.AUTH.REFRESH}`, null, { withCredentials: true })
            .then((res) => {
                localStorage.setItem("token", res.data.token);
                return res.data.token;
            })
            .finally(() => {
                refreshPromise = null;
            });
    }
    return refreshPromise;
};

// Auth endpoints answer 401 for wrong credentials etc.; refreshing makes no sense there.
const isAuthEndpoint = (url = "") =>
    [API_PATHS.AUTH.LOGIN, API_PATHS.AUTH.REGISTER, API_PATHS.AUTH.REFRESH, API_PATHS.AUTH.LOGOUT]
        .some((path) => url.includes(path));

axiosInstance.interceptors.response.use(
    (response) => response,
    async (error) => {
        const original = error.config;
        const status = error.response?.status;

        if (status === 401 && original && !original._retry && !isAuthEndpoint(original.url)) {
            original._retry = true; // retry once only, no infinite loops
            try {
                const newToken = await refreshAccessToken();
                original.headers.Authorization = `Bearer ${newToken}`;
                return axiosInstance(original);
            } catch {
                localStorage.removeItem("token");
                if (window.location.pathname !== "/") window.location.href = "/";
            }
        } else if (status >= 500) {
            // requestId lets you find this exact request in the server logs.
            console.error("Server error. Please try again later.", error.response?.data?.requestId);
        } else if (error.code === 'ECONNABORTED') {
            console.error("Request timeout. Please try again.");
        }

        return Promise.reject(error);
    }
);

export default axiosInstance;
