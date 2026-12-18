# Contributing to Kapri

Follow the [local setup](README.md#run-locally). Use the sample catalog and fictional customer details when reproducing issues. Include the browser, mode, exact prompt and expected outcome in bug reports. Remove personal details and credentials from screenshots, logs and saved conversations.

Run `npm run typecheck`, `npm test` and `npm run build`. For visible changes, run the [browser walkthrough](scripts/screenshots.mjs) with `npm run screenshots` and review the relevant captures. The script rewrites the six files in `docs/screenshots`.

Keep demo fixtures independent of live services. Add regression cases for changes to budgets, model tools or checkout. Pull requests should describe the shopper’s task, the observed behavior and how the fix was verified.
