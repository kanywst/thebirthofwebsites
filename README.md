<img src="public/logo.svg" alt="" width="150" align="right">

# The Birth of Websites

[![CI](https://github.com/kanywst/thebirthofwebsites/actions/workflows/deploy.yml/badge.svg)](https://github.com/kanywst/thebirthofwebsites/actions/workflows/deploy.yml)

The Birth of Websites is a timeline of IT history in about 370 cards, from Nokia in 1865 to the AI models of 2026. It covers companies, web services, programming languages, operating systems and security incidents in more than 40 countries and regions, in English and Japanese.

**[Open the timeline](https://kanywst.github.io/thebirthofwebsites/)**

[<img src="public/og/site.png" alt="Preview of The Birth of Websites" width="600">](https://kanywst.github.io/thebirthofwebsites/)

You can enter your birth year to see which services are younger than you ([1995](https://kanywst.github.io/thebirthofwebsites/born/1995/), for example), visit the [graveyard](https://kanywst.github.io/thebirthofwebsites/graveyard/) of services that shut down, filter by category, region, country or decade, and link to any single card, such as [GitHub](https://kanywst.github.io/thebirthofwebsites/c/github/).

## Data

Every card is an entry in [`info.json`](./info.json). Found a wrong date or a missing service? [Open an issue](https://github.com/kanywst/thebirthofwebsites/issues), ideally with a link to a source.

A card's country is where the thing was made, not where its owner is based today. Dates that can only be confirmed to the month or year are written that way (`2015-08`, `1995`).

## Develop

Needs Node 22.18+ and pnpm 11.

```sh
pnpm install
pnpm dev
```

| Command          | What it does                                |
| ---------------- | ------------------------------------------- |
| `pnpm build`     | Type-check and build into `./dist`          |
| `pnpm preview`   | Serve `./dist`                              |
| `pnpm lint`      | Biome check (`pnpm lint:fix` applies fixes) |
| `pnpm typecheck` | `vue-tsc`                                   |
| `pnpm test`      | Vitest                                      |

## License

[MIT](./LICENSE) © kanywst. Logos and trademarks belong to their owners.
