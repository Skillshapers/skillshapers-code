# Skillshapers Code

Leeromgeving waarin kinderen van 8 tot 12 jaar leren programmeren met onze STEM-kits: van blokken, via blokken met Python ernaast, naar zelf Python typen. Draait volledig in de browser. Geen account, geen server, geen cookies.

## Starten

Nodig: Node 22 of nieuwer.

    npm install
    npm run dev        # open het adres dat verschijnt in Chrome of Edge
    npm run check      # alle tests en een productiebouw; draait ook bij elke pull request

## Hoe het in elkaar zit

| Map | Wat |
| --- | --- |
| `plugins/` | Eén map per kit: `plugin.json`, een Python-stuurbestand en `scene.svg` |
| `schema/` | De regels waar elke `plugin.json` aan moet voldoen |
| `src/blocks/` | Algemene blokken en de vertaling naar Python |
| `src/runtime/` | Simulator en verbinding met de Pico |
| `src/ui/` | Het scherm |
| `tests/` | Controleert elke plugin vanzelf, ook in echte MicroPython |

Lees verder in [docs/ARCHITECTUUR.md](docs/ARCHITECTUUR.md), [docs/BLOKKEN.md](docs/BLOKKEN.md) en [docs/ROADMAP.md](docs/ROADMAP.md).

## Een plugin maken

Open deze map in Claude Code en vraag bijvoorbeeld: *"Maak een plugin voor de mini remote desk."* Claude gebruikt dan de instructies in `.claude/skills/maak-plugin/`. Testen zonder te programmeren kan ook: open de site, kies **Kies een kit**, dan **Voor makers: eigen plugin testen**.

## Online zetten

`.github/workflows/deploy.yml` publiceert de hoofdbranch naar GitHub Pages.

1. Zet in GitHub bij Settings, Pages, de bron op **GitHub Actions**.
2. Vul daar als custom domain `code.skillshapers.nl` in en zet HTTPS aan.
3. Maak bij je domeinbeheerder een CNAME-record: `code` naar `<github-naam>.github.io`.

HTTPS is verplicht: zonder HTTPS geeft de browser geen toegang tot USB.

## Licentie

Apache-2.0. Naam en logo van Skillshapers vallen hier niet onder, zie [NOTICE](NOTICE).
