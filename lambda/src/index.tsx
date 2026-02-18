import { render } from 'preact-render-to-string';
import type { CloudWatchDashboardEvent } from './types';
import { OverviewWidget } from './widgets/overview-widget';
import { DynamoWidget } from './widgets/dynamo-widget';
import { ValkeyWidget } from './widgets/valkey-widget';

export async function handler(event: CloudWatchDashboardEvent): Promise<string> {
  const widgetContext = event.widgetContext ?? {};
  const params = widgetContext.params ?? {};
  const widget = params.widget ?? 'overview';

  let content: preact.JSX.Element;

  switch (widget) {
    case 'dynamo':
      content = await DynamoWidget();
      break;
    case 'valkey':
      content = await ValkeyWidget();
      break;
    case 'overview':
    default:
      content = OverviewWidget();
      break;
  }

  return render(content);
}
