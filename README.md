[![make.fun](https://make.fun/badge/news-image-20261206.svg)](https://make.fun/bounty/news-image-20261206)
[![rank](https://make.fun/badge/news-image-20261206/kornztt/news-image-20261206/rank.svg)](https://make.fun/bounty/news-image-20261206)
[![reward](https://make.fun/badge/news-image-20261206/kornztt/news-image-20261206/reward.svg)](https://make.fun/bounty/news-image-20261206)

# The World Today — Sunday 6 December 2026

A newspaper front page summing up the world news of Sunday 6 December 2026,
drawn by a program. `main.ts` (Node 22, standard library only) draws a
1024x1024 PNG and writes it to `$MAKEFUN_OUTPUT_DIR/entry.png`.

## The day's news

- **United States** — Nidal Hasan, who killed 13 people at Fort Hood in 2009,
  was executed by firing squad, the first US military execution since 1961.
- **Pakistan** — Gunmen stormed Barrick's Reko Diq mine in Balochistan; eight
  hostages were killed and troops killed all seven attackers.
- **China** — A truck fire in the Jikeng tunnel in Fujian killed 26 people.
- **Ukraine** — MI6 chief Blaise Metreweli said over 600,000 Russian troops
  have been killed in Ukraine, with 1.6 million casualties in all.
- **Also today** — the F-16 loss near the Strait of Hormuz is probed as
  possible friendly fire; Trump names Mike Waltz press secretary; Gukesh draws
  game 8 of the World Chess Championship; Greece's tax site is hacked.

Sources: AP, BBC, CNN, Reuters.

## Run

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

The program is deterministic: two runs write byte-identical `entry.png`.

## Entry

Competition: [news-image-20261206](https://make.fun/bounty/news-image-20261206)
on make.fun. License: MIT.
