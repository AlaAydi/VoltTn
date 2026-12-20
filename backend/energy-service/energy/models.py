from django.db import models


class Meter(models.Model):
    owner_id = models.CharField(max_length=64, db_index=True)
    meter_number = models.CharField(max_length=50, unique=True)
    client_code = models.CharField(max_length=50, blank=True)
    governorate = models.CharField(max_length=80)
    address = models.CharField(max_length=255)
    tariff_type = models.CharField(
        max_length=120, default="Tarif Basse Tension Bleu (Résidentiel Standard)"
    )
    status = models.CharField(max_length=20, default="ACTIF")
    installed_at = models.DateField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.meter_number


class Reading(models.Model):
    meter = models.ForeignKey(Meter, on_delete=models.CASCADE, related_name="readings")
    recorded_at = models.DateTimeField(db_index=True)
    index_kwh = models.DecimalField(max_digits=12, decimal_places=3)
    consumption_kwh = models.DecimalField(max_digits=10, decimal_places=3, default=0)
    cost_tnd = models.DecimalField(max_digits=10, decimal_places=3, default=0)
    power_kw = models.DecimalField(max_digits=8, decimal_places=3, null=True, blank=True)
    source = models.CharField(max_length=30, default="MANUAL")
    status = models.CharField(max_length=20, default="VALIDE")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-recorded_at"]


class Invoice(models.Model):
    owner_id = models.CharField(max_length=64, db_index=True)
    meter = models.ForeignKey(Meter, on_delete=models.PROTECT, related_name="invoices")
    reference = models.CharField(max_length=50, unique=True)
    period_start = models.DateField()
    period_end = models.DateField()
    consumption_kwh = models.DecimalField(max_digits=12, decimal_places=3)
    amount_tnd = models.DecimalField(max_digits=12, decimal_places=3)
    due_date = models.DateField()
    status = models.CharField(max_length=20, default="IMPAYEE")
    created_at = models.DateTimeField(auto_now_add=True)


class Governorate(models.Model):
    class GridStatus(models.TextChoices):
        NORMAL = "NORMAL", "Normal"
        ELEVEE = "ELEVEE", "Élevée"
        SURCHARGE = "SURCHARGE", "Surcharge"

    id = models.CharField(max_length=40, primary_key=True)
    name = models.CharField(max_length=80, unique=True)
    name_ar = models.CharField(max_length=80)
    code = models.CharField(max_length=20)
    lat = models.FloatField()
    lng = models.FloatField()
    capacity_mw = models.IntegerField()
    current_load_mw = models.IntegerField()
    peak_load_mw = models.IntegerField()
    alert_threshold_mw = models.IntegerField(default=500)
    status = models.CharField(max_length=20, choices=GridStatus.choices, default=GridStatus.NORMAL)
    temperature_c = models.FloatField(default=32.0)
    solar_radiation_kwh_m2 = models.FloatField(default=5.8)
    history_24h = models.JSONField(default=list)

    class Meta:
        ordering = ["code"]

    def __str__(self):
        return self.name


class GridScenario(models.Model):
    temp_delta_c = models.FloatField(default=0.0)
    is_holiday = models.BooleanField(default=False)
    industrial_activity_pct = models.IntegerField(default=100)
    solar_surplus_pct = models.IntegerField(default=0)
    updated_at = models.DateTimeField(auto_now=True)


class MLModelVersion(models.Model):
    id = models.CharField(max_length=40, primary_key=True)
    name = models.CharField(max_length=100)
    algorithm = models.CharField(max_length=150)
    version = models.CharField(max_length=40)
    trained_at = models.CharField(max_length=30)
    mae_mw = models.FloatField()
    rmse_mw = models.FloatField()
    mape_percent = models.FloatField()
    features_count = models.IntegerField(default=42)
    status = models.CharField(max_length=20, default="ARCHIVE")
    description = models.TextField(blank=True)
    horizon_days = models.IntegerField(default=7)


class EnergyTip(models.Model):
    id = models.CharField(max_length=40, primary_key=True)
    title = models.CharField(max_length=180)
    title_ar = models.CharField(max_length=180)
    description = models.TextField()
    description_ar = models.TextField()
    savings_tnd_per_month = models.IntegerField(default=20)
    category = models.CharField(max_length=40)
    icon = models.CharField(max_length=40, default="lightbulb")
    difficulty = models.CharField(max_length=20, default="FACILE")


class EcoChallenge(models.Model):
    id = models.CharField(max_length=40, primary_key=True)
    title = models.CharField(max_length=160)
    desc = models.TextField()
    icon = models.CharField(max_length=40, default="eco")
    target_days = models.PositiveIntegerField(default=7)
    points_reward = models.PositiveIntegerField(default=100)


class UserEcoProgress(models.Model):
    user_id = models.CharField(max_length=64, db_index=True)
    challenge = models.ForeignKey(EcoChallenge, on_delete=models.CASCADE, related_name="progress_entries")
    current_days = models.PositiveIntegerField(default=0)
    status = models.CharField(max_length=20, default="EN_COURS")
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("user_id", "challenge")


class SolarQuote(models.Model):
    reference = models.CharField(max_length=50, unique=True)
    user_id = models.CharField(max_length=64, blank=True)
    governorate_id = models.CharField(max_length=40)
    surface_m2 = models.FloatField()
    orientation = models.CharField(max_length=20, default="SUD")
    monthly_bill_tnd = models.FloatField(default=150)
    installed_power_kwc = models.FloatField()
    net_cost_tnd = models.FloatField()
    created_at = models.DateTimeField(auto_now_add=True)


class TunisianHoliday(models.Model):
    date_label = models.CharField(max_length=30)
    name = models.CharField(max_length=120)
    name_ar = models.CharField(max_length=120, blank=True)
    impact_mw = models.IntegerField(default=-350)


class ConsumptionSeriesPoint(models.Model):
    class PeriodType(models.TextChoices):
        HOURLY = "HOURLY", "Horaire"
        DAILY = "DAILY", "Journalier"
        MONTHLY = "MONTHLY", "Mensuel"

    meter_number = models.CharField(max_length=50, db_index=True, default="MTR-TN-882419")
    period_type = models.CharField(max_length=16, choices=PeriodType.choices)
    sort_order = models.PositiveSmallIntegerField(default=0)
    label = models.CharField(max_length=30)
    label_ar = models.CharField(max_length=30, blank=True)
    sub_label = models.CharField(max_length=30, blank=True)
    kwh = models.FloatField()
    cost_tnd = models.FloatField()
    reference_kwh = models.FloatField(default=0)
    is_peak = models.BooleanField(default=False)

    class Meta:
        ordering = ["period_type", "sort_order"]

