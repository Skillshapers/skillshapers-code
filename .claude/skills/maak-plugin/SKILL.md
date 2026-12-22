---
name: maak-plugin
description: Maakt of wijzigt een kit-plugin voor Skillshapers Code (blokken, pinnen, stuurbestand, simulatie en opdrachten). Gebruik bij elke vraag over een nieuwe kit, sensor, actuator of blok.
---

# Een plugin maken

Resultaat: een map `plugins/<id>/` met drie bestanden. `npm run check` slaagt. Er verandert niets in `src/`.

## 1. Vraag wat je niet weet
Stel deze vragen in één keer. Ga niet verder met verzonnen antwoorden.
1. Welke onderdelen zitten erin, en welk type of artikelnummer?
2. Op welke GP-pin zit elk onderdeel? Vast op de printplaat, of steekt de leerling zelf een draad?
3. Waar komt de stroom vandaan?
4. Wat kan er misgaan als het programma vastloopt (water, warmte, beweging)?
5. Wat moet een leerling na één les kunnen?

Heb je gerber- of KiCad-bestanden, lees de netnamen dan daaruit.

## 2. Schrijf het stuurbestand `<module>.py`
- Eén klasse. Alle pinnen als parameter met een standaardwaarde; optionele onderdelen `=None`.
- Alleen `machine` (`Pin`, `ADC`, `PWM`, `time_pulse_us`) en `time`. Alleen functies die ook in `src/sim-python/machine.py` staan.
- Methodenamen in het Nederlands, werkwoord of ding: `pomp(seconden)`, `afstand()`.
- Begrens elke invoer. Zet pompen, motoren en verwarming uit in een `finally`.
- Voorbeeld: `plugins/slimme-kas/slimme_kas.py`.

## 3. Schrijf `plugin.json`
Het schema is `schema/plugin.schema.json`. Kijk naar `plugins/slimme-kas/plugin.json` als voorbeeld.
- `parts`: elk onderdeel met `kind` en `pins`. Vaste pin: laat `allowed` weg. Analoog meten kan alleen op GP26, 27 en 28.
- Een servo en een `pwm-out` mogen niet in hetzelfde PWM-blok: `(gp >> 1) & 7` moet verschillen.
- `categories`: één met de naam van de kit voor blokken die iets doen, en altijd één met de naam `Waarnemen` voor blokken die meten of kijken. Vaste namen zijn `Beweging`, `Uiterlijken`, `Geluid`, `Waarnemen` en `Pen`: die krijgen vanzelf de kleur en plek uit Scratch. De klok staat al in Waarnemen. Gebruik waar het kan de woorden uit `docs/BLOKKEN.md`.
- `renamed`: hernoem je een blok dat al in gebruik is, zet dan hier de oude en nieuwe naam. Anders gaan bewaarde projecten stuk.
- `blocks`: hooguit 8 per categorie. `text` leest als een gewone zin met `{argument}` erin. `python` is precies één aanroep. `needs` verbergt een blok als het onderdeel uit staat.
- `kind`: `command` doet iets, `value` geeft een getal of tekst, `boolean` geeft waar of onwaar.
- `sim`: geef sensoren een schuif in een eenheid die een kind snapt, met `live` als de aanroep die de echte sensor afleest. `effects` laat de wereld reageren, zoals: de pomp maakt de grond natter.
- `status`: `concept` tot de kit op echte hardware is getest. Alleen een mens zet hem op `klaar`.

## 4. Teken `scene.svg`
Technische productillustratie, `viewBox="0 0 480 300"`, dunne lijnen in `#1F2430`, tekst minstens 14. Geen gezichten of cartoons, geen `<style>`, `<script>`, `<use>` of links.
Onderdelen bewegen mee met attributen:

| Attribuut | Doet |
| --- | --- |
| `data-show="pomp"` | zichtbaar als de waarde groter is dan 0 |
| `data-opacity="licht"` | doorzichtigheid volgt de waarde |
| `data-rotate="roer" data-center="x,y"` | draait mee met een servo |
| `data-shift="afstand" data-shift-from="-168" data-shift-to="0"` | schuift opzij |
| `data-text="sensor"` | toont de waarde met eenheid |
| `data-part="motor"` | verdwijnt als een optioneel onderdeel uit staat |

## 5. Schrijf twee tot vier opdrachten
Van "laat iets gebeuren" naar "reageer op een meting". Koppel ze aan iets uit de echte wereld van de kit. `example` is een compacte lijst blokken: eigen blokken met hun `id`, algemene blokken met hun Blockly-naam (`herhaal_altijd`, `wacht`, `wacht_tot`, `controls_if`, `controls_ifelse`, `controls_repeat_ext`, `logic_compare`, `text_print`). Variabelen gaan via `"fields": {"VAR": "naam"}`.

## 6. Controleer
1. `npm run check`. De tests vinden de map vanzelf en draaien elk blok en elke opdracht in de simulator en in echte MicroPython.
2. `npm run dev`, kies de kit en doorloop elke opdracht op het scherm.
3. Maak een pull request met: wat de kit doet, welke pinnen en waar je die vandaan hebt, en wat een mens nog op echte hardware moet testen.
