from rest_framework import serializers
from .models import EnergyTip, Governorate, GridScenario, Invoice, MLModelVersion, Meter, Reading


class MeterSerializer(serializers.ModelSerializer):
    meterNumber = serializers.CharField(source="meter_number", read_only=True)
    tariffType = serializers.CharField(source="tariff_type", required=False)

    class Meta:
        model = Meter
        fields = (
            "id",
            "owner_id",
            "meter_number",
            "meterNumber",
            "client_code",
            "governorate",
            "address",
            "tariff_type",
            "tariffType",
            "status",
            "installed_at",
            "created_at",
        )
        read_only_fields = ("id", "created_at")


class ReadingSerializer(serializers.ModelSerializer):
    date = serializers.SerializerMethodField()
    indexKwh = serializers.FloatField(source="index_kwh", read_only=True)
    consumptionKwh = serializers.FloatField(source="consumption_kwh", read_only=True)
    costTnd = serializers.FloatField(source="cost_tnd", read_only=True)

    class Meta:
        model = Reading
        fields = (
            "id",
            "meter",
            "recorded_at",
            "date",
            "index_kwh",
            "indexKwh",
            "consumption_kwh",
            "consumptionKwh",
            "cost_tnd",
            "costTnd",
            "power_kw",
            "source",
            "status",
            "created_at",
        )
        read_only_fields = ("id", "created_at")

    def get_date(self, obj: Reading) -> str:
        return obj.recorded_at.strftime("%d %b %Y") if obj.recorded_at else ""


class InvoiceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Invoice
        fields = "__all__"
        read_only_fields = ("id", "created_at")


class GovernorateSerializer(serializers.ModelSerializer):
    nameAr = serializers.CharField(source="name_ar")
    capacityMw = serializers.IntegerField(source="capacity_mw")
    currentLoadMw = serializers.IntegerField(source="current_load_mw")
    peakLoadMw = serializers.IntegerField(source="peak_load_mw")
    alertThresholdMw = serializers.IntegerField(source="alert_threshold_mw")
    temperatureC = serializers.FloatField(source="temperature_c")
    solarRadiationKwhM2 = serializers.FloatField(source="solar_radiation_kwh_m2")
    history24h = serializers.JSONField(source="history_24h")

    class Meta:
        model = Governorate
        fields = (
            "id",
            "name",
            "nameAr",
            "code",
            "lat",
            "lng",
            "capacityMw",
            "currentLoadMw",
            "peakLoadMw",
            "alertThresholdMw",
            "status",
            "temperatureC",
            "solarRadiationKwhM2",
            "history24h",
        )


class GridScenarioSerializer(serializers.ModelSerializer):
    tempDeltaC = serializers.FloatField(source="temp_delta_c")
    isHoliday = serializers.BooleanField(source="is_holiday")
    industrialActivityPct = serializers.IntegerField(source="industrial_activity_pct")
    solarSurplusPct = serializers.IntegerField(source="solar_surplus_pct")

    class Meta:
        model = GridScenario
        fields = ("tempDeltaC", "isHoliday", "industrialActivityPct", "solarSurplusPct")


class MLModelVersionSerializer(serializers.ModelSerializer):
    trainedAt = serializers.CharField(source="trained_at")
    maeMw = serializers.FloatField(source="mae_mw")
    rmseMw = serializers.FloatField(source="rmse_mw")
    mapePercent = serializers.FloatField(source="mape_percent")
    featuresCount = serializers.IntegerField(source="features_count")
    horizonDays = serializers.IntegerField(source="horizon_days")

    class Meta:
        model = MLModelVersion
        fields = (
            "id",
            "name",
            "algorithm",
            "version",
            "trainedAt",
            "maeMw",
            "rmseMw",
            "mapePercent",
            "featuresCount",
            "status",
            "description",
            "horizonDays",
        )


class EnergyTipSerializer(serializers.ModelSerializer):
    titleAr = serializers.CharField(source="title_ar")
    descriptionAr = serializers.CharField(source="description_ar")
    savingsTndPerMonth = serializers.IntegerField(source="savings_tnd_per_month")

    class Meta:
        model = EnergyTip
        fields = (
            "id",
            "title",
            "titleAr",
            "description",
            "descriptionAr",
            "savingsTndPerMonth",
            "category",
            "icon",
            "difficulty",
        )
