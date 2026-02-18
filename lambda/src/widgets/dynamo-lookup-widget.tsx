import { parseDynamoSearch } from '../lib/search-parser';
import { executeDynamoLookup, type LookupResult } from '../lib/dynamo-lookup';

const STYLE = `
<style>
  .lookup-container { font-family: Amazon Ember, Arial, sans-serif; padding: 16px; }
  .lookup-container h2 { margin: 0 0 12px 0; }
  .lookup-container table { border-collapse: collapse; width: 100%; }
  .lookup-container th { background: #232f3e; color: #fff; padding: 8px 12px; text-align: left; }
  .lookup-container td { padding: 6px 12px; border-bottom: 1px solid #ddd; vertical-align: top; }
  .lookup-container .meta { color: #666; font-size: 0.9em; margin: 8px 0; }
  .lookup-container .error { color: red; padding: 8px; border: 1px solid red; border-radius: 4px; }
  .lookup-container .not-found { color: #b45309; padding: 8px; border: 1px solid #b45309; border-radius: 4px; }
  .lookup-container pre { background: #f5f5f5; padding: 12px; border-radius: 4px; overflow-x: auto; max-height: 400px; font-size: 0.85em; white-space: pre-wrap; word-break: break-all; }
  .lookup-container .help { color: #666; font-size: 0.9em; }
  .lookup-container .help code { background: #f0f0f0; padding: 2px 4px; border-radius: 2px; }
</style>`;

function renderAttributes(attrs: Record<string, string>): preact.JSX.Element {
  return (
    <table>
      <thead>
        <tr>
          <th>Attribute</th>
          <th>Value</th>
        </tr>
      </thead>
      <tbody>
        {Object.entries(attrs).map(([k, v]) => (
          <tr key={k}>
            <td style="font-weight: bold; white-space: nowrap;">{k}</td>
            <td>{v}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function renderDecodedData(data: unknown): preact.JSX.Element {
  return (
    <div>
      <h3 style="margin: 12px 0 8px 0;">Decoded Data</h3>
      <pre>{JSON.stringify(data, null, 2)}</pre>
    </div>
  );
}

function renderResult(result: LookupResult): preact.JSX.Element {
  if (!result.found) {
    return (
      <div class="not-found">
        Not found — Table: {result.table} | PK: <code>{result.pk}</code> | Type: {result.entityType}
      </div>
    );
  }

  // Multi-item result (GSI1 query)
  if (result.items) {
    return (
      <div>
        <div class="meta">
          Table: {result.table} | Query: <code>{result.pk}</code> | Type: {result.entityType} | {result.items.length} item(s)
        </div>
        {result.items.map((item, i) => (
          <div key={i} style="margin: 12px 0; border: 1px solid #ddd; border-radius: 4px; padding: 8px;">
            <div style="font-weight: bold; margin-bottom: 4px;">PK: {item.pk}</div>
            {renderAttributes(item.attributes)}
            {item.decodedData && renderDecodedData(item.decodedData)}
          </div>
        ))}
      </div>
    );
  }

  // Single item result
  return (
    <div>
      <div class="meta">
        Table: {result.table} | PK: <code>{result.pk}</code> | Type: {result.entityType}
      </div>
      {result.attributes && renderAttributes(result.attributes)}
      {result.decodedData && renderDecodedData(result.decodedData)}
    </div>
  );
}

function renderHelp(): preact.JSX.Element {
  return (
    <div class="help">
      <h3 style="margin: 12px 0 8px 0;">Search Examples</h3>
      <table>
        <tbody>
          <tr><td><code>playerId: abc123</code></td><td>Player record</td></tr>
          <tr><td><code>playerId: abc123 and city: city_01</code></td><td>City record</td></tr>
          <tr><td><code>playerId: abc123 and city: city_01 and resources</code></td><td>Resource inventory</td></tr>
          <tr><td><code>playerId: abc123 and city: city_01 and buildings</code></td><td>City buildings</td></tr>
          <tr><td><code>playerId: abc123 and city: city_01 and troops</code></td><td>Troop inventory</td></tr>
          <tr><td><code>playerId: abc123 and city: city_01 and research: combat</code></td><td>Research progress</td></tr>
          <tr><td><code>playerId: abc123 and aiConfig</code></td><td>AI configuration</td></tr>
          <tr><td><code>playerId: abc123 and cities</code></td><td>All cities (GSI1 query)</td></tr>
          <tr><td><code>world: world_01</code></td><td>World record</td></tr>
          <tr><td><code>gameDef: units and type: infantry</code></td><td>Game definition</td></tr>
          <tr><td><code>email: user@example.com</code></td><td>Email lookup (AuthMain)</td></tr>
          <tr><td><code>signingKeys</code></td><td>All signing keys</td></tr>
          <tr><td><code>raw: GameData and pk: player/abc123...</code></td><td>Raw PK lookup</td></tr>
        </tbody>
      </table>
    </div>
  );
}

export async function DynamoLookupWidget(
  search: string,
  functionArn: string,
): Promise<string> {
  let resultHtml: preact.JSX.Element;

  if (!search) {
    resultHtml = renderHelp();
  } else {
    try {
      const parsed = parseDynamoSearch(search);
      const result = await executeDynamoLookup(parsed);
      resultHtml = renderResult(result);
    } catch (err) {
      resultHtml = <div class="error">{String(err)}</div>;
    }
  }

  // Return raw HTML string — form + cwdb-action + results
  // Using string concatenation because cwdb-action is a custom element not in JSX
  const { render } = await import('preact-render-to-string');
  const resultsStr = render(resultHtml);

  return `${STYLE}
<div class="lookup-container">
  <h2>DynamoDB Record Lookup</h2>
  <form>
    <table style="border: none; margin-bottom: 8px;">
      <tr style="border: none;">
        <td style="border: none; padding: 4px; white-space: nowrap; font-weight: bold;">Search:</td>
        <td style="border: none; padding: 4px; width: 100%;">
          <input name="search" value="${escapeHtml(search)}" style="width: 100%; padding: 6px; font-size: 14px;" placeholder="playerId: abc123 and city: city_01 and resources">
        </td>
        <td style="border: none; padding: 4px;">
          <a class="btn btn-primary">Query</a>
          <cwdb-action action="call" endpoint="${functionArn}" display="widget">{ "widget": "dynamo-lookup" }</cwdb-action>
        </td>
      </tr>
    </table>
  </form>
  ${resultsStr}
</div>`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
