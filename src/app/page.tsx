// The root redirect is handled by `redirects()` in next.config.ts.
// This page is never rendered because the config-level redirect fires first.
export default function Home() {
  return null;
}
