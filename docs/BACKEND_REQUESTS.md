# Backend requests

Changes the clients needed from the `awez-eh` API: what, why, and the backend PR that made it.

| # | What | Why | Backend PR |
| --- | --- | --- | --- |
| 1 | Every operation in the OpenAPI file has a unique `operationId` (named by method and path, e.g. `postAuthGoogle`) | Scribe named operations by their titles; six titles repeat, and `openapi-typescript` refuses such a file, so `pnpm api:generate` could not run | [awez-eh#36](https://github.com/AbdulrahmanMasoud/awez-eh/pull/36), merged (`9eda896`) |
