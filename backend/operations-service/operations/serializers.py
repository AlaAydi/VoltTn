from rest_framework import serializers
from .models import (
    EquipmentRisk,
    FraudAlert,
    Intervention,
    Notification,
    Outage,
    ScheduledTask,
    SchedulerLog,
    WeatherSnapshot,
)


class OutageSerializer(serializers.ModelSerializer):
    id = serializers.SerializerMethodField()
    lat = serializers.FloatField(source="latitude", required=False, allow_null=True)
    lng = serializers.FloatField(source="longitude", required=False, allow_null=True)
    type = serializers.CharField(source="outage_type", required=False)
    reportedAt = serializers.SerializerMethodField()
    estimatedResolution = serializers.CharField(source="estimated_resolution", required=False, allow_blank=True)
    affectedCustomers = serializers.IntegerField(source="affected_customers", required=False)
    reportedBy = serializers.CharField(source="reported_by", required=False, allow_blank=True)
    assignedTechnician = serializers.CharField(source="assigned_technician", required=False, allow_blank=True)
    photoUrl = serializers.CharField(source="photo_url", required=False, allow_blank=True)

    class Meta:
        model = Outage
        fields = (
            "id",
            "reference",
            "reporter_id",
            "governorate",
            "district",
            "address",
            "latitude",
            "longitude",
            "lat",
            "lng",
            "outage_type",
            "type",
            "status",
            "severity",
            "affected_customers",
            "affectedCustomers",
            "reported_by",
            "reportedBy",
            "assigned_technician_id",
            "assigned_technician",
            "assignedTechnician",
            "estimated_resolution",
            "estimatedResolution",
            "photo_url",
            "photoUrl",
            "notes",
            "reported_at",
            "reportedAt",
            "resolved_at",
        )
        read_only_fields = ("id", "reporter_id", "reported_at", "reportedAt", "resolved_at", "reference")

    def get_id(self, obj: Outage) -> str:
        return str(obj.pk)

    def get_reportedAt(self, obj: Outage) -> str:
        if not obj.reported_at:
            return "À l'instant"
        return obj.reported_at.strftime("%d/%m %H:%M")


class InterventionSerializer(serializers.ModelSerializer):
    equipment = serializers.CharField(source="title", required=False)
    equipmentType = serializers.CharField(source="equipment_type", required=False, allow_blank=True)
    plannedDate = serializers.SerializerMethodField()

    class Meta:
        model = Intervention
        fields = (
            "id",
            "outage",
            "technician_id",
            "title",
            "equipment",
            "equipment_type",
            "equipmentType",
            "governorate",
            "district",
            "priority",
            "description",
            "scheduled_at",
            "plannedDate",
            "completed_at",
            "status",
            "created_at",
        )
        read_only_fields = ("id", "created_at", "completed_at")

    def get_plannedDate(self, obj: Intervention) -> str:
        if obj.scheduled_at:
            return obj.scheduled_at.strftime("%d %b %Y %H:%M")
        return "Aujourd'hui 14:00"


class FraudAlertSerializer(serializers.ModelSerializer):
    id = serializers.SerializerMethodField()
    dbId = serializers.IntegerField(source="pk", read_only=True)
    meterId = serializers.CharField(source="meter_number")
    customerName = serializers.CharField(source="customer_name", required=False, allow_blank=True)
    suspicionScore = serializers.IntegerField(source="suspicion_score")
    detectionDate = serializers.CharField(source="detection_date", required=False, allow_blank=True)
    kwhDropPercentage = serializers.IntegerField(source="kwh_drop_percentage", required=False)
    estimatedLossTnd = serializers.FloatField(source="estimated_loss_tnd", required=False)
    anomalyType = serializers.CharField(source="anomaly_type")
    shapFactors = serializers.JSONField(source="shap_factors", required=False)
    inspectorNotes = serializers.CharField(source="inspector_notes", required=False, allow_blank=True)

    class Meta:
        model = FraudAlert
        fields = (
            "id",
            "dbId",
            "reference",
            "meter_number",
            "meterId",
            "customer_name",
            "customerName",
            "customer_reference",
            "governorate",
            "address",
            "suspicion_score",
            "suspicionScore",
            "severity",
            "status",
            "detection_date",
            "detectionDate",
            "kwh_drop_percentage",
            "kwhDropPercentage",
            "estimated_loss_tnd",
            "estimatedLossTnd",
            "anomaly_type",
            "anomalyType",
            "shap_factors",
            "shapFactors",
            "inspector_notes",
            "inspectorNotes",
            "detected_at",
        )
        read_only_fields = ("id", "dbId", "detected_at", "reference")

    def get_id(self, obj: FraudAlert) -> str:
        return obj.reference or str(obj.pk)


class ScheduledTaskSerializer(serializers.ModelSerializer):
    nameAr = serializers.CharField(source="name_ar")
    nextRun = serializers.CharField(source="next_run")
    lastRun = serializers.CharField(source="last_run")
    executionCount = serializers.IntegerField(source="execution_count")

    class Meta:
        model = ScheduledTask
        fields = (
            "id",
            "name",
            "nameAr",
            "description",
            "frequency",
            "nextRun",
            "lastRun",
            "status",
            "executionCount",
            "icon",
        )


class SchedulerLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = SchedulerLog
        fields = ("id", "entry", "created_at")


class WeatherSnapshotSerializer(serializers.ModelSerializer):
    temperatureC = serializers.FloatField(source="temperature_c")
    humidityPct = serializers.IntegerField(source="humidity_pct")
    windSpeedKmh = serializers.FloatField(source="wind_speed_kmh")
    directNormalIrradianceWm2 = serializers.IntegerField(source="direct_normal_irradiance_wm2")
    weatherCode = serializers.IntegerField(source="weather_code")
    weatherDescription = serializers.CharField(source="weather_description")
    weatherIcon = serializers.CharField(source="weather_icon")
    updatedAt = serializers.CharField(source="updated_at_label")

    class Meta:
        model = WeatherSnapshot
        fields = (
            "governorate",
            "temperatureC",
            "humidityPct",
            "windSpeedKmh",
            "directNormalIrradianceWm2",
            "weatherCode",
            "weatherDescription",
            "weatherIcon",
            "updatedAt",
        )


class NotificationSerializer(serializers.ModelSerializer):
    id = serializers.SerializerMethodField()
    titleAr = serializers.CharField(source="title_ar", required=False, allow_blank=True)
    messageAr = serializers.CharField(source="message_ar", required=False, allow_blank=True)
    type = serializers.CharField(source="notif_type", required=False)
    targetRole = serializers.CharField(source="target_role", required=False)
    timestamp = serializers.SerializerMethodField()

    class Meta:
        model = Notification
        fields = ("id", "title", "titleAr", "message", "messageAr", "type", "timestamp", "read", "link", "targetRole")

    def get_id(self, obj: Notification) -> str:
        return str(obj.pk)

    def get_timestamp(self, obj: Notification) -> str:
        return obj.created_at.strftime("%d/%m %H:%M") if obj.created_at else "À l'instant"


class EquipmentRiskSerializer(serializers.ModelSerializer):
    type = serializers.CharField(source="equipment_type")
    healthIndexPct = serializers.IntegerField(source="health_index_pct")
    failureRisk = serializers.CharField(source="failure_risk")
    plannedMaintenance = serializers.CharField(source="planned_maintenance")

    class Meta:
        model = EquipmentRisk
        fields = ("id", "name", "type", "governorate", "healthIndexPct", "failureRisk", "plannedMaintenance", "recommendation")
