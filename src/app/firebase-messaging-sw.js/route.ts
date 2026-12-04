/**
 * Serves the FCM service worker with the Firebase web config injected from
 * the server environment at request time — a static file in /public can't
 * read env vars, and hardcoding the config would couple the repo to one
 * Firebase project. Must live at the root path so its scope covers "/".
 */
export function GET() {
  const raw = process.env.NEXT_PUBLIC_FIREBASE_CONFIG;
  if (!raw) {
    return new Response("// push not configured", {
      headers: { "Content-Type": "application/javascript" },
    });
  }

  // Re-serialise instead of pasting the env string into JavaScript: only
  // valid JSON can reach the worker, and `</script>`-style or code payloads
  // in a mis-set variable are inert string data.
  let config: string;
  try {
    config = JSON.stringify(JSON.parse(raw));
  } catch {
    return new Response("// push not configured: invalid config", {
      headers: { "Content-Type": "application/javascript" },
    });
  }

  const body = `
importScripts("https://www.gstatic.com/firebasejs/12.16.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/12.16.0/firebase-messaging-compat.js");

firebase.initializeApp(${config});
const messaging = firebase.messaging();

// A notification may only open a page on this site: a link that resolves to
// another origin (or a non-http scheme) falls back to the home page.
function safeLink(raw) {
  try {
    const url = new URL(raw || "/", self.location.origin);
    return url.origin === self.location.origin ? url.href : "/";
  } catch (e) {
    return "/";
  }
}

messaging.onBackgroundMessage((payload) => {
  // When the payload carries a \`notification\` block the Firebase SDK has
  // already shown it (and opens its webpush link on click); showing it here
  // too made every push appear twice. Only data-only payloads are drawn here.
  if (payload.notification) return;
  const title = (payload.data && payload.data.title) || "Binectics";
  const body = (payload.data && payload.data.body) || "";
  const link = safeLink(payload.data && payload.data.link);
  self.registration.showNotification(title, {
    body,
    icon: "/favicon.ico",
    data: { link },
  });
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const link = safeLink(event.notification.data && event.notification.data.link);
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((wins) => {
      for (const win of wins) {
        if ("focus" in win) {
          win.navigate(link);
          return win.focus();
        }
      }
      return clients.openWindow(link);
    }),
  );
});
`;

  return new Response(body, {
    headers: {
      "Content-Type": "application/javascript",
      "Cache-Control": "no-cache",
    },
  });
}
