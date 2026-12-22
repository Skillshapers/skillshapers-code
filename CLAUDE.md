# Skillshapers Code

Browseromgeving waarin kinderen (8-12) kits programmeren: blokken, dan blokken naast Python, dan Python. Lees `docs/ARCHITECTUUR.md` voor je iets aan de opzet verandert.

## Opdrachten
- `npm run dev`, `npm test`, `npm run check` (tests en bouw; moet slagen voor elke pull request)

## Regels
- Een kit is data in `plugins/<id>/`. Zet nooit kitspecifieke code in `src/`. Past iets niet in het formaat, breid dan het schema uit voor alle kits en leg dat uit in de pull request.
- De simulator en de Pico draaien dezelfde Python. Gebruik in stuurbestanden alleen `machine` en `time`, en alleen wat `src/sim-python/machine.py` nabootst.
- Gegenereerde Python moet een kind van 11 kunnen lezen. Geen hulpfuncties, geen slimmigheden.
- Alles wat stroom, water of beweging schakelt, begrens je in het stuurbestand en gaat uit in een `finally`.
- Geen accounts, tracking, externe lettertypen of verzoeken naar andere servers. Dit is een site voor kinderen.
- Verzin nooit pinnen. Lees ze uit het schema of de printplaat, of vraag ernaar.

## Taal en stijl
- Blokken en categorieën volgen Scratch, zie `docs/BLOKKEN.md`. Wijk alleen af als daar een reden bij staat.
- Teksten op het scherm: Nederlands, "je", korte zinnen, geen jargon, geen uitroeptekens, geen emoji. Een fout zegt wat er mis is en wat je nu doet.
- Codenamen Engels; functienamen die een leerling ziet Nederlands (`kas.bodemvocht()`).
- Kleuren en maten staan in `src/ui/styles.css` en komen uit het Skillshapers-designsysteem. Knoppen minstens 44 px hoog, contrast minstens 4,5:1, kleur nooit als enige signaal. Geen cartoonfiguren.
