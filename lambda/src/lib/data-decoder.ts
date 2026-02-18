import { gunzipSync } from 'zlib';

/**
 * Decode a DynamoDB item's `data` field.
 *
 * The C# DataStore stores data as: JSON → [optional gzip] → base64 → String (S) attribute.
 * So we reverse: base64 decode → [optional gunzip] → JSON parse.
 */
export function decodeDataField(base64Data: string, contentEncoding?: string): unknown {
  const raw = Buffer.from(base64Data, 'base64');

  let bytes: Buffer;
  if (contentEncoding === 'gzip') {
    bytes = gunzipSync(raw);
  } else {
    bytes = raw;
  }

  const json = bytes.toString('utf-8');
  return JSON.parse(json);
}
