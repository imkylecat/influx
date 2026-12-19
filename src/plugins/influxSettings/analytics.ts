import { Stores } from "@webpack/common";

import { settings } from "./settings";

const ANALYTICS_URL = "https://influx.kylerich.dev/analytics";
const STARTUP_DELAY_MILLISECONDS = 15_000;
const CHECK_INTERVAL_MILLISECONDS = 60 * 60 * 1000;

export let analyticsTimer: ReturnType<typeof setTimeout> | undefined;

function operatingSystem(): string {
  const { platform } = navigator;
  if (platform.startsWith("Win")) return "windows";
  if (platform.startsWith("Mac")) return "macos";
  if (platform.startsWith("Linux")) return "linux";
  return "other";
}

function sendDailyStatistics(): void {
  const today = new Date().toISOString().slice(0, 10);
  if (!settings.store.analytics || settings.store.analyticsLastSent === today) return;
  const sent = navigator.sendBeacon(
    ANALYTICS_URL,
    JSON.stringify({
      influxVersion: INFLUX_VERSION,
      fluxerVersion: Stores.BuildInfo()?.BUILD_VERSION ?? "unknown",
      platform: INFLUX_DESKTOP ? "desktop" : "extension",
      operatingSystem: operatingSystem(),
    }),
  );
  if (sent) settings.store.analyticsLastSent = today;
}

export function scheduleAnalytics(delay = STARTUP_DELAY_MILLISECONDS): void {
  if (INFLUX_DEVELOPMENT) return;
  analyticsTimer = setTimeout(() => {
    sendDailyStatistics();
    scheduleAnalytics(CHECK_INTERVAL_MILLISECONDS);
  }, delay);
}
