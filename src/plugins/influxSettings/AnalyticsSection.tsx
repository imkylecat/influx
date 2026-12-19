import { useSettings } from "@api/Settings";
import { Components, React } from "@webpack/common";

import { settings } from "./settings";

export function AnalyticsSection() {
  useSettings();
  return (
    <Components.SettingsSection
      id="influx-analytics"
      title="Usage statistics"
      description="Influx sends your Influx version, Fluxer version, operating system, and whether you use the app or the browser extension once a day. Nothing that identifies you is sent."
    >
      <Components.Switch
        label="Send anonymous usage statistics"
        value={settings.store.analytics}
        onChange={(value: boolean) => {
          settings.store.analytics = value;
        }}
      />
    </Components.SettingsSection>
  );
}
