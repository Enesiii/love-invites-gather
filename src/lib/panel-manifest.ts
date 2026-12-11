export function panelManifest(token: string) {
  const panelPath = `/menaxho/${token}`;
  return {
    id: panelPath,
    name: "Ftesa Jonë — Paneli i ftesës",
    short_name: "Ftesa Jonë",
    start_url: panelPath,
    scope: "/",
    display: "standalone",
    background_color: "#0b0b0b",
    theme_color: "#0b0b0b",
    icons: [
      { src: "/icon-192.png?v=2", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png?v=2", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  } as const;
}
