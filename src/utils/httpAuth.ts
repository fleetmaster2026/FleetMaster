/**
 * Installs a global fetch wrapper (once, on app start) so every existing
 * fetch() call in the app - vehicleApi.ts, breakdownApi.ts, etc. - keeps
 * working unchanged, but automatically:
 *   1. Attaches the logged-in user's token as an Authorization header
 *   2. Logs the user out and redirects to /login if the server returns 401
 *
 * This avoids having to edit every individual service file.
 */

import axios from "axios";

export const TOKEN_KEY = "fm_token";
export const USER_KEY = "fm_user";

function handleUnauthorized() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);

  if (!window.location.pathname.startsWith("/login")) {
    window.location.href = "/login";
  }
}

// ---- Global "something is loading" tracker -------------------------------
// Counts requests in flight (loading, saving, deleting, importing) so a loader can be shown on any page while
// its data is coming in. Chat polling is ignored so it never flashes.
let pending = 0;
const listeners = new Set<(n: number) => void>();

const track = (url: string, method: string) =>
  !!method && !/\/api\/chat|reminder-status/.test(url);

function bump(delta: number) {
  pending = Math.max(0, pending + delta);
  listeners.forEach((fn) => fn(pending));
}

export function subscribeLoading(fn: (n: number) => void) {
  listeners.add(fn);
  fn(pending);
  return () => {
    listeners.delete(fn);
  };
}

let installed = false;

export function installAuthFetch() {
  if (installed) return;
  installed = true;

  const originalFetch = window.fetch.bind(window);

  window.fetch = async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const token = localStorage.getItem(TOKEN_KEY);

    const headers = new Headers(init.headers || {});
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    const url =
      typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const counted = track(url, init.method || "GET");

    if (counted) bump(1);
    try {
      const response = await originalFetch(input, { ...init, headers });

      if (response.status === 401) {
        handleUnauthorized();
      }

      return response;
    } finally {
      if (counted) bump(-1);
    }
  };

  // Several service files (rtaDocumentApi.ts, breakdownApi.ts, fineApi.ts,
  // siteEngineerApi.ts, Settings.tsx) use axios instead of fetch. Axios runs
  // on XMLHttpRequest in the browser, so the fetch wrapper above never sees
  // those requests - they need their own interceptor on the same shared
  // axios default instance every file imports.
  axios.interceptors.request.use((config) => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
    if (track(String(config.url || ""), config.method || "get")) {
      (config as { __tracked?: boolean }).__tracked = true;
      bump(1);
    }
    return config;
  });

  axios.interceptors.response.use(
    (response) => {
      if ((response.config as { __tracked?: boolean }).__tracked) bump(-1);
      return response;
    },
    (error) => {
      if ((error?.config as { __tracked?: boolean } | undefined)?.__tracked) bump(-1);
      if (error?.response?.status === 401) {
        handleUnauthorized();
      }
      return Promise.reject(error);
    }
  );
}
