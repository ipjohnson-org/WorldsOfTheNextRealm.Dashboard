import { gunzipSync } from 'zlib';

/**
 * Decode a DynamoDB item's `data` field.
 * The data is stored as binary (Uint8Array), optionally gzip-compressed, containing JSON.
 */
export function decodeDataField(data: Uint8Array, contentEncoding?: string): unknown {
  let bytes: Buffer;

  if (contentEncoding === 'gzip') {
    bytes = gunzipSync(Buffer.from(data));
  } else {
    bytes = Buffer.from(data);
  }

  const json = bytes.toString('utf-8');
  return JSON.parse(json);
}
