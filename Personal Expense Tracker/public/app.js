const $ = (id) => document.getElementById(id);

// every call to the backend goes through here
async function api(path, method = "GET", body) {
  const token = localStorage.getItem("token");
  const res = await fetch("/api" + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token && { Authorization: "Bearer " + token }),
    },
    body: body && JSON.stringify(body),
  });

  const data = res.status === 204 ? null : await res.json();
  if (!res.ok) {
    throw new Error(data.message);
  }
  return data;
}

function showMessage(text) {
  $("message").textContent = text;
}
