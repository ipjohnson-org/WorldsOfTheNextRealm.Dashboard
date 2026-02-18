# WorldsOfTheNextRealm.Dashboard

Operational dashboard for WorldsOfTheNextRealm. Deploys a CloudWatch custom widget Lambda that renders HTML via Preact TSX, showing DynamoDB table stats and Valkey cache status.

## Architecture

- **Lambda** (`lambda/`) — Node.js 20, Preact TSX, deployed in VPC private subnets
- **CDK** (`cdk/`) — Single `DashboardStack` with Lambda + CloudWatch Dashboard
- **CI/CD** — GitHub Actions: synth (matrix beta/prod) -> deploy-beta -> deploy-prod

## Prerequisites

- Node.js 20+
- AWS CDK CLI (`npm install -g aws-cdk` or use `npx cdk`)
- AWS credentials configured via OIDC (CI) or local profile

## Development

```bash
# Install dependencies
cd lambda && npm install
cd ../cdk && npm install

# Typecheck Lambda
cd lambda && npx tsc --noEmit

# Synthesize CDK (beta)
cd cdk && npx cdk synth -c env=beta
```
