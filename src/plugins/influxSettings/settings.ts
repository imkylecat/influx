import { definePluginSettings } from "@api/Settings";

export const settings = definePluginSettings({
  autoUpdate: {
    type: "boolean",
    description: "Download and install new Influx versions automatically when Fluxer starts.",
    default: true,
    hidden: true,
  },
  analytics: {
    type: "boolean",
    description: "Send anonymous usage statistics once a day.",
    default: true,
    hidden: true,
  },
  analyticsLastSent: {
    type: "string",
    description: "The day anonymous usage statistics were last sent.",
    default: "",
    hidden: true,
  },
  pluginFilter: {
    type: "string",
    description: "Which plugins the Plugins tab shows.",
    default: "all",
    hidden: true,
  },
});
