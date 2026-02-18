import { getValkeyStatus, type ValkeyStatus } from '../lib/valkey-client';

export async function ValkeyWidget(): Promise<preact.JSX.Element> {
  let status: ValkeyStatus | undefined;
  let error: string | undefined;

  try {
    status = await getValkeyStatus();
  } catch (err) {
    error = String(err);
  }

  return (
    <div style="font-family: Amazon Ember, Arial, sans-serif; padding: 16px;">
      <h2 style="margin: 0 0 12px 0;">Valkey Cache</h2>
      {error ? (
        <div style="color: red; padding: 8px; border: 1px solid red; border-radius: 4px;">
          Connection failed: {error}
        </div>
      ) : (
        <table style="border-collapse: collapse; width: 100%;">
          <tbody>
            <tr>
              <td style="padding: 6px 12px; font-weight: bold;">Endpoint</td>
              <td style="padding: 6px 12px;">{status!.endpoint}</td>
            </tr>
            <tr>
              <td style="padding: 6px 12px; font-weight: bold;">Connected</td>
              <td style="padding: 6px 12px; color: green;">Yes</td>
            </tr>
            <tr>
              <td style="padding: 6px 12px; font-weight: bold;">DB Size (keys)</td>
              <td style="padding: 6px 12px;">{status!.dbSize.toLocaleString()}</td>
            </tr>
          </tbody>
        </table>
      )}
    </div>
  );
}
