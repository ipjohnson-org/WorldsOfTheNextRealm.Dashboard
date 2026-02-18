export function OverviewWidget(): preact.JSX.Element {
  const env = process.env.ENVIRONMENT ?? 'unknown';
  const now = new Date().toISOString();

  return (
    <div style="font-family: Amazon Ember, Arial, sans-serif; padding: 16px;">
      <h2 style="margin: 0 0 12px 0;">Worlds of the Next Realm — Dashboard</h2>
      <table style="border-collapse: collapse; width: 100%;">
        <tbody>
          <tr>
            <td style="padding: 6px 12px; font-weight: bold;">Environment</td>
            <td style="padding: 6px 12px;">{env}</td>
          </tr>
          <tr>
            <td style="padding: 6px 12px; font-weight: bold;">Rendered At</td>
            <td style="padding: 6px 12px;">{now}</td>
          </tr>
          <tr>
            <td style="padding: 6px 12px; font-weight: bold;">Region</td>
            <td style="padding: 6px 12px;">{process.env.AWS_REGION ?? 'unknown'}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
