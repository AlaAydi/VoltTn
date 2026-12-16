from django.db.models import Q
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import FraudAlert, Intervention, Outage, ScheduledTask, SchedulerLog, WeatherSnapshot
from .serializers import (
    FraudAlertSerializer,
    InterventionSerializer,
    OutageSerializer,
    ScheduledTaskSerializer,
    WeatherSnapshotSerializer,
)

STAFF = {"ADMIN", "OPERATEUR", "TECHNICIEN"}
ADMIN_OR_OP = {"ADMIN", "OPERATEUR"}


class OutageViewSet(viewsets.ModelViewSet):
    serializer_class = OutageSerializer
    pagination_class = None

    def get_permissions(self):
        if self.action in {"list", "retrieve"}:
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        return Outage.objects.all().order_by("-reported_at")

    def perform_create(self, serializer):
        uid = str(self.request.user.id)
        data = self.request.data
        serializer.save(
            reporter_id=uid,
            reference="INC-" + timezone.now().strftime("%Y%m%d%H%M%S"),
            latitude=data.get("lat", data.get("latitude", 36.8065)),
            longitude=data.get("lng", data.get("longitude", 10.1815)),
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
        if not tech_name:
            return Response({"detail": "Nom du technicien requis."}, status=status.HTTP_400_BAD_REQUEST)
        obj.assigned_technician = tech_name
        obj.assigned_technician_id = str(request.data.get("technicianId", ""))
        obj.status = "EN_COURS"
        obj.save()
        return Response(self.get_serializer(obj).data)


class InterventionViewSet(viewsets.ModelViewSet):
    serializer_class = InterventionSerializer
    pagination_class = None

    def get_queryset(self):
        q = Intervention.objects.all().order_by("-created_at")
        if self.request.user.role == "CITOYEN":
            return q.none()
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


class HealthView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        return Response({"status": "ok", "service": "operations"})
