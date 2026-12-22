"""Slimme Kas - leerbord v2 (Skillshapers). Draait op de Pico en in de simulator."""
from machine import ADC, PWM, Pin
from time import sleep

POMP_MAX = 10  # seconden per keer, zodat een foutje geen overstroming wordt


class SlimmeKas:
    def __init__(self, sensor=26, pomp=14, licht=15, servo=None, droog=5000, nat=45000):
        self._sensor = ADC(Pin(sensor))
        self._pomp = Pin(pomp, Pin.OUT, value=0)
        self._licht = PWM(Pin(licht))
        self._licht.freq(1000)
        self._licht.duty_u16(0)
        self._servo = None
        if servo is not None:
            self._servo = PWM(Pin(servo))
            self._servo.freq(50)
        self._droog = droog
        self._nat = nat

    def meetwaarde(self):
        """Ruwe waarde van de bodemvochtsensor, 0 tot 65535. Handig bij het ijken."""
        totaal = 0
        for i in range(8):
            totaal += self._sensor.read_u16()
        return totaal // 8

    def bodemvocht(self):
        """Bodemvocht in procenten: 0 is kurkdroog, 100 is kletsnat."""
        procent = (self.meetwaarde() - self._droog) * 100 / (self._nat - self._droog)
        return round(min(100, max(0, procent)))

    def pomp(self, seconden):
        """Laat de pomp een aantal seconden lopen en zet hem altijd weer uit."""
        try:
            self._pomp.value(1)
            sleep(min(POMP_MAX, max(0, seconden)))
        finally:
            self._pomp.value(0)

    def licht(self, procent):
        """Zet het groeilicht op 0 tot 100 procent."""
        self._licht.duty_u16(int(min(100, max(0, procent)) * 65535 / 100))

    def klep(self, graden):
        """Draai de servo naar 0 tot 180 graden."""
        if self._servo is None:
            raise RuntimeError("De servo staat uit bij Aansluiten.")
        us = 500 + min(180, max(0, graden)) * 2000 / 180
        self._servo.duty_u16(int(us * 65535 / 20000))
        sleep(0.4)
