import {
  DynamoDBClient,
  GetItemCommand,
  QueryCommand,
  type AttributeValue,
} from '@aws-sdk/client-dynamodb';
import { buildKey } from './hash';
import { decodeDataField } from './data-decoder';
import type { DynamoSearch } from './search-parser';

const client = new DynamoDBClient({});

const GAME_DATA_TABLE = 'GameData';
const AUTH_MAIN_TABLE = 'AuthMain';
const AUTH_CREDENTIALS_TABLE = 'AuthCredentials';
const AUTH_SIGNING_KEYS_TABLE = 'AuthSigningKeys';

export interface LookupResult {
  table: string;
  pk: string;
  entityType: string;
  found: boolean;
  attributes?: Record<string, string>;
  decodedData?: unknown;
  items?: Array<{ pk: string; attributes: Record<string, string>; decodedData?: unknown }>;
}

/**
 * Convert DynamoDB attribute map to simple string map for display.
 * Binary `data` field is excluded (decoded separately).
 */
function flattenAttributes(item: Record<string, AttributeValue>): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, val] of Object.entries(item)) {
    if (key === 'data') continue; // decoded separately
    if (val.S !== undefined) result[key] = val.S;
    else if (val.N !== undefined) result[key] = val.N;
    else if (val.BOOL !== undefined) result[key] = String(val.BOOL);
    else if (val.NULL) result[key] = 'null';
    else if (val.B !== undefined) result[key] = `<binary ${val.B.length} bytes>`;
    else result[key] = JSON.stringify(val);
  }
  return result;
}

function tryDecodeItem(item: Record<string, AttributeValue>): unknown | undefined {
  const dataAttr = item.data;
  if (!dataAttr?.B) return undefined;
  const ce = item.ce?.S;
  try {
    return decodeDataField(dataAttr.B as Uint8Array, ce);
  } catch {
    return '<decode error>';
  }
}

async function getItem(table: string, pk: string, entityType: string): Promise<LookupResult> {
  const resp = await client.send(
    new GetItemCommand({
      TableName: table,
      Key: { PK: { S: pk } },
    }),
  );

  if (!resp.Item) {
    return { table, pk, entityType, found: false };
  }

  return {
    table,
    pk,
    entityType,
    found: true,
    attributes: flattenAttributes(resp.Item),
    decodedData: tryDecodeItem(resp.Item),
  };
}

async function queryGsi1(
  table: string,
  gsi1Pk: string,
  entityType: string,
): Promise<LookupResult> {
  const resp = await client.send(
    new QueryCommand({
      TableName: table,
      IndexName: 'gsi1',
      KeyConditionExpression: 'gsi1Pk = :pk',
      ExpressionAttributeValues: { ':pk': { S: gsi1Pk } },
      Limit: 50,
    }),
  );

  const items = resp.Items ?? [];
  if (items.length === 0) {
    return { table, pk: `GSI1: ${gsi1Pk}`, entityType, found: false };
  }

  // GSI1 is KEYS_ONLY — fetch full items
  const fullItems: LookupResult['items'] = [];
  for (const item of items) {
    const pk = item.PK?.S ?? 'unknown';
    const full = await client.send(
      new GetItemCommand({ TableName: table, Key: { PK: { S: pk } } }),
    );
    if (full.Item) {
      fullItems.push({
        pk,
        attributes: flattenAttributes(full.Item),
        decodedData: tryDecodeItem(full.Item),
      });
    }
  }

  return {
    table,
    pk: `GSI1: ${gsi1Pk}`,
    entityType,
    found: true,
    items: fullItems,
  };
}

export async function executeDynamoLookup(search: DynamoSearch): Promise<LookupResult> {
  switch (search.type) {
    case 'player': {
      const pk = await buildKey('player', search.playerId);
      return getItem(GAME_DATA_TABLE, pk, 'PlayerData');
    }
    case 'city': {
      const pk = await buildKey('city', `${search.playerId}/${search.cityId}`);
      return getItem(GAME_DATA_TABLE, pk, 'CityData');
    }
    case 'buildings': {
      const pk = await buildKey('buildings', `${search.playerId}/${search.cityId}`);
      return getItem(GAME_DATA_TABLE, pk, 'CityBuildingsData');
    }
    case 'resources': {
      const pk = await buildKey('resources', `${search.playerId}/${search.cityId}`);
      return getItem(GAME_DATA_TABLE, pk, 'ResourceInventoryData');
    }
    case 'troops': {
      const pk = await buildKey('troops', `${search.playerId}/${search.cityId}`);
      return getItem(GAME_DATA_TABLE, pk, 'TroopInventoryData');
    }
    case 'research': {
      const pk = await buildKey('research', `${search.playerId}/${search.cityId}/${search.track}`);
      return getItem(GAME_DATA_TABLE, pk, 'ResearchProgressData');
    }
    case 'aiConfig': {
      const pk = await buildKey('ai-config', search.playerId);
      return getItem(GAME_DATA_TABLE, pk, 'AiConfigData');
    }
    case 'notifications': {
      const pk = await buildKey('notify-prefs', search.playerId);
      return getItem(GAME_DATA_TABLE, pk, 'NotificationPreferencesData');
    }
    case 'gameDef': {
      const pk = await buildKey('game-def', `${search.domain}/${search.typeId}`);
      return getItem(GAME_DATA_TABLE, pk, 'GameDefinition');
    }
    case 'world': {
      const pk = await buildKey('world', search.worldId);
      return getItem(GAME_DATA_TABLE, pk, 'WorldData');
    }
    case 'worldMap': {
      const pk = await buildKey('world-map', search.worldId);
      return getItem(GAME_DATA_TABLE, pk, 'WorldMapData');
    }
    case 'worldMapChunk': {
      const pk = await buildKey('world-map-chunk', `${search.worldId}/${search.chunkX},${search.chunkY}`);
      return getItem(GAME_DATA_TABLE, pk, 'MapChunkData');
    }
    case 'cityMap': {
      const pk = await buildKey('city-map', search.cityId);
      return getItem(GAME_DATA_TABLE, pk, 'CityMapData');
    }
    case 'cityMapChunk': {
      const pk = await buildKey('city-map-chunk', `${search.cityId}/${search.chunkX},${search.chunkY}`);
      return getItem(GAME_DATA_TABLE, pk, 'MapChunkData');
    }
    case 'playerCities': {
      const gsi1Pk = `player-cities/${search.playerId}`;
      return queryGsi1(GAME_DATA_TABLE, gsi1Pk, 'CityData (via GSI1)');
    }
    case 'email': {
      const pk = await buildKey('email', search.email);
      return getItem(AUTH_MAIN_TABLE, pk, 'EmailLookupData');
    }
    case 'playerCred': {
      const pk = await buildKey('player-cred', search.playerId);
      return getItem(AUTH_CREDENTIALS_TABLE, pk, 'PlayerCredentialsData');
    }
    case 'signingKeys': {
      return queryGsi1(AUTH_SIGNING_KEYS_TABLE, 'signing-keys', 'SigningKeyData (via GSI1)');
    }
    case 'raw': {
      return getItem(search.table, search.pk, 'Raw Lookup');
    }
  }
}
