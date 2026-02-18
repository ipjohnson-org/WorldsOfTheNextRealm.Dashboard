export interface CloudWatchDashboardEvent {
  widgetContext?: {
    dashboardName?: string;
    widgetId?: string;
    accountId?: string;
    params?: Record<string, string>;
    forms?: {
      all?: Record<string, string>;
    };
  };
}
