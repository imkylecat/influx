import { Components, React } from "@webpack/common";

import { AnalyticsSection } from "./AnalyticsSection";
import { InviteEmbed } from "./components";
import { UpdatesSection } from "./UpdatesSection";

export function InfluxTab() {
  return (
    <Components.SettingsTabContainer>
      <Components.SettingsTabContent>
        <UpdatesSection />
        <AnalyticsSection />
        <Components.SettingsSection
          id="influx-community"
          title="Influx community"
          description="Join the Influx server on Fluxer to get help, suggest plugins, and follow development."
        >
          {InviteEmbed && <InviteEmbed code="5YmmEFoj" />}
        </Components.SettingsSection>
      </Components.SettingsTabContent>
    </Components.SettingsTabContainer>
  );
}
