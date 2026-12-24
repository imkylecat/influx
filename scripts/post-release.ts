import { readFileSync } from "node:fs";
import path from "node:path";

import { changelogSection, toEmbedMarkdown } from "../src/shared/changelog";

const webhookUrl = process.env.FLUXER_WEBHOOK_URL;
const version = process.argv[2]?.replace(/^v/, "");
const releaseUrl = process.argv[3];

if (!webhookUrl) {
  console.log("FLUXER_WEBHOOK_URL isn't set; not posting the release to Fluxer.");
  process.exit(0);
}
if (!version || !releaseUrl) {
  console.error("Usage: bun scripts/post-release.ts <version> <release url>");
  process.exit(1);
}

const response = await fetch(webhookUrl, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    embeds: [
      {
        title: `Influx ${version}`,
        url: releaseUrl,
        color: 0x7b5cff,
        description: toEmbedMarkdown(
          changelogSection(
            readFileSync(path.join(import.meta.dir, "..", "CHANGELOG.md"), "utf8"),
            version,
          ) ?? "See the release for details.",
          4096,
          releaseUrl,
        ),
      },
    ],
    allowed_mentions: { parse: [] },
  }),
});

if (!response.ok) {
  console.error(`Fluxer returned ${response.status}: ${await response.text()}`);
  process.exit(1);
}
console.log(`Posted Influx ${version} to Fluxer.`);
