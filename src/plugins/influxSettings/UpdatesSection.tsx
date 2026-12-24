import { useSettings } from "@api/Settings";
import {
  canInstallUpdates,
  checkForUpdates,
  installUpdate,
  pendingRestart,
  restartToUpdate,
} from "@api/Updater";
import { Components, openExternal, React } from "@webpack/common";

import { RELEASES_URL } from "../../shared/version";
import { settings } from "./settings";

type UpdateState =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "upToDate" }
  | { kind: "available"; version: string; url: string }
  | { kind: "installing"; version: string }
  | { kind: "installed"; version: string }
  | { kind: "error"; message: string };

function statusText(state: UpdateState): string | null {
  switch (state.kind) {
    case "upToDate":
      return "You're on the latest version.";
    case "available":
      return `Influx ${state.version} is available.`;
    case "installing":
      return `Installing Influx ${state.version}…`;
    case "error":
      return state.message;
    default:
      return null;
  }
}

export function UpdatesSection() {
  const [state, setState] = React.useState<UpdateState>(
    pendingRestart ? { kind: "installed", version: pendingRestart } : { kind: "idle" },
  );
  useSettings();

  return (
    <Components.SettingsSection
      id="influx-updates"
      title="Updates"
      description={
        <>
          Influx {INFLUX_VERSION} (
          {INFLUX_DESKTOP
            ? INFLUX_DEVELOPMENT
              ? "Desktop, development build"
              : "Desktop"
            : "Browser extension"}
          ). <output>{statusText(state)}</output>{" "}
          <Components.ExternalLink href={RELEASES_URL}>
            All releases and changelogs
          </Components.ExternalLink>
        </>
      }
      actions={
        state.kind === "installed" ? null : (
          <>
            <Components.Button
              small
              variant="secondary"
              fitContent
              submitting={state.kind === "checking"}
              onClick={async () => {
                setState({ kind: "checking" });
                const result = await checkForUpdates();
                if (!result.ok) setState({ kind: "error", message: result.error });
                else if (result.pendingRestart)
                  setState({ kind: "installed", version: result.pendingRestart });
                else if (result.available)
                  setState({ kind: "available", version: result.latest, url: result.url });
                else setState({ kind: "upToDate" });
              }}
            >
              Check for updates
            </Components.Button>
            {state.kind === "available" && !canInstallUpdates && (
              <Components.Button small fitContent onClick={() => openExternal()?.(state.url)}>
                Get {state.version}
              </Components.Button>
            )}
            {INFLUX_DESKTOP &&
              canInstallUpdates &&
              (state.kind === "available" || state.kind === "installing") && (
                <Components.Button
                  small
                  fitContent
                  submitting={state.kind === "installing"}
                  onClick={async () => {
                    setState({ kind: "installing", version: state.version });
                    const result = await installUpdate();
                    setState(
                      result.ok
                        ? { kind: "installed", version: result.version }
                        : { kind: "error", message: result.error },
                    );
                  }}
                >
                  Update to {state.version}
                </Components.Button>
              )}
          </>
        )
      }
    >
      {INFLUX_DESKTOP && !INFLUX_DEVELOPMENT && (
        <Components.Switch
          label="Automatically update"
          description="Download and install new Influx versions when Fluxer starts. They load the next time Fluxer restarts."
          value={settings.store.autoUpdate}
          onChange={(value: boolean) => {
            settings.store.autoUpdate = value;
          }}
        />
      )}
      {INFLUX_DESKTOP && state.kind === "installed" && (
        <Components.WarningAlert
          title="Restart required"
          actions={
            <Components.Button small onClick={restartToUpdate}>
              Restart Fluxer
            </Components.Button>
          }
        >
          Influx {state.version} is installed. Restart Fluxer to start using it.
        </Components.WarningAlert>
      )}
    </Components.SettingsSection>
  );
}
