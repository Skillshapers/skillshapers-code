"""Het speelveld op het scherm. Werkt alleen in de browser, niet op de Pico.

De blokken volgen Scratch: het midden is 0, 0. Richting 90 is naar rechts en 0 is omhoog.
"""
import _veld


class Schip:
    def __init__(self):
        self._antwoord = ""
        _veld.reset()

    # Beweging
    def neem_stappen(self, aantal):
        _veld.stappen(aantal)

    def draai_rechts(self, graden):
        _veld.draai(graden)

    def draai_links(self, graden):
        _veld.draai(-graden)

    def ga_naar(self, x, y):
        _veld.ga_naar(x, y)

    def ga_naar_plek(self, plek):
        """Plek is 'willekeurig' of 'muis'."""
        _veld.ga_naar_plek(plek)

    def schuif_naar(self, seconden, x, y):
        _veld.schuif(seconden, x, y)

    def richt_naar(self, graden):
        _veld.richt(graden)

    def richt_naar_muis(self):
        _veld.richt_naar_muis()

    def verander_x(self, stappen):
        _veld.ga_naar(_veld.x() + stappen, _veld.y())

    def maak_x(self, x):
        _veld.ga_naar(x, _veld.y())

    def verander_y(self, stappen):
        _veld.ga_naar(_veld.x(), _veld.y() + stappen)

    def maak_y(self, y):
        _veld.ga_naar(_veld.x(), y)

    def keer_om_aan_de_rand(self):
        _veld.keer_om()

    def x(self):
        return round(_veld.x())

    def y(self):
        return round(_veld.y())

    def richting(self):
        return round(_veld.richting())

    # Uiterlijken
    def zeg(self, tekst, seconden=None):
        """Laat tekst zien. Met seconden erbij verdwijnt de tekst vanzelf."""
        _veld.zeg(str(tekst), seconden)

    def verander_grootte(self, procent):
        _veld.maak_grootte(_veld.grootte() + procent)

    def maak_grootte(self, procent):
        _veld.maak_grootte(procent)

    def grootte(self):
        return _veld.grootte()

    def verschijn(self):
        _veld.zichtbaar(True)

    def verdwijn(self):
        _veld.zichtbaar(False)

    # Geluid
    def start_geluid(self, naam, wacht=False):
        """Naam is 'hoorn', 'bel' of 'piep'."""
        _veld.geluid(naam, wacht)

    def speel_toon(self, hertz, seconden):
        _veld.toon(hertz, seconden)

    def stop_geluiden(self):
        _veld.stop_geluiden()

    def verander_volume(self, procent):
        _veld.maak_volume(_veld.volume() + procent)

    def maak_volume(self, procent):
        _veld.maak_volume(procent)

    def volume(self):
        return _veld.volume()

    # Waarnemen
    def raak_ik(self, wat):
        """Wat is 'rand' of 'muis'."""
        return _veld.raakt(wat)

    def afstand_tot_muis(self):
        return round(_veld.afstand_tot_muis())

    def vraag(self, tekst):
        """Stelt een vraag en wacht op het antwoord."""
        antwoord = _veld.vraag(str(tekst))
        try:
            antwoord = float(antwoord)
            if antwoord == int(antwoord):
                antwoord = int(antwoord)
        except ValueError:
            pass
        self._antwoord = antwoord

    def antwoord(self):
        """Het laatste antwoord. Een getal is een getal, de rest is tekst."""
        return self._antwoord

    def toets(self, naam):
        return _veld.toets(naam)

    def muis_ingedrukt(self):
        return _veld.muis_ingedrukt()

    def muis_x(self):
        return round(_veld.muis_x())

    def muis_y(self):
        return round(_veld.muis_y())

    def huidige(self, wat):
        """Wat is 'jaar', 'maand', 'datum', 'dag', 'uur', 'minuut' of 'seconde'."""
        return _veld.huidige(wat)

    # Pen
    def pen(self, neer):
        _veld.pen(neer)

    def wis_alles(self):
        _veld.wis()

    def maak_penkleur(self, naam):
        _veld.penkleur(naam)

    def verander_pendikte(self, dikte):
        _veld.maak_pendikte(_veld.pendikte() + dikte)

    def maak_pendikte(self, dikte):
        _veld.maak_pendikte(dikte)
