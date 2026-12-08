import { defaultCache } from "@serwist/turbopack/worker";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { NetworkFirst, NetworkOnly, Serwist, StaleWhileRevalidate } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

interface SwPushEvent {
  data?: {
    json: () => { title?: string; body?: string; url?: string; tag?: string };
    text: () => string;
  } | null;
  waitUntil: (promise: Promise<unknown>) => void;
}

interface SwNotificationClickEvent {
  notification: {
    close: () => void;
    data?: { url?: string };
  };
  waitUntil: (promise: Promise<unknown>) => void;
}

interface SwClient {
  url: string;
  focus: () => Promise<unknown>;
}

declare const self: WorkerGlobalScope & {
  addEventListener: (
    type: string,
    listener: (event: never) => void
  ) => void;
  registration: {
    showNotification: (
      title: string,
      options?: NotificationOptions
    ) => Promise<void>;
  };
  clients: {
    matchAll: (options?: {
      type?: string;
      includeUncontrolled?: boolean;
    }) => Promise<SwClient[]>;
    openWindow: (url: string) => Promise<unknown>;
  };
};

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    {
      matcher: ({ url }) =>
        url.pathname.startsWith("/login") ||
        url.pathname.startsWith("/signup") ||
        url.pathname.startsWith("/onboarding") ||
        url.pathname.startsWith("/auth/") ||
        url.pathname.startsWith("/api/auth/"),
      handler: new NetworkOnly(),
    },
    {
      matcher: ({ url }) =>
        url.pathname.startsWith("/api/files") ||
        url.pathname.startsWith("/icons/"),
      handler: new StaleWhileRevalidate({
        cacheName: "connector-files-v1",
      }),
    },
    {
      matcher: ({ request, url }) =>
        request.destination === "document" &&
        (url.pathname.startsWith("/chats") ||
          url.pathname.startsWith("/materials") ||
          url.pathname.startsWith("/people") ||
          url.pathname.startsWith("/domains") ||
          url.pathname.startsWith("/profile")),
      handler: new NetworkFirst({
        cacheName: "connector-pages-v1",
        networkTimeoutSeconds: 5,
        plugins: [
          {
            cacheWillUpdate: async ({ response }) => {
              if (!response || response.status !== 200 || response.redirected) {
                return null;
              }
              return response;
            },
          },
        ],
      }),
    },
    ...defaultCache,
  ],
  fallbacks: {
    entries: [
      {
        url: "/offline",
        matcher({ request }) {
          return request.destination === "document";
        },
      },
    ],
  },
});

serwist.addEventListeners();

// Web Push Notification handler
self.addEventListener("push", ((event: SwPushEvent) => {
  if (!event.data) return;

  let payload: {
    title?: string;
    body?: string;
    url?: string;
    tag?: string;
  } = {};

  try {
    payload = event.data.json();
  } catch {
    payload = { title: "Connector", body: event.data.text() };
  }

  const title = payload.title || "Connector";
  const options: NotificationOptions = {
    body: payload.body || "New message in Connector",
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    tag: payload.tag || "connector-message",
    data: { url: payload.url || "/chats" },
  };

  event.waitUntil(self.registration.showNotification(title, options));
}) as (event: never) => void);

self.addEventListener("notificationclick", ((event: SwNotificationClickEvent) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || "/chats";

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList: SwClient[]) => {
        for (const client of clientList) {
          if (client.url.includes(targetUrl) && "focus" in client) {
            return client.focus();
          }
        }
        return self.clients.openWindow(targetUrl);
      })
  );
}) as (event: never) => void);
