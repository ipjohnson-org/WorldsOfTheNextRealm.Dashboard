import { render } from 'preact-render-to-string';
import type { Context } from 'aws-lambda';
import type { CloudWatchDashboardEvent } from './types';
import { OverviewWidget } from './widgets/overview-widget';
import { DynamoWidget } from './widgets/dynamo-widget';
import { ValkeyWidget } from './widgets/valkey-widget';
import { DynamoLookupWidget } from './widgets/dynamo-lookup-widget';
import { ValkeyLookupWidget } from './widgets/valkey-lookup-widget';

export async function handler(event: CloudWatchDashboardEvent, context: Context): Promise<string> {
  const widgetContext = event.widgetContext ?? {};
  const params = widgetContext.params ?? {};
  const forms = widgetContext.forms?.all ?? {};
  const widget = params.widget ?? 'overview';

  switch (widget) {
    case 'dynamo':
      return render(await DynamoWidget());

    case 'valkey':
      return render(await ValkeyWidget());

    case 'dynamo-lookup':
      return DynamoLookupWidget(forms.search ?? '', context.invokedFunctionArn);

    case 'valkey-lookup':
      return ValkeyLookupWidget(forms.search ?? '', context.invokedFunctionArn);

    case 'overview':
    default:
      return render(OverviewWidget());
  }
}
