/** Gemini chat history shape: alternating user / model turns */
let history = [];

const chatEl = document.getElementById("chat");
const inputEl = document.getElementById("input");
const formEl = document.getElementById("composer");
const sendBtn = document.getElementById("send-btn");
const serverWarningEl = document.getElementById("server-warning");

function showServerWarning(text) {
  if (!serverWarningEl) return;
  serverWarningEl.hidden = false;
  serverWarningEl.textContent = text;
}

(async function verifyExpressServer() {
  try {
    const r = await fetch("/api/health");
    const data = await r.json().catch(() => ({}));
    if (!r.ok || data.server !== "express+chat") {
      showServerWarning(
        "This page is not being served by the current Express app (or /api/health failed). " +
          "Stop every other “node” terminal / old server, then run node server.js in this project and reload."
      );
    }
  } catch {
    showServerWarning(
      "Could not load /api/health. Start node server.js from this folder, open http://localhost:3000 (or your PORT), then reload."
    );
  }
})();

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function appendBubble(role, text) {
  const wrap = document.createElement("div");
  wrap.className = `bubble bubble--${role}`;
  const label = document.createElement("div");
  label.className = "bubble__label";
  label.textContent = role === "user" ? "You" : "AI";
  const body = document.createElement("div");
  body.className = "bubble__body";
  body.innerHTML = escapeHtml(text).replace(/\n/g, "<br>");
  wrap.appendChild(label);
  wrap.appendChild(body);
  chatEl.appendChild(wrap);
  chatEl.scrollTop = chatEl.scrollHeight;
}

function setLoading(loading) {
  sendBtn.disabled = loading;
  inputEl.disabled = loading;
  sendBtn.textContent = loading ? "…" : "Send";
}

formEl.addEventListener("submit", async (e) => {
  e.preventDefault();
  await sendMessage();
});

inputEl.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    formEl.requestSubmit();
  }
});

async function sendMessage() {
  const text = inputEl.value.trim();
  if (!text) return;

  appendBubble("user", text);
  inputEl.value = "";
  setLoading(true);

  try {
    const res = await fetch("/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: text,
        history,
      }),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      let errMsg =
        typeof data.error === "string" ? data.error : `Error ${res.status}`;
      if (typeof data.details === "string" && data.details.trim()) {
        errMsg += `\n\n${data.details.trim()}`;
      }
      if (res.status === 405) {
        errMsg +=
          "\n\nThis usually means the page was not opened from your Node server (for example Live Server or file://). Use the URL from the terminal, e.g. http://localhost:3000";
      }
      appendBubble("model", errMsg);
      return;
    }

    if (typeof data.reply !== "string") {
      appendBubble("model", "Unexpected response from server.");
      return;
    }

    history.push({ role: "user", parts: [{ text }] });
    history.push({ role: "model", parts: [{ text: data.reply }] });

    appendBubble("model", data.reply);
  } catch {
    appendBubble(
      "model",
      "Could not reach the server. Is `node server.js` running?"
    );
  } finally {
    setLoading(false);
    inputEl.focus();
  }
}
