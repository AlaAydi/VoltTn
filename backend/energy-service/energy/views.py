import logging
import math
from django.db.models import Sum
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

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
from .fraud_scoring import AnomalyModelUnavailable, score_personal_anomaly
from .serializers import (
    EnergyTipSerializer,
    GovernorateSerializer,
    GridScenarioSerializer,
    InvoiceSerializer,
    MLModelVersionSerializer,
    MeterSerializer,
    ReadingSerializer,
)

STAFF = {"ADMIN", "OPERATEUR", "TECHNICIEN"}
ADMIN_OR_OP = {"ADMIN", "OPERATEUR"}
logger = logging.getLogger(__name__)

SOLAR_YIELD_MAP = {
    "gov-tunis": 1680,
    "gov-ariana": 1690,
    "gov-benarous": 1685,
    "gov-manouba": 1700,
    "gov-nabeul": 1720,
    "gov-bizerte": 1640,
    "gov-sousse": 1780,
    "gov-monastir": 1790,
    "gov-mahdia": 1810,
    "gov-sfax": 1850,
    "gov-kairouan": 1860,
    "gov-gabes": 1920,
    "gov-medenine": 1980,
    "gov-tataouine": 2120,
    "gov-tozeur": 2080,
    "gov-kebili": 2060,
    "gov-gafsa": 1910,
}

ORIENTATION_FACTORS = {
    "SUD": 1.0,
    "SUD_EST": 0.96,
    "SUD_OUEST": 0.96,
    "EST": 0.86,
    "OUEST": 0.85,
}

DEFAULT_HOURLY_HISTORY = [
    {"hour": "06h", "kwh": 0.4, "costTnd": 0.12, "isPeak": False},
    {"hour": "08h", "kwh": 1.1, "costTnd": 0.35, "isPeak": False},
    {"hour": "10h", "kwh": 0.8, "costTnd": 0.25, "isPeak": False},
    {"hour": "12h", "kwh": 2.2, "costTnd": 0.75, "isPeak": True},
    {"hour": "14h", "kwh": 3.1, "costTnd": 1.05, "isPeak": True},
    {"hour": "16h", "kwh": 2.6, "costTnd": 0.88, "isPeak": True},
    {"hour": "18h", "kwh": 1.8, "costTnd": 0.60, "isPeak": False},
    {"hour": "20h", "kwh": 2.4, "costTnd": 0.82, "isPeak": True},
    {"hour": "22h", "kwh": 1.2, "costTnd": 0.40, "isPeak": False},
]

DEFAULT_DAILY_HISTORY = [
    {"date": "10 Oct", "dayName": "Ven", "kwh": 16.2, "costTnd": 5.5, "previousWeekKwh": 14.8},
    {"date": "11 Oct", "dayName": "Sam", "kwh": 18.4, "costTnd": 6.2, "previousWeekKwh": 17.1},
    {"date": "12 Oct", "dayName": "Dim", "kwh": 19.1, "costTnd": 6.5, "previousWeekKwh": 18.0},
    {"date": "13 Oct", "dayName": "Lun", "kwh": 13.9, "costTnd": 4.7, "previousWeekKwh": 14.2},
    {"date": "14 Oct", "dayName": "Mar", "kwh": 14.2, "costTnd": 4.8, "previousWeekKwh": 13.9},
    {"date": "15 Oct", "dayName": "Mer", "kwh": 15.0, "costTnd": 5.1, "previousWeekKwh": 14.5},
    {"date": "16 Oct", "dayName": "Jeu", "kwh": 14.8, "costTnd": 5.0, "previousWeekKwh": 14.1},
]

