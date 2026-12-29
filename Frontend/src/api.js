const API_BASE = import.meta.env.VITE_API_BASE || "";

function getCookie(name) {
  const cookie = document.cookie
    .split("; ")
    .find((item) => item.startsWith(`${name}=`));
  return cookie ? decodeURIComponent(cookie.split("=")[1]) : "";
}

export async function apiRequest(path, { method = "GET", body } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";

  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    let csrfToken = getCookie("csrftoken");
    if (!csrfToken) {
      await fetch(`${API_BASE}/api/auth/csrf/`, { credentials: "include" });
      csrfToken = getCookie("csrftoken");
    }
    if (!csrfToken) throw new Error("Unable to start a secure session. Refresh and try again.");
    headers["X-CSRFToken"] = csrfToken;
  }

  const response = await fetch(`${API_BASE}/api${path}`, {
    method,
    credentials: "include",
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error("The server returned an invalid response.");
  }
  if (!response.ok) {
    const error = new Error(data.error || "Request failed. Please try again.");
    error.status = response.status;
    throw error;
  }
  return data;
}
