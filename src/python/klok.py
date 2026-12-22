"""De klok uit Waarnemen: telt seconden sinds de start van het programma."""
from time import ticks_diff, ticks_ms

_begin = ticks_ms()


def klok():
    """Seconden sinds de start, of sinds de klok op 0 is gezet."""
    return round(ticks_diff(ticks_ms(), _begin) / 1000, 1)


def zet_klok_op_0():
    global _begin
    _begin = ticks_ms()
