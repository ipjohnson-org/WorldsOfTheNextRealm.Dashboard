import { xxhash128 } from 'hash-wasm';

/**
 * Build a DynamoDB key matching C#'s DataKeyBuilder.BuildKey.
 *
 * C# does: XxHash128.Hash(UTF8.GetBytes(variablePath)) → Convert.ToHexString → lowercase
 * hash-wasm's xxhash128() returns a 32-char lowercase hex string (seed defaults to 0).
 *
 * Note: If lookups return "not found", the byte-order of the hex representation may
 * differ from .NET's Convert.ToHexString. In that case, the 16-byte hash needs
 * endian-swapping of its two 64-bit halves.
 */
export async function buildKey(prefix: string, variablePath: string): Promise<string> {
  const hex = await xxhash128(variablePath);
  return `${prefix}/${hex}`;
}
