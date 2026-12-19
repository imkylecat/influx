declare module "cloudflare:workers" {
  export const env: {
    ANALYTICS: {
      writeDataPoint(point: { blobs?: string[]; doubles?: number[]; indexes?: string[] }): void;
    };
    RATE_LIMITER: {
      limit(options: { key: string }): Promise<{ success: boolean }>;
    };
  };
}
