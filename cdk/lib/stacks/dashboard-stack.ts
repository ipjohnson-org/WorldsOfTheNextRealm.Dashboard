import * as path from 'path';
import { Duration, Fn, Stack, StackProps } from 'aws-cdk-lib';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import { Construct } from 'constructs';

export interface DashboardStackProps extends StackProps {
  readonly prefix: string;
}

export class DashboardStack extends Stack {
  constructor(scope: Construct, id: string, props: DashboardStackProps) {
    super(scope, id, props);

    const { prefix } = props;

    // Import VPC
    const vpcId = Fn.importValue(`${prefix}-Vpc-VpcId`);
    const privateSubnetIds = Fn.split(',', Fn.importValue(`${prefix}-Vpc-PrivateSubnetIds`));

    const vpc = ec2.Vpc.fromVpcAttributes(this, 'Vpc', {
      vpcId,
      availabilityZones: ['us-east-1a', 'us-east-1b'],
      privateSubnetIds: [Fn.select(0, privateSubnetIds), Fn.select(1, privateSubnetIds)],
    });

    // Import Valkey endpoint
    const valkeyEndpoint = Fn.importValue(`${prefix}-DataStore-ValkeyEndpoint`);

    // Security group: restrict egress to Valkey (6379) and HTTPS (443)
    const sg = new ec2.SecurityGroup(this, 'LambdaSG', {
      vpc,
      description: 'Dashboard Lambda security group',
      allowAllOutbound: false,
    });
    sg.addEgressRule(ec2.Peer.anyIpv4(), ec2.Port.tcp(6379), 'Valkey');
    sg.addEgressRule(ec2.Peer.anyIpv4(), ec2.Port.tcp(443), 'HTTPS (DynamoDB via gateway endpoint)');

    // Lambda function
    const repoRoot = path.join(__dirname, '..', '..', '..');
    const fn = new NodejsFunction(this, 'DashboardFn', {
      entry: path.join(repoRoot, 'lambda', 'src', 'index.tsx'),
      handler: 'handler',
      runtime: lambda.Runtime.NODEJS_20_X,
      memorySize: 256,
      timeout: Duration.seconds(30),
      vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      securityGroups: [sg],
      environment: {
        ENVIRONMENT: prefix,
        VALKEY_ENDPOINT: valkeyEndpoint,
      },
      projectRoot: repoRoot,
      depsLockFilePath: path.join(repoRoot, 'lambda', 'package-lock.json'),
      bundling: {
        minify: true,
        sourceMap: true,
      },
    });

    // DynamoDB read access to all tables + GSI indexes
    const tableNames = ['GameData', 'AuthMain', 'AuthCredentials', 'AuthSigningKeys'];
    fn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: [
          'dynamodb:DescribeTable',
          'dynamodb:GetItem',
          'dynamodb:Query',
          'dynamodb:Scan',
        ],
        resources: tableNames.flatMap((t) => [
          `arn:aws:dynamodb:${this.region}:${this.account}:table/${t}`,
          `arn:aws:dynamodb:${this.region}:${this.account}:table/${t}/index/*`,
        ]),
      }),
    );

    // Operational Overview Dashboard
    new cloudwatch.Dashboard(this, 'Dashboard', {
      dashboardName: `${prefix}-OperationalDashboard`,
      widgets: [
        [
          new cloudwatch.CustomWidget({
            functionArn: fn.functionArn,
            title: 'Overview',
            params: { widget: 'overview' },
            width: 24,
            height: 4,
          }),
        ],
        [
          new cloudwatch.CustomWidget({
            functionArn: fn.functionArn,
            title: 'DynamoDB Tables',
            params: { widget: 'dynamo' },
            width: 12,
            height: 8,
          }),
          new cloudwatch.CustomWidget({
            functionArn: fn.functionArn,
            title: 'Valkey Cache',
            params: { widget: 'valkey' },
            width: 12,
            height: 8,
          }),
        ],
      ],
    });

    // DynamoDB Record Lookup Dashboard
    new cloudwatch.Dashboard(this, 'DynamoLookupDashboard', {
      dashboardName: `${prefix}-DynamoDB-Lookup`,
      widgets: [
        [
          new cloudwatch.CustomWidget({
            functionArn: fn.functionArn,
            title: 'DynamoDB Record Lookup',
            params: { widget: 'dynamo-lookup' },
            width: 24,
            height: 12,
          }),
        ],
      ],
    });

    // Valkey Key Lookup Dashboard
    new cloudwatch.Dashboard(this, 'ValkeyLookupDashboard', {
      dashboardName: `${prefix}-Valkey-Lookup`,
      widgets: [
        [
          new cloudwatch.CustomWidget({
            functionArn: fn.functionArn,
            title: 'Valkey Key Lookup',
            params: { widget: 'valkey-lookup' },
            width: 24,
            height: 12,
          }),
        ],
      ],
    });
  }
}
