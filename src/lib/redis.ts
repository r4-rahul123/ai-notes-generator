import Redis from "ioredis";

const redisUrl = process.env.REDIS_URL || "redis://127.0.0.1:6380";

const globalForRedis = globalThis as typeof globalThis & {
  redis?: Redis;
};

function createRedisClient() {
  const client = new Redis(redisUrl, {
    maxRetriesPerRequest: null,
    lazyConnect: true,
    retryStrategy: (times) => Math.min(times * 1000, 30000),
  });

  client.on("error", (err) => {
    console.warn("Redis connection error:", err.message);
  });

  return client;
}

export const redis = globalForRedis.redis ?? createRedisClient();

if (process.env.NODE_ENV !== "production") {
  globalForRedis.redis = redis;
}

/**
 * Fast, side-effect-free reachability check for Redis. Uses a one-shot client
 * with no retries so local environments without Docker/Redis fall back fast.
 */
export async function probeRedis(timeoutMs = 1000): Promise<boolean> {
  const probe = new Redis(redisUrl, {
    lazyConnect: true,
    connectTimeout: timeoutMs,
    maxRetriesPerRequest: 0,
    retryStrategy: () => null,
  });
  probe.on("error", () => {});

  try {
    await Promise.race([
      (async () => {
        await probe.connect();
        await probe.ping();
      })(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("Redis probe timed out")), timeoutMs)
      ),
    ]);
    return true;
  } catch {
    return false;
  } finally {
    probe.disconnect();
  }
}

/**
 * Ensures the shared Redis client can reach Redis without queuing hung PING
 * commands onto the shared maxRetriesPerRequest:null connection during outages.
 */
export async function ensureRedisConnected(timeoutMs = 2500): Promise<void> {
  const reachable = await probeRedis(timeoutMs);
  if (!reachable) {
    throw new Error(
      "Redis queue is unreachable. Start Docker Redis on port 6380 and run 'npm run worker', or configure an active REDIS_URL."
    );
  }

  if (redis.status === "ready") return;

  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(
        new Error(
          "Redis queue is unreachable. Start Docker Redis on port 6380 and run 'npm run worker', or configure an active REDIS_URL."
        )
      );
    }, timeoutMs);

    const onReady = () => {
      cleanup();
      resolve();
    };

    const onError = (err: Error) => {
      cleanup();
      reject(err);
    };

    const cleanup = () => {
      clearTimeout(timer);
      redis.off("ready", onReady);
      redis.off("error", onError);
    };

    redis.once("ready", onReady);
    redis.once("error", onError);

    if (redis.status === "wait") {
      redis.connect().catch((err: unknown) => {
        cleanup();
        reject(err instanceof Error ? err : new Error("Failed to connect to Redis"));
      });
    }
  });
}
