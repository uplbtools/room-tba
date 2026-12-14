let hadActiveWorker = false;

self.addEventListener("install", () => {
  hadActiveWorker = Boolean(self.registration.active);
});

self.addEventListener("activate", (event) => {
  if (!hadActiveWorker) return;
  event.waitUntil(
    self.clients
      .claim()
      .then(() => self.clients.matchAll({ type: "window" }))
      .then((clients) =>
        Promise.all(
          clients.map((client) =>
            "navigate" in client
              ? client.navigate(client.url).catch(() => {})
              : undefined,
          ),
        ),
      ),
  );
});
