import { App, Environment } from 'aws-cdk-lib';

export const PIPELINE_ACCOUNT = '931846072529';
export const BETA_ACCOUNT = '044617623742';
export const PROD_ACCOUNT = '290817091623';
export const DEPLOY_REGION = 'us-east-1';
export const GITHUB_ORG = 'ipjohnson-org';

export interface EnvConfig {
  readonly env: Environment;
  readonly prefix: string;
  readonly isProd: boolean;
}

const environments: Record<string, EnvConfig> = {
  beta: {
    env: { account: BETA_ACCOUNT, region: DEPLOY_REGION },
    prefix: 'WotnrBeta',
    isProd: false,
  },
  prod: {
    env: { account: PROD_ACCOUNT, region: DEPLOY_REGION },
    prefix: 'WotnrProd',
    isProd: true,
  },
};

export function resolveEnvironment(app: App): EnvConfig {
  const envName = app.node.tryGetContext('env');
  if (!envName) {
    throw new Error(
      'Missing required context: -c env=beta|prod. ' +
      'Usage: npx cdk synth -c env=beta',
    );
  }
  const config = environments[envName];
  if (!config) {
    throw new Error(
      `Unknown environment "${envName}". Valid values: ${Object.keys(environments).join(', ')}`,
    );
  }
  return config;
}
