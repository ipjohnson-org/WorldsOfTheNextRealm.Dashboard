import Valkey from 'iovalkey';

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

export interface ValkeyStatus {
  endpoint: string;
  dbSize: number;
}

export async function getValkeyStatus(): Promise<ValkeyStatus> {
  const valkey = getClient();
  await valkey.connect();
  const dbSize = await valkey.dbsize();

  return {
    endpoint: process.env.VALKEY_ENDPOINT!,
    dbSize,
  };
}
