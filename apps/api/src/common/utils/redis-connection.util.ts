import { ConfigService } from '@nestjs/config';

/**
 * Returns plain connection options (rather than an ioredis instance) so BullMQ
 * constructs the client with its own bundled ioredis version - avoids type/version
 * clashes when the app's ioredis and bullmq's nested ioredis diverge.
 */
export function createBullConnection(config: ConfigService) {
  const url = new URL(config.get<string>('redis.url')!);
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    password: url.password || undefined,
    maxRetriesPerRequest: null as null,
  };
}
