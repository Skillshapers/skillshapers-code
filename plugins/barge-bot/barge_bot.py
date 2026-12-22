"""Barge Bot - concept, de printplaat is nog in ontwerp. Draait op de Pico en in de simulator."""
from machine import PWM, Pin, time_pulse_us
from time import sleep, sleep_us


class BargeBot:
    def __init__(self, trig=2, echo=3, groen=10, rood=11, roer=None, motor=None):
        self._trig = Pin(trig, Pin.OUT, value=0)
        self._echo = Pin(echo, Pin.IN)
        self._lampen = {"groen": Pin(groen, Pin.OUT, value=0), "rood": Pin(rood, Pin.OUT, value=0)}
        self._roer = None
        self._motor = None
        if roer is not None:
            self._roer = PWM(Pin(roer))
            self._roer.freq(50)
        if motor is not None:
            self._motor = PWM(Pin(motor))
            self._motor.freq(1000)
            self._motor.duty_u16(0)

    def afstand(self):
        """Afstand tot het dichtstbijzijnde obstakel in cm. 400 betekent: niets gezien."""
        self._trig.value(0)
        sleep_us(5)
        self._trig.value(1)
        sleep_us(10)
        self._trig.value(0)
        duur = time_pulse_us(self._echo, 1, 30000)
        if duur < 0:
            return 400
        return round(duur / 58)

    def lamp(self, kleur, aan):
        """Zet de groene of rode lamp aan of uit."""
        self._lampen[kleur].value(1 if aan else 0)

    def roer(self, graden):
        """Draai het roer: -45 is bakboord, 0 is rechtdoor, 45 is stuurboord."""
        if self._roer is None:
            raise RuntimeError("Het roer staat uit bij Aansluiten.")
        us = 1500 + min(45, max(-45, graden)) * 2000 / 180
        self._roer.duty_u16(int(us * 65535 / 20000))
        sleep(0.3)

    def motor(self, procent):
        """Laat de schroef draaien op 0 tot 100 procent."""
        if self._motor is None:
            raise RuntimeError("De motor staat uit bij Aansluiten.")
        self._motor.duty_u16(int(min(100, max(0, procent)) * 65535 / 100))