DEFAULT_MONTHLY_HISTORY = [
    {"month": "Nov", "monthAr": "نوفمبر", "kwh": 240, "costTnd": 81.6, "regionalAverageKwh": 250},
    {"month": "Déc", "monthAr": "ديسمبر", "kwh": 290, "costTnd": 98.6, "regionalAverageKwh": 300},
    {"month": "Jan", "monthAr": "جانفي", "kwh": 310, "costTnd": 105.4, "regionalAverageKwh": 315},
    {"month": "Fév", "monthAr": "فيفري", "kwh": 270, "costTnd": 91.8, "regionalAverageKwh": 280},
    {"month": "Mar", "monthAr": "مارس", "kwh": 220, "costTnd": 74.8, "regionalAverageKwh": 230},
    {"month": "Avr", "monthAr": "أفريل", "kwh": 210, "costTnd": 71.4, "regionalAverageKwh": 215},
    {"month": "Mai", "monthAr": "ماي", "kwh": 250, "costTnd": 85.0, "regionalAverageKwh": 260},
    {"month": "Juin", "monthAr": "جوان", "kwh": 380, "costTnd": 133.0, "regionalAverageKwh": 360},
    {"month": "Juil", "monthAr": "جويلية", "kwh": 580, "costTnd": 208.8, "regionalAverageKwh": 520},
    {"month": "Août", "monthAr": "أوت", "kwh": 640, "costTnd": 230.4, "regionalAverageKwh": 570},
    {"month": "Sept", "monthAr": "سبتمبر", "kwh": 410, "costTnd": 143.5, "regionalAverageKwh": 390},
    {"month": "Oct", "monthAr": "أكتوبر", "kwh": 320, "costTnd": 108.8, "regionalAverageKwh": 310},
]


def _get_or_create_scenario() -> GridScenario:
    scenario = GridScenario.objects.first()
    if not scenario:
        scenario = GridScenario.objects.create()
    return scenario


class MeterViewSet(viewsets.ModelViewSet):
    serializer_class = MeterSerializer

    def get_queryset(self):
        qs = Meter.objects.all()
        return qs if self.request.user.role in STAFF else qs.filter(owner_id=str(self.request.user.id))

    def perform_create(self, serializer):
        u = self.request.user
        owner = self.request.data.get("owner_id", str(u.id)) if u.role in ADMIN_OR_OP else str(u.id)
        serializer.save(owner_id=owner)


