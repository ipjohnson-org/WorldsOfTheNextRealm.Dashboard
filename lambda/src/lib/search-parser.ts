/**
 * Parsed search result for DynamoDB lookups.
 */
export type DynamoSearch =
  | { type: 'player'; playerId: string }
  | { type: 'city'; playerId: string; cityId: string }
  | { type: 'buildings'; playerId: string; cityId: string }
  | { type: 'resources'; playerId: string; cityId: string }
  | { type: 'troops'; playerId: string; cityId: string }
  | { type: 'research'; playerId: string; cityId: string; track: string }
  | { type: 'aiConfig'; playerId: string }
  | { type: 'notifications'; playerId: string }
  | { type: 'gameDef'; domain: string; typeId: string }
  | { type: 'world'; worldId: string }
  | { type: 'worldMap'; worldId: string }
  | { type: 'worldMapChunk'; worldId: string; chunkX: string; chunkY: string }
  | { type: 'cityMap'; cityId: string }
  | { type: 'cityMapChunk'; cityId: string; chunkX: string; chunkY: string }
  | { type: 'playerCities'; playerId: string }
  | { type: 'email'; email: string }
  | { type: 'playerCred'; playerId: string }
  | { type: 'signingKeys' }
  | { type: 'raw'; table: string; pk: string };

/**
 * Parsed search result for Valkey lookups.
 */
export type ValkeySearch =
  | { type: 'simQueue'; shardId: string }
  | { type: 'action'; playerId: string; actionId: string }
  | { type: 'cityActions'; playerId: string; cityId: string }
  | { type: 'notifications'; playerId: string }
  | { type: 'notifyMeta'; playerId: string }
  | { type: 'deadLetter'; shardId: string }
  | { type: 'keys'; pattern: string }
  | { type: 'raw'; key: string };

/**
 * Parse a key:value segment, returning [key, value] or [keyword, ''] for bare keywords.
 */
function parseSegment(segment: string): [string, string] {
  const colonIdx = segment.indexOf(':');
  if (colonIdx === -1) {
    return [segment.trim().toLowerCase(), ''];
  }
  const key = segment.slice(0, colonIdx).trim().toLowerCase();
  const value = segment.slice(colonIdx + 1).trim();
  return [key, value];
}

/**
 * Split search string on " and " and build a map of key→value pairs plus bare keywords.
 */
function parseSegments(search: string): { fields: Record<string, string>; keywords: string[] } {
  const parts = search.split(/\s+and\s+/i);
  const fields: Record<string, string> = {};
  const keywords: string[] = [];

  for (const part of parts) {
    const [key, value] = parseSegment(part);
    if (value) {
      fields[key] = value;
    } else {
      keywords.push(key);
    }
  }

  return { fields, keywords };
}

