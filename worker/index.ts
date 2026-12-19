import { openapi } from "@elysiajs/openapi";
import { env } from "cloudflare:workers";
import { Elysia, t } from "elysia";
import { CloudflareAdapter } from "elysia/adapter/cloudflare-worker";

import { version } from "../package.json";

export default new Elysia({ adapter: CloudflareAdapter })
  .use(
    openapi({
      documentation: {
        info: { title: "Influx", version },
      },
    }),
  )
  .post(
    "/v1/analytics",
    ({ body, status }) => {
      env.ANALYTICS.writeDataPoint({
        blobs: [body.influxVersion, body.fluxerVersion, body.platform, body.operatingSystem],
        doubles: [1],
        indexes: [body.platform],
      });

      return status(204);
    },
    {
      async beforeHandle({ headers, status }) {
        const { success } = await env.RATE_LIMITER.limit({
          key: headers["cf-connecting-ip"] ?? "",
        });

        if (!success) return status(429);
      },
      parse: "json",
      body: t.Object({
        influxVersion: t.String({ pattern: "^\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}$" }),
        fluxerVersion: t.String({ pattern: "^[\\w.+-]{1,64}$" }),
        platform: t.UnionEnum(["desktop", "extension"]),
        operatingSystem: t.UnionEnum(["windows", "macos", "linux", "other"]),
      }),
    },
  )
  .compile();
