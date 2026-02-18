import { executeValkeyLookup, type ValkeyResult } from '../lib/valkey-lookup';
import { parseValkeySearch } from '../lib/search-parser';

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

function tryPrettyPrint(value: string): string {
  try {
    return JSON.stringify(JSON.parse(value), null, 2);
  } catch {
    return value;
  }
}

function formatTtl(ttl: number): string {
  if (ttl === -1) return 'no expiry';
  if (ttl === -2) return 'key does not exist';
  if (ttl < 60) return `${ttl}s`;
  if (ttl < 3600) return `${Math.floor(ttl / 60)}m ${ttl % 60}s`;
  return `${Math.floor(ttl / 3600)}h ${Math.floor((ttl % 3600) / 60)}m`;
}

function formatScore(score: string): string {
  const num = Number(score);
  if (num > 1_000_000_000_000) {
    // Likely epoch milliseconds
    return `${score} (${new Date(num).toISOString()})`;
  }
  return score;
}

function renderHashValue(value: Record<string, string>): preact.JSX.Element {
  return (
    <table>
      <thead>
        <tr><th>Field</th><th>Value</th></tr>
      </thead>
      <tbody>
        {Object.entries(value).map(([k, v]) => (
          <tr key={k}>
            <td style="font-weight: bold; white-space: nowrap;">{k}</td>
            <td><pre style="margin: 0; background: none; padding: 0;">{tryPrettyPrint(v)}</pre></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function renderSortedSetValue(value: Array<{ member: string; score: string }>): preact.JSX.Element {
  return (
    <table>
      <thead>
        <tr><th>#</th><th>Score</th><th>Member</th></tr>
      </thead>
      <tbody>
        {value.map((item, i) => (
          <tr key={i}>
            <td>{i + 1}</td>
            <td style="white-space: nowrap;">{formatScore(item.score)}</td>
            <td><pre style="margin: 0; background: none; padding: 0;">{tryPrettyPrint(item.member)}</pre></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function renderListValue(value: string[]): preact.JSX.Element {
  return (
    <table>
      <thead>
        <tr><th>#</th><th>Value</th></tr>
      </thead>
      <tbody>
        {value.map((item, i) => (
          <tr key={i}>
            <td>{i}</td>
            <td><pre style="margin: 0; background: none; padding: 0;">{tryPrettyPrint(item)}</pre></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function renderScanResults(items: NonNullable<ValkeyResult['items']>): preact.JSX.Element {
  return (
    <table>
      <thead>
        <tr><th>Key</th><th>Type</th><th>TTL</th></tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr key={item.key}>
            <td>{item.key}</td>
            <td>{item.type}</td>
            <td>{formatTtl(item.ttl)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function renderResult(result: ValkeyResult): preact.JSX.Element {
  if (!result.found) {
    return (
      <div class="not-found">
        Not found — Key: <code>{result.key}</code>
      </div>
    );
  }

  // SCAN results
  if (result.items) {
    return (
      <div>
        <div class="meta">
          {result.key} | {result.items.length} key(s) found
        </div>
        {renderScanResults(result.items)}
      </div>
    );
  }

  // Single key result
  const value = result.value;
  let valueElement: preact.JSX.Element;

  if (result.keyType === 'hash' && typeof value === 'object' && value !== null && !Array.isArray(value)) {
    valueElement = renderHashValue(value as Record<string, string>);
  } else if (Array.isArray(value) && value.length > 0 && typeof value[0] === 'object' && 'member' in value[0]) {
    valueElement = renderSortedSetValue(value as Array<{ member: string; score: string }>);
  } else if (Array.isArray(value)) {
    valueElement = renderListValue(value as string[]);
  } else {
    valueElement = <pre>{tryPrettyPrint(String(value))}</pre>;
  }

  return (
    <div>
      <div class="meta">
        Key: <code>{result.key}</code> | Type: {result.keyType} | TTL: {formatTtl(result.ttl)}
      </div>
      {valueElement}
    </div>
  );
}

function renderHelp(): preact.JSX.Element {
  return (
    <div class="help">
      <h3 style="margin: 12px 0 8px 0;">Search Examples</h3>
      <table>
        <tbody>
          <tr><td><code>simQueue: 0</code></td><td>Simulation queue shard 0 (sorted set)</td></tr>
          <tr><td><code>action: player_abc and actionId: act_789</code></td><td>Action state (hash)</td></tr>
          <tr><td><code>cityActions: player_abc and city: city_01</code></td><td>City action queue (sorted set)</td></tr>
          <tr><td><code>notifications: player_abc</code></td><td>Player notifications (sorted set)</td></tr>
          <tr><td><code>notifyMeta: player_abc</code></td><td>Notification metadata (hash)</td></tr>
          <tr><td><code>deadLetter: 0</code></td><td>Dead letter queue shard 0</td></tr>
          <tr><td><code>keys: action:player_abc:*</code></td><td>Scan keys by pattern</td></tr>
          <tr><td><code>raw: my-custom-key</code></td><td>Direct key lookup</td></tr>
        </tbody>
      </table>
    </div>
  );
}

export async function ValkeyLookupWidget(
  search: string,
  functionArn: string,
): Promise<string> {
  let resultHtml: preact.JSX.Element;

  if (!search) {
    resultHtml = renderHelp();
  } else {
    try {
      const parsed = parseValkeySearch(search);
      const result = await executeValkeyLookup(parsed);
      resultHtml = renderResult(result);
    } catch (err) {
      resultHtml = <div class="error">{String(err)}</div>;
    }
  }

  const { render } = await import('preact-render-to-string');
  const resultsStr = render(resultHtml);

  return `${STYLE}
<div class="lookup-container">
  <h2>Valkey Key Lookup</h2>
  <form>
    <table style="border: none; margin-bottom: 8px;">
      <tr style="border: none;">
        <td style="border: none; padding: 4px; white-space: nowrap; font-weight: bold;">Search:</td>
        <td style="border: none; padding: 4px; width: 100%;">
          <input name="search" value="${escapeHtml(search)}" style="width: 100%; padding: 6px; font-size: 14px;" placeholder="action: player_abc and actionId: act_789">
        </td>
        <td style="border: none; padding: 4px;">
          <a class="btn btn-primary">Execute</a>
          <cwdb-action action="call" endpoint="${functionArn}" display="widget">{ "widget": "valkey-lookup" }</cwdb-action>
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
