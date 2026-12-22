# Architectuur

## In één oogopslag

    blokken ──► Python ──┬──► simulator in de browser
    (Blockly)   (leesbaar) └──► Raspberry Pi Pico via USB (MicroPython)

    plugin = plugin.json (blokken, pinnen, opdrachten) + stuurbestand.py + scene.svg

Python is de spil. De simulator en de Pico voeren **dezelfde** gegenereerde code en **hetzelfde** stuurbestand uit. Daardoor klopt wat een leerling op het scherm ziet met wat de kit doet, en is de stap naar Python geen nieuwe omgeving maar een andere weergave.

## Besluiten

### 1. Blockly, niet de Scratch-editor
Blockly heeft een ingebouwde vertaling naar Python en een Apache-2.0-licentie. De Scratch-editor voert blokken uit in een eigen virtuele machine, zonder Python, en heeft een AGPL-licentie. Met de Zelos-weergave ziet Blockly er voor kinderen vertrouwd uit.

### 2. Een plugin is data, geen programma
`plugin.json` bevat geen JavaScript. Dat maakt plugins veilig om te delen, makkelijk te genereren met Claude en automatisch te controleren. Kan iets niet in het formaat? Breid dan het formaat uit voor alle kits, en maak geen uitzondering voor één kit.

### 3. Hardwarekennis zit in het stuurbestand
De leerling ziet `kas.pomp(2)`. Frequenties, ijking en veiligheid zitten in `slimme_kas.py`. Regels voor veiligheid horen dáár, niet in het blok, omdat een leerling op niveau 3 de functie zelf aanroept.

### 4. Alles blijft in de browser
Projecten staan in `localStorage` of in een bestand dat de leerling zelf bewaart. Zonder persoonsgegevens is er veel minder te regelen met scholen en ouders. Accounts zijn een bewuste, latere keuze.

### 5. Scripts tegelijk alleen in de browser, en alleen op het niveau Blokken
Toetsen en signalen ('wanneer spatiebalk is ingedrukt', 'zend signaal') zijn er in Vrij programmeren op het niveau Blokken. De kits hebben één startblok: tegelijk lopende scripts vragen op de Pico om `asyncio`, en dat maakt de Python onleesbaar voor beginners.
Opent een leerling zo'n project op een hoger niveau, dan blijft het werken: elk script is een functie, aangemeld met `bij_toets` of `bij_signaal`. Net als in Scratch start een toets een script alleen als het niet al loopt, en begint een signaal het script opnieuw. Het programma loopt door tot Stop. De uitvoering zit in `src/runtime/sim.ts`.

### 6. Van blokken naar Python, niet terug
Getypte Python wordt niet terugvertaald naar blokken. Dat kan alleen voor een klein deel van Python en geeft verwarring. De blokken blijven bewaard; de leerling kan altijd opnieuw beginnen vanuit de blokken.

### 7. Skulpt als simulator
Skulpt kan een programma midden in een lus pauzeren en stoppen zonder speciale serverinstellingen. Het zit achter één functie, `runSim`. De tests draaien alle code daarnaast in echte MicroPython, zodat verschillen opvallen.

## Slimme Kas, leerbord v2: wat de printplaat voorschrijft

Uitgelezen uit de productiebestanden (KiCad, 30 november 2026).

| Aansluiting | Gaat naar | Gevolg voor de software |
| --- | --- | --- |
| Pico-pinnen op de jumperheader | GP14, 15, 16, 17, 26, 27 | De leerling kiest zelf de draad, dus de pin is een instelling |
| SENSOR (G, 3V3, S) | SENSOR-UIT, via R6 | Analoog meten kan alleen op GP26 of GP27 |
| POMP | MOSFET Q2, gate via POMP-IN met weerstand naar massa | Pomp staat uit zolang de Pico opstart |
| LICHT | MOSFET Q1, gate via LICHT-IN | Eén kleur, dimbaar met PWM. Geen losse leds of kleuren |
| SERVO | SERVO-IN via R7 | 50 Hz, niet samen met het licht op GP14+15, GP16+17 of GP26+27 |
| KLIMAAT (I2C) | vast op GP4 (SDA) en GP5 (SCL) | Klaar voor een klimaatsensor, nog geen blokken |
| +5V IN | pomp, licht, servo en via D1 de Pico | Alleen USB geeft de pomp, het licht en de servo géén stroom |

## Barge Bot: aandachtspunten voor de printplaat

De plugin gebruikt voorlopige pinnen: TRIG GP2, ECHO GP3, groen GP10, rood GP11, roer GP16, motor GP18.

- Een HC-SR04 op 5V geeft 5V terug op ECHO. De Pico kan 3,3V hebben. Zet een spanningsdeler op ECHO of kies een 3,3V-versie.
- Zet roer (servo, 50 Hz) en motor (hoge frequentie) niet op pinnen in hetzelfde PWM-blok. GP16 en GP18 is goed, GP16 en GP17 niet.
- Een motor heeft een eigen driver nodig. Reserveer twee pinnen als het schip ook achteruit moet kunnen.
- Geef de motor en de servo eigen voeding naast de Pico, met een condensator, zoals op het kasbord.
- Laat GP4 en GP5 vrij voor I2C, net als op het kasbord.
