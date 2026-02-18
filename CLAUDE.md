# WorldsOfTheNextRealm.Dashboard

Operational dashboard — CloudWatch custom widget Lambda using Preact TSX, deployed via CDK.

## Build Commands

```bash
# Lambda typecheck
cd lambda && npm ci && npx tsc --noEmit

# CDK synth (beta)
cd cdk && npm ci && npx cdk synth -c env=beta

# CDK synth (prod)
cd cdk && npm ci && npx cdk synth -c env=prod
```

## Structure

- `lambda/` — Dashboard Lambda (Preact TSX, esbuild-bundled by CDK)
- `cdk/` — CDK deployment app (single DashboardStack)

## Key Patterns

- Lambda entry is `lambda/src/index.tsx` — `NodejsFunction` handles esbuild bundling
- Widgets are async TSX components selected by `widgetContext.params.widget`
- Valkey client uses `iovalkey` with TLS, module-level singleton with lazy connect
- VPC and Valkey endpoint imported via `Fn.importValue` from Infra stacks
