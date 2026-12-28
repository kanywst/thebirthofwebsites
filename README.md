<img src="public/logo.svg" alt="" width="140">

# The Birth of Websites

> _When was Google born? What about Python, Nintendo or ChatGPT?_

[![CI](https://github.com/kanywst/thebirthofwebsites/actions/workflows/deploy.yml/badge.svg)](https://github.com/kanywst/thebirthofwebsites/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](./LICENSE)

A timeline of IT history in about 370 cards from more than 40 countries and regions, from telecom makers founded in the 1860s to this year's AI models. It covers companies, web services, programming languages, operating systems and security incidents, from Silicon Valley to Nairobi, São Paulo and Bengaluru, in English and Japanese.

**[Open the timeline →](https://kanywst.github.io/thebirthofwebsites/)**

[<img src="public/og/site.png" alt="Preview of The Birth of Websites" width="600">](https://kanywst.github.io/thebirthofwebsites/)

## What you can do

- **Compare it with your age.** Enter your birth year to see which services are younger than you, for example [1995](https://kanywst.github.io/thebirthofwebsites/born/1995/).
- **Visit the [graveyard](https://kanywst.github.io/thebirthofwebsites/graveyard/).** Services that shut down, and how long each one lived.
- **Search and filter** by category, region, country or decade. The Japanese version also filters by era (元号).
- **Link to any card**, such as [GitHub](https://kanywst.github.io/thebirthofwebsites/c/github/). Each has its own preview image.

## Data

Every card is an entry in [`info.json`](./info.json). Found a wrong date or a missing service? [Open an issue](https://github.com/kanywst/thebirthofwebsites/issues), ideally with a link to a source. Services that changed life in a part of the world this timeline still covers thinly are especially welcome.

A card's country is where the thing was made, not where its owner is based today. Dates that can only be confirmed to the month or year are written that way (`2015-08`, `1995`).

## Develop

Built with Vue 3, Vite and TypeScript. Needs Node 22.18+ and pnpm 11.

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

## History

Started in April 2019 with 50 cards, then rebuilt in 2026.

## License

[MIT](./LICENSE) © kanywst. Logos and trademarks belong to their owners.
