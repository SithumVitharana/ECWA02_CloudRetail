async function apiRequest(path, method = "GET", body = null) {
  const token = localStorage.getItem("accessToken");

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token && { Authorization: `Bearer ${token}` })
    },
    body: body ? JSON.stringify(body) : null
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || "API request failed");
  }

  return res.json();
}
