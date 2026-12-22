"""Alleen een Raspberry Pi Pico, zonder kit."""
from machine import ADC, Pin
from time import sleep


class PicoBord:
    def __init__(self):
        self._led = Pin("LED", Pin.OUT, value=0)
        self._temp = ADC(4)

    def led(self, aan):
        """Zet het ledje op de Pico aan of uit."""
        self._led.value(1 if aan else 0)

    def knipper(self, keer):
        """Laat het ledje een aantal keer knipperen."""
        for i in range(int(keer)):
            self._led.value(1)
            sleep(0.25)
            self._led.value(0)
            sleep(0.25)

    def temperatuur(self):
        """Temperatuur van de chip in graden. Meestal warmer dan de kamer, en per Pico een paar graden anders."""
        totaal = 0
        for i in range(50):
            totaal += self._temp.read_u16()
        volt = totaal / 50 * 3.3 / 65535
        return round(27 - (volt - 0.706) / 0.001721, 1)
