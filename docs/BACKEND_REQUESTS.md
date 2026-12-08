# Backend requests

Changes the clients needed from the `awez-eh` API: what, why, and the backend PR that made it.

| # | What | Why | Backend PR |
| --- | --- | --- | --- |
| 1 | Every operation in the OpenAPI file has a unique `operationId` (named by method and path, e.g. `postAuthGoogle`) | Scribe named operations by their titles; six titles repeat, and `openapi-typescript` refuses such a file, so `pnpm api:generate` could not run | [awez-eh#36](https://github.com/AbdulrahmanMasoud/awez-eh/pull/36), merged (`9eda896`) |
| 2 | The browsing endpoints' `@response` examples carry every field their resources send: `is_favorite`; the account to block or report (`advertiser.id`, `user_id`, `owner_id`, `seller.id`); a craftsman's `badges`, `avatar` and `price_to`; `distance_m` on the nearest order; a place's `cover`, `photos`, category `parent`, and item and offer photos | The generated types come from those examples; without them the screens could not read the fields (task 003) | [awez-eh#37](https://github.com/AbdulrahmanMasoud/awez-eh/pull/37), merged (`c0c650b`) |
| 3 | Mark the fields the API can send as `null` as nullable in the OpenAPI file (`description`, `logo`, `cover`, `address_note`, avatars, …) | The generated types say they are always there; the screens guard them anyway (DECISIONS 46) | Not made: a wide docs change across the resources, not a small one. **Review** |
