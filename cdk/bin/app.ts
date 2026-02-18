#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { resolveEnvironment } from '../lib/config';
import { DashboardStack } from '../lib/stacks/dashboard-stack';

const app = new cdk.App();
const config = resolveEnvironment(app);

new DashboardStack(app, `${config.prefix}-Dashboard`, {
  env: config.env,
  prefix: config.prefix,
});
