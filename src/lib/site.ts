// Absolute site origin for canonical URLs, sitemap and robots (blueprint §2.2).
// Set NEXT_PUBLIC_SITE_URL at build time on the real host; the fallback only
// keeps local builds valid.
export const siteUrl = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://filepilot.app");

export const siteName = "FilePilot";