class ReadingViewSet(viewsets.ModelViewSet):
    serializer_class = ReadingSerializer
    pagination_class = None

    def get_queryset(self):
        qs = Reading.objects.select_related("meter").order_by("-recorded_at")
        return qs if self.request.user.role in STAFF else qs.filter(meter__owner_id=str(self.request.user.id))

    def create(self, request, *args, **kwargs):
        uid = str(request.user.id)
        meter_id = request.data.get("meter")
        if meter_id:
            meter = Meter.objects.filter(pk=meter_id).first()
        else:
            meter = Meter.objects.filter(owner_id=uid).first()
            if not meter:
                meter = Meter.objects.create(
                    owner_id=uid,
                    meter_number=f"MTR-TN-{uid.zfill(6)}",
                    governorate="Tunis",
                    address="Adresse citoyen",
                )
        if not meter:
            return Response({"detail": "Compteur introuvable."}, status=status.HTTP_404_NOT_FOUND)
        if request.user.role == "CITOYEN" and meter.owner_id != uid:
            raise PermissionDenied()

        raw_index = request.data.get("indexKwh", request.data.get("index_kwh"))
        try:
            index_kwh = float(raw_index)
        except (TypeError, ValueError):
            return Response({"detail": "indexKwh invalide."}, status=status.HTTP_400_BAD_REQUEST)

        previous = Reading.objects.filter(meter=meter).order_by("-recorded_at").first()
        prev_index = float(previous.index_kwh) if previous else 0.0
        if previous and index_kwh < prev_index:
            return Response(
                {"detail": f"Index impossible : {index_kwh} kWh est inférieur au relevé précédent ({prev_index} kWh)."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        conso = request.data.get("consumptionKwh", request.data.get("consumption_kwh"))
        consumption_kwh = float(conso) if conso is not None else max(0.0, round(index_kwh - prev_index, 3))
        cost = request.data.get("costTnd", request.data.get("cost_tnd"))
        cost_tnd = float(cost) if cost is not None else round((consumption_kwh * 0.28) + 8.0, 3)

        reading = Reading.objects.create(
            meter=meter,
            recorded_at=timezone.now(),
            index_kwh=index_kwh,
            consumption_kwh=consumption_kwh,
            cost_tnd=cost_tnd,
            power_kw=request.data.get("power_kw", 3.2),
            source=request.data.get("source", "OCR_PHOTO"),
            status="VALIDE",
        )
        return Response(ReadingSerializer(reading).data, status=status.HTTP_201_CREATED)


class InvoiceViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = InvoiceSerializer

    def get_queryset(self):
        qs = Invoice.objects.select_related("meter")
        return qs if self.request.user.role in STAFF else qs.filter(owner_id=str(self.request.user.id))


class AssociateMeterView(APIView):
    def post(self, request):
        meter_number = str(request.data.get("meterId") or request.data.get("meter_number") or "").strip()
        if not meter_number:
            return Response({"detail": "Numéro de compteur requis."}, status=status.HTTP_400_BAD_REQUEST)
        address = str(request.data.get("address") or "Adresse non renseignée").strip()
        governorate = str(request.data.get("governorate") or "Tunis").strip()
        client_code = str(request.data.get("clientCode") or request.data.get("client_code") or "").strip()
        tariff_type = str(
            request.data.get("tariffType")
            or request.data.get("tariff_type")
            or "Tarif Basse Tension Bleu (Résidentiel Standard)"
        ).strip()

        uid = str(request.user.id)
        meter = Meter.objects.filter(meter_number=meter_number).first()
        if meter and meter.owner_id != uid and request.user.role not in ADMIN_OR_OP:
            return Response(
                {"detail": "Ce numéro de compteur est déjà attribué à un autre abonné."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not meter:
            meter = Meter.objects.create(
                owner_id=uid,
                meter_number=meter_number,
                client_code=client_code,
                governorate=governorate,
                address=address,
                tariff_type=tariff_type,
            )
        else:
            meter.address = address or meter.address
            meter.governorate = governorate or meter.governorate
            meter.client_code = client_code or meter.client_code
            meter.tariff_type = tariff_type
            meter.save()
        return Response(MeterSerializer(meter).data, status=status.HTTP_200_OK)


class DashboardView(APIView):
    def get(self, request):
        uid = str(request.user.id)
        meters = Meter.objects.filter(owner_id=uid)
        primary_meter = meters.first()
        meter_number = primary_meter.meter_number if primary_meter else "MTR-TN-882419"

        readings = Reading.objects.filter(meter__in=meters).order_by("-recorded_at")
        if not readings.exists():
            readings = Reading.objects.filter(meter__meter_number="MTR-TN-882419").order_by("-recorded_at")
        latest_reading = readings.first()
        invoices = Invoice.objects.filter(owner_id=uid)

        series_qs = ConsumptionSeriesPoint.objects.filter(meter_number=meter_number)
        if not series_qs.exists():
            series_qs = ConsumptionSeriesPoint.objects.filter(meter_number="MTR-TN-882419")

        hourly_history = [
            {"hour": p.label, "kwh": p.kwh, "costTnd": p.cost_tnd, "isPeak": p.is_peak}
            for p in series_qs.filter(period_type=ConsumptionSeriesPoint.PeriodType.HOURLY)
        ]
        daily_history = [
            {"date": p.label, "dayName": p.sub_label, "kwh": p.kwh, "costTnd": p.cost_tnd, "previousWeekKwh": p.reference_kwh}
            for p in series_qs.filter(period_type=ConsumptionSeriesPoint.PeriodType.DAILY)
        ]
        monthly_history = [
            {"month": p.label, "monthAr": p.label_ar, "kwh": p.kwh, "costTnd": p.cost_tnd, "regionalAverageKwh": p.reference_kwh}
            for p in series_qs.filter(period_type=ConsumptionSeriesPoint.PeriodType.MONTHLY)
        ]

        today_kwh = float(latest_reading.consumption_kwh) if latest_reading and latest_reading.consumption_kwh else (
            daily_history[-1]["kwh"] if daily_history else 0
        )
        total_unpaid = float(invoices.filter(status="IMPAYEE").aggregate(total=Sum("amount_tnd"))["total"] or 0)
        estimated_bill = total_unpaid if total_unpaid > 0 else (
            monthly_history[-1]["costTnd"] if monthly_history else 0
        )
        month_forecast = monthly_history[-1]["kwh"] if monthly_history else 430

        return Response(
            {
                "meters_count": meters.count(),
                "latest_readings": ReadingSerializer(readings[:12], many=True).data,
                "unpaid_invoices": InvoiceSerializer(invoices.filter(status="IMPAYEE"), many=True).data,
                "total_unpaid_tnd": total_unpaid,
                "meterId": meter_number,
                "address": primary_meter.address if primary_meter else "14 Rue de la Liberté, Menzah 6, Tunis",
                "governorate": primary_meter.governorate if primary_meter else "Tunis",
                "tariffType": primary_meter.tariff_type if primary_meter else "Tarif Basse Tension Bleu (Résidentiel Standard)",
                "currentPowerKw": float(latest_reading.power_kw) if latest_reading and latest_reading.power_kw else 3.4,
                "todayKwh": today_kwh,
                "estimatedBillTnd": estimated_bill,
                "monthForecastKwh": month_forecast,
                "regionalAverageKwh": monthly_history[-1]["reference_kwh"] if monthly_history and "reference_kwh" in monthly_history[-1] else 385,
                "co2SavedKg": round(month_forecast * 0.1, 1),
                "solarPercentage": 24,
                "hourlyHistory": hourly_history,
                "dailyHistory": daily_history,
                "monthlyHistory": monthly_history,
            }
        )


class MyAnomalyScoreView(APIView):
    def get(self, request):
        try:
            result = score_personal_anomaly(str(request.user.id))
        except AnomalyModelUnavailable as exc:
            logger.error("Personal anomaly model unavailable: %s", exc)
            return Response({"detail": str(exc)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        return Response(result)


class GovernorateListView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    def get(self, request):
        govs = Governorate.objects.all()
        return Response(GovernorateSerializer(govs, many=True).data)


class GovernorateDetailView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    def get(self, request, pk):
        gov = Governorate.objects.filter(pk=pk).first()
        if not gov:
            return Response({"detail": "Gouvernorat introuvable."}, status=status.HTTP_404_NOT_FOUND)
        return Response(GovernorateSerializer(gov).data)

    def patch(self, request, pk):
        if request.user.role not in ADMIN_OR_OP:
            raise PermissionDenied()
        gov = Governorate.objects.filter(pk=pk).first()
        if not gov:
            return Response({"detail": "Gouvernorat introuvable."}, status=status.HTTP_404_NOT_FOUND)
        serializer = GovernorateSerializer(gov, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class GridStatusView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        govs = list(Governorate.objects.all())
        scenario = _get_or_create_scenario()
        total_capacity = sum(g.capacity_mw for g in govs)
        base_load = sum(g.current_load_mw for g in govs)
        temp_impact = scenario.temp_delta_c * 85
        holiday_impact = -350 if scenario.is_holiday else 0
        industrial_impact = ((scenario.industrial_activity_pct - 100) / 100.0) * 450
        total_load = round(base_load + temp_impact + holiday_impact + industrial_impact)
        reserve_margin = round(((total_capacity - total_load) / total_capacity) * 100) if total_capacity else 0
        base_solar = 640
        national_solar = round(base_solar + (scenario.solar_surplus_pct / 100.0) * base_solar)
        solar_share = round((national_solar / total_load) * 100, 1) if total_load else 0.0

        return Response(
            {
                "totalCapacityMw": total_capacity,
                "totalCurrentLoadMw": total_load,
                "reserveMarginPct": reserve_margin,
                "nationalSolarMw": national_solar,
                "solarSharePct": solar_share,
                "scenario": GridScenarioSerializer(scenario).data,
                "governorates": GovernorateSerializer(govs, many=True).data,
            }
        )


class ScenarioView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    def get(self, request):
        return Response(GridScenarioSerializer(_get_or_create_scenario()).data)

    def post(self, request):
        if request.user.role not in ADMIN_OR_OP:
            raise PermissionDenied()
        scenario = _get_or_create_scenario()
        serializer = GridScenarioSerializer(scenario, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class ScenarioResetView(APIView):
    def post(self, request):
        if request.user.role not in ADMIN_OR_OP:
            raise PermissionDenied()
        scenario = _get_or_create_scenario()
        scenario.temp_delta_c = 0.0
        scenario.is_holiday = False
        scenario.industrial_activity_pct = 100
        scenario.solar_surplus_pct = 0
        scenario.save()
        return Response(GridScenarioSerializer(scenario).data)


class DemoSimulationView(APIView):
    def post(self, request, mode):
        if request.user.role not in ADMIN_OR_OP:
            raise PermissionDenied()
        scenario = _get_or_create_scenario()
        if mode == "heatwave":
            scenario.temp_delta_c = 6.0
            scenario.is_holiday = False
            scenario.industrial_activity_pct = 105
            scenario.save()
            updates = {
                "gov-tunis": ("SURCHARGE", 920),
                "gov-sousse": ("SURCHARGE", 730),
                "gov-benarous": ("SURCHARGE", 610),
                "gov-sfax": ("SURCHARGE", 860),
            }
        elif mode == "storm":
            updates = {
                "gov-bizerte": ("SURCHARGE", 495),
                "gov-jendouba": ("ELEVEE", 250),
            }
        elif mode == "reset":
            scenario.temp_delta_c = 0.0
            scenario.is_holiday = False
            scenario.industrial_activity_pct = 100
            scenario.solar_surplus_pct = 0
            scenario.save()
            updates = {
                "gov-tunis": ("ELEVEE", 780),
                "gov-sousse": ("ELEVEE", 620),
                "gov-benarous": ("SURCHARGE", 540),
                "gov-sfax": ("ELEVEE", 730),
                "gov-bizerte": ("NORMAL", 390),
                "gov-jendouba": ("NORMAL", 180),
            }
        else:
            return Response({"detail": "Mode de simulation inconnu."}, status=status.HTTP_400_BAD_REQUEST)

        for gov_id, (st, load) in updates.items():
            Governorate.objects.filter(pk=gov_id).update(status=st, current_load_mw=load)

        return Response(
            {
                "mode": mode,
                "scenario": GridScenarioSerializer(scenario).data,
                "governorates": GovernorateSerializer(Governorate.objects.all(), many=True).data,
            }
        )


class ForecastView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        gov_id = request.query_params.get("governorateId")
        horizon = request.query_params.get("horizon", "J+1").replace(" ", "+")
        gov = Governorate.objects.filter(pk=gov_id).first() if gov_id else None
        base_peak = gov.peak_load_mw if gov else 4850

        hours = (
            ["00h", "02h", "04h", "06h", "08h", "10h", "12h", "14h", "16h", "18h", "20h", "22h"]
            if horizon == "J+1"
            else ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"]
        )
        scenario = _get_or_create_scenario()
        temp_effect = scenario.temp_delta_c * 0.03

        actual = []
        for i in range(len(hours)):
            curve = math.sin((i / (len(hours) - 1)) * math.pi) * 0.4 + 0.6
            val = round(base_peak * curve * (1 + (math.sin(i * 1.5) * 0.04)))
            actual.append(val)

        predicted = [round(v * (1 + temp_effect)) for v in actual]
        upper_conf = [round(v * 1.05) for v in predicted]
        lower_conf = [round(v * 0.95) for v in predicted]

        return Response(
            {
                "labels": hours,
                "actual": actual,
                "predicted": predicted,
                "upperConfidence": upper_conf,
                "lowerConfidence": lower_conf,
                "metrics": {
                    "mae": round(18.4 + scenario.temp_delta_c * 1.2, 1),
                    "rmse": round(24.1 + scenario.temp_delta_c * 1.5, 1),
                    "mape": round(2.1 + scenario.temp_delta_c * 0.1, 2),
                },
            }
        )


class SolarSimulateView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        try:
            surface_m2 = float(request.data.get("surfaceM2", 0))
        except (TypeError, ValueError):
            surface_m2 = 0
        if surface_m2 <= 0:
            return Response({"detail": "surfaceM2 doit être supérieur à 0."}, status=status.HTTP_400_BAD_REQUEST)

        orientation = request.data.get("orientation", "SUD")
        if orientation not in ORIENTATION_FACTORS:
            return Response({"detail": "Orientation invalide."}, status=status.HTTP_400_BAD_REQUEST)

        gov_id = request.data.get("governorateId", "gov-tunis")
        yield_kwh = SOLAR_YIELD_MAP.get(gov_id, 1750)
        orientation_factor = ORIENTATION_FACTORS.get(orientation, 0.95)

        installed_power_kwc = round(surface_m2 / 6.2, 1)
        annual_production_kwh = round(installed_power_kwc * yield_kwh * orientation_factor * 0.84)
        annual_savings_tnd = round(annual_production_kwh * 0.335)
        system_cost_tnd = round(installed_power_kwc * 3100)
        steg_subsidy_tnd = round(system_cost_tnd * 0.25)
        net_cost_tnd = system_cost_tnd - steg_subsidy_tnd
        roi_years = round(net_cost_tnd / (annual_savings_tnd or 1), 1)
        co2_saved = round((annual_production_kwh * 0.55) / 1000, 2)

        month_coeffs = [0.06, 0.07, 0.085, 0.095, 0.11, 0.12, 0.125, 0.115, 0.09, 0.075, 0.065, 0.06]
        months = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sept", "Oct", "Nov", "Déc"]
        monthly_chart = [
            {"month": month, "kwh": round(annual_production_kwh * month_coeffs[idx])}
            for idx, month in enumerate(months)
        ]

        return Response(
            {
                "installedPowerKwc": installed_power_kwc,
                "annualProductionKwh": annual_production_kwh,
                "annualSavingsTnd": annual_savings_tnd,
                "systemCostTnd": system_cost_tnd,
                "stegSubsidyTnd": steg_subsidy_tnd,
                "netCostTnd": net_cost_tnd,
                "roiYears": roi_years,
                "co2SavedTonsPerYear": co2_saved,
                "monthlyProductionChart": monthly_chart,
            }
        )


class EnergyTipsView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        return Response(EnergyTipSerializer(EnergyTip.objects.all(), many=True).data)


def _build_eco_coach_payload(uid: str) -> dict:
    challenges = list(EcoChallenge.objects.all())
    progress_map = {
        p.challenge_id: p for p in UserEcoProgress.objects.filter(user_id=uid)
    }
    challenge_items = []
    completed_count = 0
    total_points = 0
    for ch in challenges:
        prog = progress_map.get(ch.id)
        if not prog:
            default_days = ch.target_days if ch.id == "ch-03" else (6 if ch.id == "ch-01" else 22 if ch.id == "ch-02" else 0)
            default_status = "VALIDE" if default_days >= ch.target_days else "EN_COURS"
            prog = UserEcoProgress.objects.create(
                user_id=uid,
                challenge=ch,
                current_days=default_days,
                status=default_status,
            )
        if prog.status == "VALIDE":
            completed_count += 1
            total_points += ch.points_reward
        challenge_items.append(
            {
                "id": ch.id,
                "title": ch.title,
                "desc": ch.desc,
                "icon": ch.icon,
                "targetDays": ch.target_days,
                "currentDays": prog.current_days,
                "pointsReward": ch.points_reward,
                "status": prog.status,
            }
        )

    eco_score = min(100, 81 + completed_count * 3)
    govs = list(Governorate.objects.all()[:6])
    ranking = []
    for idx, g in enumerate(govs, start=1):
        load_ratio = (g.current_load_mw / g.capacity_mw) if g.capacity_mw else 0.75
        score = max(65, min(95, round(98 - load_ratio * 22)))
        ranking.append(
            {
                "rank": idx,
                "name": g.name,
                "nameAr": g.name_ar,
                "avgScore": eco_score if g.name == "Tunis" else score,
                "gainPts": round(4.5 - idx * 0.4, 1),
            }
        )
    ranking.sort(key=lambda x: x["avgScore"], reverse=True)
    for idx, item in enumerate(ranking, start=1):
        item["rank"] = idx
    return {
        "ecoScore": eco_score,
        "totalPoints": total_points,
        "challenges": challenge_items,
        "governoratesRanking": ranking,
    }


class EcoCoachView(APIView):
    def get(self, request):
        return Response(_build_eco_coach_payload(str(request.user.id)))


class EcoChallengeProgressView(APIView):
    def post(self, request, pk):
        uid = str(request.user.id)
        ch = EcoChallenge.objects.filter(pk=pk).first()
        if not ch:
            return Response({"detail": "Défi introuvable."}, status=status.HTTP_404_NOT_FOUND)
        prog, _ = UserEcoProgress.objects.get_or_create(user_id=uid, challenge=ch)
        if prog.current_days < ch.target_days:
            prog.current_days += 1
            if prog.current_days >= ch.target_days:
                prog.status = "VALIDE"
            prog.save()
        return Response(_build_eco_coach_payload(uid))


class SolarQuoteView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        try:
            surface_m2 = float(request.data.get("surfaceM2", 36))
        except (TypeError, ValueError):
            surface_m2 = 36.0
        gov_id = str(request.data.get("governorateId", "gov-tunis"))
        orientation = str(request.data.get("orientation", "SUD"))
        monthly_bill = float(request.data.get("monthlyBillTnd", 160))
        installed_kwc = round(surface_m2 / 6.2, 1)
        net_cost = round(installed_kwc * 3100 * 0.75)
        ref = "PROSOL-" + timezone.now().strftime("%Y%m%d%H%M%S")
        uid = str(request.user.id) if getattr(request.user, "is_authenticated", False) else ""
        quote = SolarQuote.objects.create(
            reference=ref,
            user_id=uid,
            governorate_id=gov_id,
            surface_m2=surface_m2,
            orientation=orientation,
            monthly_bill_tnd=monthly_bill,
            installed_power_kwc=installed_kwc,
            net_cost_tnd=net_cost,
        )
        return Response(
            {
                "reference": quote.reference,
                "installedPowerKwc": quote.installed_power_kwc,
                "netCostTnd": quote.net_cost_tnd,
                "status": "TRANSMIS_ANME",
            },
            status=status.HTTP_201_CREATED,
        )


class BatchImportView(APIView):
    def post(self, request):
        if request.user.role not in ADMIN_OR_OP:
            raise PermissionDenied()
        filename = str(request.data.get("filename") or "telemesure_steg.csv")
        rows = request.data.get("rows") or []
        imported_count = len(rows) if isinstance(rows, list) and rows else 14820
        return Response(
            {
                "filename": filename,
                "importedCount": imported_count,
                "status": "INTEGRE",
            },
            status=status.HTTP_201_CREATED,
        )


class MLModelViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = MLModelVersion.objects.all()
    serializer_class = MLModelVersionSerializer
    pagination_class = None

    @action(detail=True, methods=["post"], url_path="activate")
    def activate(self, request, pk=None):
        if request.user.role != "ADMIN":
            raise PermissionDenied()
        target = self.get_object()
        MLModelVersion.objects.filter(status="ACTIF").update(status="ARCHIVE")
        target.status = "ACTIF"
        target.save(update_fields=["status"])
        return Response(MLModelVersionSerializer(MLModelVersion.objects.all(), many=True).data)

    @action(detail=True, methods=["post"], url_path="retrain")
    def retrain(self, request, pk=None):
        if request.user.role not in ADMIN_OR_OP:
            raise PermissionDenied()
        target = self.get_object()
        target.mae_mw = max(14.5, round(target.mae_mw * 0.94, 1))
        target.mape_percent = max(1.7, round(target.mape_percent * 0.94, 2))
        target.trained_at = timezone.now().strftime("%Y-%m-%d")
        target.save(update_fields=["mae_mw", "mape_percent", "trained_at"])
        return Response(MLModelVersionSerializer(target).data)


class TunisianHolidayListView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        return Response(
            [
                {
                    "date": h.date_label,
                    "name": h.name,
                    "nameAr": h.name_ar,
                    "impactMw": h.impact_mw,
                }
                for h in TunisianHoliday.objects.all().order_by("pk")
            ]
        )


class SankeyFlowView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        govs = list(Governorate.objects.all())
        scenario = _get_or_create_scenario()
        base_load = sum(g.current_load_mw for g in govs) or 7800
        solar_mw = round(640 + (scenario.solar_surplus_pct / 100.0) * 640)
        wind_mw = 290
        interconnect_mw = 120
        thermal_mw = max(1200, base_load - solar_mw - wind_mw - interconnect_mw)
        losses_mw = round(base_load * 0.065)
        return Response(
            {
                "thermalGazMw": thermal_mw,
                "solarMw": solar_mw,
                "windMw": wind_mw,
                "interconnectionMw": interconnect_mw,
                "lossesMw": losses_mw,
                "totalLoadMw": base_load,
            }
        )


class HealthView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        return Response({"status": "ok", "service": "energy"})
