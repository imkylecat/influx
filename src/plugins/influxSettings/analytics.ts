import { Stores } from "@webpack/common";

import { settings } from "./settings";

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
  if (
    navigator.sendBeacon(
      "https://influx.kylerich.dev/v1/ping",
      JSON.stringify({
        influxVersion: INFLUX_VERSION,
        fluxerVersion: Stores.BuildInfo()?.BUILD_VERSION ?? "unknown",
        platform: INFLUX_DESKTOP ? "desktop" : "extension",
        operatingSystem: operatingSystem(),
      }),
    )
  )
    settings.store.analyticsLastSent = today;
}

export function scheduleAnalytics(delay = 15_000): void {
  if (INFLUX_DEVELOPMENT) return;
  analyticsTimer = setTimeout(() => {
    sendDailyStatistics();
    scheduleAnalytics(60 * 60 * 1000);
  }, delay);
}
