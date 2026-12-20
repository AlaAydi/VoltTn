from django.contrib import admin
from .models import (
    ConsumptionSeriesPoint,
    EcoChallenge,
    EnergyTip,
    Governorate,
    GridScenario,
    Invoice,
    MLModelVersion,
    Meter,
    Reading,
    SolarQuote,
    TunisianHoliday,
    UserEcoProgress,
)

admin.site.register(Meter)
admin.site.register(Reading)
admin.site.register(Invoice)
admin.site.register(Governorate)
admin.site.register(GridScenario)
admin.site.register(MLModelVersion)
admin.site.register(EnergyTip)
admin.site.register(EcoChallenge)
admin.site.register(UserEcoProgress)
admin.site.register(SolarQuote)
admin.site.register(TunisianHoliday)
admin.site.register(ConsumptionSeriesPoint)
