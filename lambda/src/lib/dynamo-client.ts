import { DynamoDBClient, DescribeTableCommand } from '@aws-sdk/client-dynamodb';

const client = new DynamoDBClient({});

export interface TableStats {
  status: string;
  itemCount: number;
  sizeBytes: number;
}

export async function getTableStats(tableName: string): Promise<TableStats> {
  const result = await client.send(new DescribeTableCommand({ TableName: tableName }));
  const table = result.Table!;

  return {
    status: table.TableStatus ?? 'UNKNOWN',
    itemCount: table.ItemCount ?? 0,
    sizeBytes: table.TableSizeBytes ?? 0,
  };
}
