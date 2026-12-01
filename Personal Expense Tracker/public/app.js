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

function showApp(user) {
  $("auth").hidden = true;
  $("app").hidden = false;
  $("user-name").textContent = user.name;
  showMessage("");
}

$("register-form").addEventListener("submit", async (e) => {
  e.preventDefault(); // stop the page from reloading
  const form = e.target;
  try {
    await api("/auth/register", "POST", Object.fromEntries(new FormData(form)));
    form.reset();
    showMessage("Account created. You can log in now.");
  } catch (err) {
    showMessage(err.message);
  }
});

$("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.target;
  try {
    const data = await api("/auth/login", "POST", Object.fromEntries(new FormData(form)));
    localStorage.setItem("token", data.token);
    form.reset();
    showApp(data.user);
  } catch (err) {
    showMessage(err.message);
  }
});

$("logout").addEventListener("click", () => {
  localStorage.removeItem("token");
  $("app").hidden = true;
  $("auth").hidden = false;
  showMessage("You are logged out.");
});

// still logged in from last time?
if (localStorage.getItem("token")) {
  api("/auth/me")
    .then(showApp)
    .catch(() => localStorage.removeItem("token"));
}
