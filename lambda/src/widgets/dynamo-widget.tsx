import { getTableStats, type TableStats } from '../lib/dynamo-client';

const TABLE_NAMES = ['GameData', 'AuthMain', 'AuthCredentials', 'AuthSigningKeys'];

export async function DynamoWidget(): Promise<preact.JSX.Element> {
  const results: Array<{ name: string; stats?: TableStats; error?: string }> = [];

  for (const name of TABLE_NAMES) {
    try {
      const stats = await getTableStats(name);
      results.push({ name, stats });
    } catch (err) {
      results.push({ name, error: String(err) });
    }
  }

  return (
    <div style="font-family: Amazon Ember, Arial, sans-serif; padding: 16px;">
      <h2 style="margin: 0 0 12px 0;">DynamoDB Tables</h2>
      <table style="border-collapse: collapse; width: 100%;">
        <thead>
          <tr style="background: #232f3e; color: #fff;">
            <th style="padding: 8px 12px; text-align: left;">Table</th>
            <th style="padding: 8px 12px; text-align: left;">Status</th>
            <th style="padding: 8px 12px; text-align: right;">Items</th>
            <th style="padding: 8px 12px; text-align: right;">Size (bytes)</th>
          </tr>
        </thead>
        <tbody>
          {results.map((r) => (
            <tr key={r.name} style="border-bottom: 1px solid #ddd;">
              <td style="padding: 6px 12px;">{r.name}</td>
              {r.error ? (
                <td colSpan={3} style="padding: 6px 12px; color: red;">
                  {r.error}
                </td>
              ) : (
                <>
                  <td style="padding: 6px 12px;">{r.stats!.status}</td>
                  <td style="padding: 6px 12px; text-align: right;">
                    {r.stats!.itemCount.toLocaleString()}
                  </td>
                  <td style="padding: 6px 12px; text-align: right;">
                    {r.stats!.sizeBytes.toLocaleString()}
                  </td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
