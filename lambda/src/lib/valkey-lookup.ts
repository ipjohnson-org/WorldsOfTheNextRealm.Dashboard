import Valkey from 'iovalkey';
import type { ValkeySearch } from './search-parser';

let client: Valkey | undefined;

function getClient(): Valkey {
  if (!client) {
    const endpoint = process.env.VALKEY_ENDPOINT;
    if (!endpoint) {
      throw new Error('VALKEY_ENDPOINT environment variable is not set');
    }
    const [host, port] = endpoint.split(':');
    client = new Valkey({
      host,
      port: parseInt(port, 10) || 6379,
      tls: {},
      lazyConnect: true,
    });
  }
  return client;
}

export interface ValkeyResult {
  key: string;
  keyType: string;
  ttl: number;
  found: boolean;
  value?: unknown;
  items?: Array<{ key: string; type: string; ttl: number }>;
}

async function lookupKey(key: string): Promise<ValkeyResult> {
  const valkey = getClient();
  await valkey.connect();

  const keyType = await valkey.type(key);
  if (keyType === 'none') {
    return { key, keyType, ttl: -2, found: false };
  }

  const ttl = await valkey.ttl(key);
  let value: unknown;

  switch (keyType) {
    case 'string':
      value = await valkey.get(key);
      break;
    case 'hash':
      value = await valkey.hgetall(key);
      break;
    case 'list':
      value = await valkey.lrange(key, 0, 99);
      break;
    case 'set':
      value = await valkey.smembers(key);
      break;
    case 'zset': {
      const zMembers = await valkey.zrevrange(key, 0, 49);
      const withScores: Array<{ member: string; score: string }> = [];
      for (const m of zMembers) {
        const score = await valkey.zscore(key, m);
        withScores.push({ member: m, score: score ?? '0' });
      }
      value = withScores;
      break;
    }
    default:
      value = `<unsupported type: ${keyType}>`;
  }

  return { key, keyType, ttl, found: true, value };
}

async function lookupSortedSet(key: string, label: string): Promise<ValkeyResult> {
  const valkey = getClient();
  await valkey.connect();

  const keyType = await valkey.type(key);
  if (keyType === 'none') {
    return { key, keyType, ttl: -2, found: false };
  }

  const ttl = await valkey.ttl(key);
  const members = await valkey.zrevrange(key, 0, 49);
  const withScores: Array<{ member: string; score: string }> = [];
  for (const m of members) {
    const score = await valkey.zscore(key, m);
    withScores.push({ member: m, score: score ?? '0' });
  }

  return { key, keyType: label, ttl, found: true, value: withScores };
}

async function scanKeys(pattern: string): Promise<ValkeyResult> {
  const valkey = getClient();
  await valkey.connect();

  const keys: string[] = [];
  let cursor = 0;

  do {
    const [nextCursor, batch] = await valkey.scan(cursor, 'MATCH', pattern, 'COUNT', '100');
    cursor = Number(nextCursor);
    keys.push(...batch);
    if (keys.length >= 100) break;
  } while (cursor !== 0);

  const items: ValkeyResult['items'] = [];
  for (const k of keys.slice(0, 100)) {
    const t = await valkey.type(k);
    const ttl = await valkey.ttl(k);
    items.push({ key: k, type: t, ttl });
  }

  return {
    key: `SCAN ${pattern}`,
    keyType: 'scan',
    ttl: -1,
    found: items.length > 0,
    items,
  };
}

export async function executeValkeyLookup(search: ValkeySearch): Promise<ValkeyResult> {
  switch (search.type) {
    case 'simQueue': {
      return lookupSortedSet(`sim-queue:${search.shardId}`, 'Simulation Queue');
    }
    case 'action': {
      return lookupKey(`action:${search.playerId}:${search.actionId}`);
    }
    case 'cityActions': {
      return lookupSortedSet(
        `city-actions:${search.playerId}:${search.cityId}`,
        'City Actions Queue',
      );
    }
    case 'notifications': {
      return lookupSortedSet(`notify:${search.playerId}`, 'Notifications');
    }
    case 'notifyMeta': {
      return lookupKey(`notify-meta:${search.playerId}`);
    }
    case 'deadLetter': {
      return lookupSortedSet(`sim-dead-letter:${search.shardId}`, 'Dead Letter Queue');
    }
    case 'keys': {
      return scanKeys(search.pattern);
    }
    case 'raw': {
      return lookupKey(search.key);
    }
  }
}