export function parseDynamoSearch(search: string): DynamoSearch {
  const trimmed = search.trim();
  if (!trimmed) {
    throw new Error('Empty search string');
  }

  const { fields, keywords } = parseSegments(trimmed);

  // Raw PK lookup: "raw: GameData pk: player/abc123..."
  if (fields.raw || fields.table) {
    const table = fields.raw || fields.table;
    const pk = fields.pk;
    if (!pk) throw new Error('Raw lookup requires pk: <value>');
    return { type: 'raw', table, pk };
  }

  // Email lookup
  if (fields.email) {
    return { type: 'email', email: fields.email };
  }

  // Game definition
  if (fields.gamedef) {
    const typeId = fields.type;
    if (!typeId) throw new Error('gameDef requires type: <typeId>');
    return { type: 'gameDef', domain: fields.gamedef, typeId };
  }

  // Signing keys
  if (keywords.includes('signingkeys')) {
    return { type: 'signingKeys' };
  }

  // World entities
  if (fields.worldmapchunk) {
    const chunk = fields.chunk;
    if (!chunk) throw new Error('worldMapChunk requires chunk: <x>,<y>');
    const [cx, cy] = chunk.split(',');
    return { type: 'worldMapChunk', worldId: fields.worldmapchunk, chunkX: cx.trim(), chunkY: cy.trim() };
  }
  if (fields.worldmap) {
    return { type: 'worldMap', worldId: fields.worldmap };
  }
  if (fields.world) {
    return { type: 'world', worldId: fields.world };
  }

  // City map
  if (fields.citymapchunk) {
    const chunk = fields.chunk;
    if (!chunk) throw new Error('cityMapChunk requires chunk: <x>,<y>');
    const [cx, cy] = chunk.split(',');
    return { type: 'cityMapChunk', cityId: fields.citymapchunk, chunkX: cx.trim(), chunkY: cy.trim() };
  }
  if (fields.citymap) {
    return { type: 'cityMap', cityId: fields.citymap };
  }

  // Player-based lookups
  if (fields.playerid) {
    const playerId = fields.playerid;

    // Player + city compound lookups
    if (fields.city) {
      const cityId = fields.city;

      if (keywords.includes('resources')) return { type: 'resources', playerId, cityId };
      if (keywords.includes('buildings')) return { type: 'buildings', playerId, cityId };
      if (keywords.includes('troops')) return { type: 'troops', playerId, cityId };
      if (fields.research) return { type: 'research', playerId, cityId, track: fields.research };
      if (keywords.includes('research')) throw new Error('research requires track — use research: <track>');

      return { type: 'city', playerId, cityId };
    }

    if (keywords.includes('aiconfig')) return { type: 'aiConfig', playerId };
    if (keywords.includes('notifications')) return { type: 'notifications', playerId };
    if (keywords.includes('cities')) return { type: 'playerCities', playerId };
    if (keywords.includes('cred') || keywords.includes('credentials')) return { type: 'playerCred', playerId };

    return { type: 'player', playerId };
  }

  throw new Error(
    'Unrecognized search. Examples:\n' +
    '  playerId: <id>\n' +
    '  playerId: <id> and city: <id> and resources\n' +
    '  playerId: <id> and city: <id> and buildings\n' +
    '  playerId: <id> and cities\n' +
    '  world: <worldId>\n' +
    '  gameDef: <domain> and type: <typeId>\n' +
    '  email: <email>\n' +
    '  signingKeys\n' +
    '  raw: <tableName> and pk: <pk>',
  );
}

export function parseValkeySearch(search: string): ValkeySearch {
  const trimmed = search.trim();
  if (!trimmed) {
    throw new Error('Empty search string');
  }

  const { fields, keywords } = parseSegments(trimmed);

  // Raw key lookup
  if (fields.raw || fields.key) {
    return { type: 'raw', key: fields.raw || fields.key };
  }

  // Keys pattern search
  if (fields.keys) {
    return { type: 'keys', pattern: fields.keys };
  }

  // Sim queue
  if (fields.simqueue) {
    return { type: 'simQueue', shardId: fields.simqueue };
  }

  // Action state
  if (fields.action) {
    const actionId = fields.actionid;
    if (!actionId) throw new Error('action requires actionId: <id>');
    return { type: 'action', playerId: fields.action, actionId };
  }

  // City actions
  if (fields.cityactions) {
    const cityId = fields.city;
    if (!cityId) throw new Error('cityActions requires city: <id>');
    return { type: 'cityActions', playerId: fields.cityactions, cityId };
  }

  // Notifications
  if (fields.notifications) {
    return { type: 'notifications', playerId: fields.notifications };
  }
  if (fields.notifymeta) {
    return { type: 'notifyMeta', playerId: fields.notifymeta };
  }

  // Dead letter queue
  if (fields.deadletter) {
    return { type: 'deadLetter', shardId: fields.deadletter };
  }

  throw new Error(
    'Unrecognized search. Examples:\n' +
    '  simQueue: <shardId>\n' +
    '  action: <playerId> and actionId: <id>\n' +
    '  cityActions: <playerId> and city: <cityId>\n' +
    '  notifications: <playerId>\n' +
    '  notifyMeta: <playerId>\n' +
    '  deadLetter: <shardId>\n' +
    '  keys: <pattern>\n' +
    '  raw: <key>',
  );
}
