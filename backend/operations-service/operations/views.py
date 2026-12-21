from django.db.models import Q
from django.utils import timezone
from math import atan2, cos, radians, sin, sqrt
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView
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
from .serializers import (
    EquipmentRiskSerializer,
    FraudAlertSerializer,
    InterventionSerializer,
    NotificationSerializer,
    OutageSerializer,
    ScheduledTaskSerializer,
    WeatherSnapshotSerializer,
)

STAFF = {"ADMIN", "OPERATEUR", "TECHNICIEN"}
ADMIN_OR_OP = {"ADMIN", "OPERATEUR"}


def distance_km(lat1, lng1, lat2, lng2):
    if lat1 is None or lng1 is None or lat2 is None or lng2 is None:
        return None
    lat1, lng1, lat2, lng2 = map(float, (lat1, lng1, lat2, lng2))
    radius_km = 6371.0
    dlat = radians(lat2 - lat1)
    dlng = radians(lng2 - lng1)
    a = sin(dlat / 2) ** 2 + cos(radians(lat1)) * cos(radians(lat2)) * sin(dlng / 2) ** 2
    return radius_km * 2 * atan2(sqrt(a), sqrt(1 - a))


class OutageViewSet(viewsets.ModelViewSet):
    serializer_class = OutageSerializer
    pagination_class = None

    def get_permissions(self):
        if self.action in {"list", "retrieve"}:
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        role = getattr(self.request.user, "role", None)
        uid = str(getattr(self.request.user, "id", ""))
        qs = Outage.objects.all().order_by("-reported_at")
        if role == "CITOYEN":
            return qs.filter(reporter_id=uid)
        if role == "TECHNICIEN":
            return qs.filter(assigned_technician_id=uid)
        return qs

    def perform_create(self, serializer):
        uid = str(self.request.user.id)
        data = self.request.data
        lat = data.get("lat", data.get("latitude"))
        lng = data.get("lng", data.get("longitude"))
        if lat in (None, "") or lng in (None, ""):
            raise serializers.ValidationError({
                "coordinates": "La position GPS est obligatoire pour enregistrer le signalement."
            })
        serializer.save(
            reporter_id=uid,
            reference="INC-" + timezone.now().strftime("%Y%m%d%H%M%S"),
            latitude=lat,
            longitude=lng,
            outage_type=data.get("type", data.get("outage_type", "PANNE_TRANSFORMATEUR")),
            reported_by=data.get("reportedBy", data.get("reported_by", "Citoyen (Application)")),
        )

    @action(detail=True, methods=["patch", "put"], url_path="status")
    def update_status(self, request, pk=None):
        if request.user.role not in STAFF:
            raise PermissionDenied()
        obj = self.get_object()
        value = request.data.get("status")
        if value not in {"SIGNALE", "EN_COURS", "RESOLU"}:
            return Response({"detail": "Statut invalide"}, status=status.HTTP_400_BAD_REQUEST)
        obj.status = value
        if "notes" in request.data and request.data["notes"]:
            obj.notes = request.data["notes"]
        if value == "RESOLU":
            obj.resolved_at = timezone.now()
            obj.estimated_resolution = f"Résolu à {timezone.localtime().strftime('%H:%M')}"
        obj.save()
        return Response(self.get_serializer(obj).data)

    @action(detail=True, methods=["post"], url_path="assign")
    def assign_technician(self, request, pk=None):
        if request.user.role not in ADMIN_OR_OP:
            raise PermissionDenied()
        obj = self.get_object()
        tech_name = str(request.data.get("assignedTechnician") or request.data.get("technicianName") or "").strip()
        tech_id = str(request.data.get("technicianId") or "").strip()
        if not tech_name:
            return Response({"detail": "Nom du technicien requis."}, status=status.HTTP_400_BAD_REQUEST)
        tech_lat = request.data.get("technicianLat")
        tech_lng = request.data.get("technicianLng")
        if tech_lat not in (None, "") and tech_lng not in (None, ""):
            distance = distance_km(obj.latitude, obj.longitude, tech_lat, tech_lng)
            if distance is not None and distance > 20:
                return Response(
                    {"detail": "Technicien hors zone : affectation limitée à 20 km autour du signalement."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        obj.assigned_technician = tech_name
        obj.assigned_technician_id = tech_id
        obj.status = "EN_COURS"
        obj.save()
        if tech_id:
            Intervention.objects.get_or_create(
                outage=obj,
                technician_id=tech_id,
                defaults={
                    "title": f"Intervention sur {obj.reference}",
                    "equipment_type": obj.outage_type,
                    "governorate": obj.governorate,
                    "district": obj.district,
                    "priority": "HAUTE" if obj.severity == "MAJEURE" else "MOYENNE",
                    "description": obj.address,
                    "status": "PLANIFIEE",
                },
            )
        return Response(self.get_serializer(obj).data)


class InterventionViewSet(viewsets.ModelViewSet):
    serializer_class = InterventionSerializer
    pagination_class = None

    def get_queryset(self):
        q = Intervention.objects.all().order_by("-created_at")
        role = getattr(self.request.user, "role", None)
        uid = str(getattr(self.request.user, "id", ""))
        if role == "CITOYEN":
            return q.none()
        if role == "TECHNICIEN":
            return q.filter(technician_id=uid)
        return q

    def perform_create(self, serializer):
        if self.request.user.role not in ADMIN_OR_OP:
            raise PermissionDenied()
        serializer.save()

    @action(detail=True, methods=["patch", "post"], url_path="complete")
    def complete(self, request, pk=None):
        if request.user.role not in STAFF:
            raise PermissionDenied()
        obj = self.get_object()
        obj.status = "VALIDE"
        obj.completed_at = timezone.now()
        obj.save(update_fields=["status", "completed_at"])
        return Response(self.get_serializer(obj).data)


class FraudAlertViewSet(viewsets.ModelViewSet):
    serializer_class = FraudAlertSerializer
    pagination_class = None
    http_method_names = ["get", "post", "patch", "put", "head", "options"]

    def get_object(self):
        lookup = self.kwargs.get("pk", "")
        qs = self.get_queryset()
        if str(lookup).isdigit():
            obj = qs.filter(pk=int(lookup)).first()
        else:
            obj = qs.filter(Q(reference=lookup)).first()
        if not obj:
            from rest_framework.exceptions import NotFound
            raise NotFound("Alerte de fraude introuvable.")
        return obj

    def get_queryset(self):
        if self.request.user.role not in STAFF:
            raise PermissionDenied()
        return FraudAlert.objects.all().order_by("-detected_at")

    def perform_create(self, serializer):
        if self.request.user.role not in ADMIN_OR_OP:
            raise PermissionDenied()
        serializer.save(reference="FRD-" + timezone.now().strftime("%Y%m%d%H%M%S"))

    @action(detail=True, methods=["patch", "put"], url_path="status")
    def update_status(self, request, pk=None):
        if request.user.role not in STAFF:
            raise PermissionDenied()
        obj = self.get_object()
        value = request.data.get("status")
        if value not in {"NOUVEAU", "EN_INSPECTION", "VALIDE", "REJETE"}:
            return Response({"detail": "Statut invalide"}, status=status.HTTP_400_BAD_REQUEST)
        obj.status = value
        notes = request.data.get("inspectorNotes", request.data.get("inspector_notes"))
        if notes is not None:
            obj.inspector_notes = notes
        obj.save()
        return Response(self.get_serializer(obj).data)


class ScheduledTaskListView(APIView):
    def get(self, request):
        if request.user.role not in ADMIN_OR_OP:
            raise PermissionDenied()
        tasks = ScheduledTask.objects.all()
        logs = list(SchedulerLog.objects.all()[:40].values_list("entry", flat=True))
        return Response({"tasks": ScheduledTaskSerializer(tasks, many=True).data, "logs": logs})


class ScheduledTaskRunView(APIView):
    def post(self, request, pk):
        if request.user.role not in ADMIN_OR_OP:
            raise PermissionDenied()
        task = ScheduledTask.objects.filter(pk=pk).first()
        if not task:
            return Response({"detail": "Tâche introuvable."}, status=status.HTTP_404_NOT_FOUND)
        task.status = "SUCCESS"
        task.last_run = "À l'instant"
        task.execution_count += 1
        task.save(update_fields=["status", "last_run", "execution_count"])

        now_str = timezone.localtime().strftime("%H:%M:%S")
        SchedulerLog.objects.create(entry=f"[{now_str}] [MANUAL_TRIGGER] Exécution immédiate de: {task.name}")
        logs = list(SchedulerLog.objects.all()[:40].values_list("entry", flat=True))
        return Response({"task": ScheduledTaskSerializer(task).data, "logs": logs})


class WeatherListView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        return Response(WeatherSnapshotSerializer(WeatherSnapshot.objects.all(), many=True).data)


class WeatherDetailView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, gov_name):
        snap = WeatherSnapshot.objects.filter(governorate__iexact=gov_name).first()
        if not snap:
            return Response(
                {
                    "governorate": gov_name,
                    "temperatureC": 32,
                    "humidityPct": 50,
                    "windSpeedKmh": 20,
                    "directNormalIrradianceWm2": 840,
                    "weatherCode": 0,
                    "weatherDescription": "Ensoleillé & Ciel dégagé",
                    "weatherIcon": "wb_sunny",
                    "updatedAt": "Estimé",
                }
            )
        return Response(WeatherSnapshotSerializer(snap).data)


class WeatherRefreshView(APIView):
    def post(self, request):
        now_label = timezone.localtime().strftime("%H:%M")
        WeatherSnapshot.objects.all().update(updated_at_label=now_label)
        return Response(WeatherSnapshotSerializer(WeatherSnapshot.objects.all(), many=True).data)


class NotificationListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    def get(self, request):
        role = getattr(request.user, "role", None) if getattr(request.user, "is_authenticated", False) else None
        qs = Notification.objects.all()
        if role and role != "ADMIN":
            qs = qs.filter(Q(target_role="ALL") | Q(target_role=role))
        elif not role:
            qs = qs.filter(target_role="ALL")
        return Response(NotificationSerializer(qs[:50], many=True).data)

    def post(self, request):
        data = request.data
        notif = Notification.objects.create(
            title=data.get("title", "Notification STEG"),
            title_ar=data.get("titleAr", ""),
            message=data.get("message", ""),
            message_ar=data.get("messageAr", ""),
            notif_type=data.get("type", "INFO"),
            link=data.get("link", ""),
            target_role=data.get("targetRole", "ALL"),
        )
        return Response(NotificationSerializer(notif).data, status=status.HTTP_201_CREATED)


class NotificationReadView(APIView):
    permission_classes = [permissions.AllowAny]

    def patch(self, request, pk):
        notif = Notification.objects.filter(pk=pk).first()
        if not notif:
            return Response({"detail": "Notification introuvable."}, status=status.HTTP_404_NOT_FOUND)
        notif.read = True
        notif.save(update_fields=["read"])
        return Response(NotificationSerializer(notif).data)


class NotificationReadAllView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        Notification.objects.filter(read=False).update(read=True)
        return Response({"status": "ok"})


class EquipmentRiskListView(APIView):
    def get(self, request):
        if request.user.role not in STAFF:
            raise PermissionDenied()
        return Response(EquipmentRiskSerializer(EquipmentRisk.objects.all(), many=True).data)


class EquipmentRiskScheduleView(APIView):
    def post(self, request, pk):
        if request.user.role not in ADMIN_OR_OP:
            raise PermissionDenied()
        eq = EquipmentRisk.objects.filter(pk=pk).first()
        if not eq:
            return Response({"detail": "Équipement introuvable."}, status=status.HTTP_404_NOT_FOUND)
        eq.planned_maintenance = "Intervention immédiate planifiée"
        eq.save(update_fields=["planned_maintenance"])
        Intervention.objects.create(
            technician_id="3",
            title=eq.name,
            equipment_type=eq.equipment_type,
            governorate=eq.governorate,
            district=eq.governorate,
            priority="HAUTE",
            status="EN_COURS",
            description=eq.recommendation,
        )
        return Response(EquipmentRiskSerializer(eq).data)


class OutageNlpExtractView(APIView):
    def post(self, request):
        if request.user.role not in ADMIN_OR_OP:
            raise PermissionDenied()
        text = str(request.data.get("text") or "").strip()
        is_ar = any(tok in text for tok in ("تعلن", "أريانة", "الكهرباء", "انقطاع"))
        if is_ar:
            return Response(
                {
                    "governorate": "Ariana (أريانة)",
                    "district": "Cité Ennasr 2 (حي النصر 2)",
                    "date": "Dimanche 20 Octobre 2025",
                    "timeSlot": "08h00 - 13h00 (5 heures)",
                    "affectedHomes": 1420,
                    "reason": "Maintenance préventive périodique réseau MT (أشغال صيانة دورية)",
                }
            )
        gov = "Tunis"
        for candidate in ("Ariana", "Ben Arous", "Sousse", "Sfax", "Bizerte", "Nabeul", "Kairouan"):
            if candidate.lower() in text.lower():
                gov = candidate
                break
        return Response(
            {
                "governorate": gov,
                "district": "El Menzah 9 & Cité Ennasr 1" if "Menzah" in text else f"Secteur Central {gov}",
                "date": "Mardi 22 Octobre 2025",
                "timeSlot": "07h30 - 12h00 (4h30)",
                "affectedHomes": 2150,
                "reason": "Remplacement de sectionneur HTA et sécurisation poste sous-station",
            }
        )


class HealthView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        return Response({"status": "ok", "service": "operations"})
