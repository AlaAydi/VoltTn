from django.db import models


class Outage(models.Model):
    reference = models.CharField(max_length=50, unique=True)
    reporter_id = models.CharField(max_length=64, db_index=True)
    governorate = models.CharField(max_length=80)
    district = models.CharField(max_length=100, blank=True)
    address = models.CharField(max_length=255)
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    outage_type = models.CharField(max_length=40, default="PANNE_TRANSFORMATEUR")
    status = models.CharField(max_length=20, default="SIGNALE")
    severity = models.CharField(max_length=20, default="MOYENNE")
    affected_customers = models.PositiveIntegerField(default=1)
    reported_by = models.CharField(max_length=120, blank=True, default="Citoyen (Application)")
    assigned_technician_id = models.CharField(max_length=64, blank=True)
    assigned_technician = models.CharField(max_length=120, blank=True)
    estimated_resolution = models.CharField(max_length=80, blank=True, default="En cours d'évaluation")
    photo_url = models.URLField(max_length=500, blank=True)
    notes = models.TextField(blank=True)
    reported_at = models.DateTimeField(auto_now_add=True)
    resolved_at = models.DateTimeField(null=True, blank=True)


class Intervention(models.Model):
    outage = models.ForeignKey(Outage, on_delete=models.SET_NULL, null=True, blank=True, related_name="interventions")
    technician_id = models.CharField(max_length=64, db_index=True)
    title = models.CharField(max_length=160)
    equipment_type = models.CharField(max_length=120, blank=True)
    governorate = models.CharField(max_length=80, blank=True, default="Tunis")
    district = models.CharField(max_length=100, blank=True)
    priority = models.CharField(max_length=20, default="MOYENNE")
    description = models.TextField(blank=True)
    scheduled_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    status = models.CharField(max_length=20, default="PLANIFIEE")
    created_at = models.DateTimeField(auto_now_add=True)


class FraudAlert(models.Model):
    reference = models.CharField(max_length=50, unique=True)
    meter_number = models.CharField(max_length=50)
    customer_name = models.CharField(max_length=120, blank=True)
    customer_reference = models.CharField(max_length=100, blank=True)
    governorate = models.CharField(max_length=80)
    address = models.CharField(max_length=255, blank=True)
    suspicion_score = models.PositiveSmallIntegerField()
    severity = models.CharField(max_length=20, default="MOYENNE")
    status = models.CharField(max_length=20, default="NOUVEAU")
    kwh_drop_percentage = models.PositiveSmallIntegerField(default=45)
    estimated_loss_tnd = models.DecimalField(max_digits=12, decimal_places=3, default=0)
    anomaly_type = models.CharField(max_length=180)
    shap_factors = models.JSONField(default=list)
    inspector_notes = models.TextField(blank=True)
    detection_date = models.CharField(max_length=30, blank=True)
    detected_at = models.DateTimeField(auto_now_add=True)


class ScheduledTask(models.Model):
    id = models.CharField(max_length=60, primary_key=True)
    name = models.CharField(max_length=160)
    name_ar = models.CharField(max_length=160)
    description = models.TextField()
    frequency = models.CharField(max_length=100)
    next_run = models.CharField(max_length=80)
    last_run = models.CharField(max_length=80)
    status = models.CharField(max_length=20, default="SUCCESS")
    execution_count = models.PositiveIntegerField(default=0)
    icon = models.CharField(max_length=40, default="schedule")


class SchedulerLog(models.Model):
    entry = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class WeatherSnapshot(models.Model):
    governorate = models.CharField(max_length=80, unique=True)
    temperature_c = models.FloatField(default=32.0)
    humidity_pct = models.IntegerField(default=48)
    wind_speed_kmh = models.FloatField(default=18.0)
    direct_normal_irradiance_wm2 = models.IntegerField(default=840)
    weather_code = models.IntegerField(default=0)
    weather_description = models.CharField(max_length=160, default="Ensoleillé & Ciel dégagé")
    weather_icon = models.CharField(max_length=40, default="wb_sunny")
    updated_at_label = models.CharField(max_length=40, default="Temps réel")
    updated_at = models.DateTimeField(auto_now=True)


class Notification(models.Model):
    title = models.CharField(max_length=160)
    title_ar = models.CharField(max_length=160, blank=True)
    message = models.TextField()
    message_ar = models.TextField(blank=True)
    notif_type = models.CharField(max_length=20, default="INFO")
    link = models.CharField(max_length=120, blank=True)
    target_role = models.CharField(max_length=20, default="ALL")
    read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class EquipmentRisk(models.Model):
    id = models.CharField(max_length=40, primary_key=True)
    name = models.CharField(max_length=160)
    equipment_type = models.CharField(max_length=120)
    governorate = models.CharField(max_length=80)
    health_index_pct = models.PositiveSmallIntegerField(default=80)
    failure_risk = models.CharField(max_length=20, default="FAIBLE")
    planned_maintenance = models.CharField(max_length=80)
    recommendation = models.CharField(max_length=255)
