"""Nagebootste machine-module voor de simulator: zelfde namen als op de Pico."""
import _bord


class Pin:
    IN = 0
    OUT = 1
    PULL_UP = 1
    PULL_DOWN = 2

    def __init__(self, id, mode=0, pull=None, value=None):
        self.id = id
        if value is not None:
            _bord.schrijf(id, value)

    def init(self, mode=0, pull=None, value=None):
        if value is not None:
            _bord.schrijf(self.id, value)

    def value(self, waarde=None):
        if waarde is None:
            return _bord.lees(self.id)
        _bord.schrijf(self.id, 1 if waarde else 0)

    def on(self):
        self.value(1)

    def off(self):
        self.value(0)

    def toggle(self):
        self.value(0 if self.value() else 1)


def _nummer(pin):
    return pin.id if isinstance(pin, Pin) else pin


class ADC:
    def __init__(self, pin):
        self._pin = _nummer(pin)

    def read_u16(self):
        return _bord.meet(self._pin)


class PWM:
    def __init__(self, pin, freq=None, duty_u16=None):
        self._pin = _nummer(pin)
        if freq is not None:
            self.freq(freq)
        if duty_u16 is not None:
            self.duty_u16(duty_u16)

    def freq(self, waarde=None):
        if waarde is None:
            return _bord.lees_freq(self._pin)
        _bord.freq(self._pin, waarde)

    def duty_u16(self, waarde=None):
        if waarde is None:
            return _bord.lees_duty(self._pin)
        _bord.duty(self._pin, waarde)

    def deinit(self):
        _bord.duty(self._pin, 0)


def time_pulse_us(pin, niveau, timeout=1000000):
    return _bord.puls(pin.id, timeout)
