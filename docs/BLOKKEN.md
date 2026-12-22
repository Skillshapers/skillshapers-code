# Blokken vergeleken met Scratch, mBlock en MakeCode

Scratch is de maat: namen, volgorde en kleurtinten komen daarvandaan. De Nederlandse teksten komen uit het pakket `scratch-l10n` (6.2.29, december 2026). mBlock bouwt voort op Scratch en volgt dezelfde indeling. MakeCode deelt anders in, zie de tweede kolom.

## Categorieën

| Skillshapers Code, Scratch, mBlock | In MakeCode voor de micro:bit |
| --- | --- |
| Beweging | bestaat niet |
| Uiterlijken | Basis en Led |
| Geluid | Muziek |
| Gebeurtenissen | Basis (bij opstarten) en Invoer (wanneer knop) |
| Besturen | Lussen, en 'als' onder Logisch |
| Waarnemen | Invoer |
| Functies | Rekenen en Logisch |
| Variabelen, met lijsten | Variabelen, lijsten onder Geavanceerd |
| Mijn blokken | Functies (Geavanceerd) |
| Pen (uitbreiding in Scratch) | bestaat niet |
| Eigen categorie van de kit, bovenaan | uitbreiding |

Let op: 'Functies' betekent in Scratch rekenen en vergelijken, en in MakeCode zelfgemaakte blokken.

## Waarnemen in detail

| Scratch en mBlock | Vrij programmeren | Kits |
| --- | --- | --- |
| raak ik (muisaanwijzer, rand)? | ja | nee, geen sprite |
| raak ik kleur? / raakt kleur kleur? | nee, nog niet | nee |
| afstand tot muisaanwijzer | ja | Barge Bot: afstand (cm) |
| vraag en wacht, antwoord | ja | nee, Pico heeft geen toetsenbord |
| toets ingedrukt? | ja | nee |
| muis ingedrukt?, muis x, muis y | ja | nee |
| zet sleepbaar op | nee, nog niet | nee |
| volume (microfoon) | nee, bewust: geen microfoon op een site voor kinderen | alleen met een geluidssensor |
| klok, zet klok op 0 | ja | ja |
| (x-positie) van (sprite) | nee, er is één schip | nee |
| huidige (jaar, uur, ...) | ja | nee, Pico weet de tijd niet |
| dagen sinds 2000 | nee | nee |
| gebruikersnaam | nee, bewust: geen accounts | nee |

mBlock voegt voor de CyberPi blokken toe voor joystick, knoppen, licht en geluid. Bij ons horen zulke blokken bij de kit die de sensor heeft.

## Wat verder nog ontbreekt

| Blok | Waarom |
| --- | --- |
| wanneer toets ingedrukt en signalen, bij kits | Alleen in Vrij programmeren op het niveau Blokken. Zie besluit 5 in ARCHITECTUUR.md |
| wanneer op deze sprite wordt geklikt | Nog niet gemaakt |
| klonen, meerdere sprites, uiterlijken, achtergronden | Er is één schip en één speelveld |
| denk, kleureffecten, lagen | Weinig waarde met één schip |
| stop alle | Op de Pico start het programma dan meteen opnieuw |
| toon en verberg variabele | Gebruik voorlopig 'schrijf in het logboek' |

## Bewuste verschillen

- Kleuren zijn donkerder dan in Scratch, zodat witte tekst leesbaar is.
- 'wanneer op Start wordt geklikt' in plaats van de groene vlag, omdat onze knop Start heet.
- 'schrijf in het logboek', 'stop deze herhaling' en 'waar' zijn extra. Ze horen bij Python en bij het meten met kits.
