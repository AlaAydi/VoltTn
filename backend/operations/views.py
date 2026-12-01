import random
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.permissions import AllowAny
from datetime import datetime


# ===== OUTAGE SERVICE =====
MOCK_OUTAGES = [
    {"id": "out-01", "reference": "INC-2025-0811", "governorate": "Tunis", "district": "Belvedere", "address": "Avenue de la Liberté, Tunis", "lat": 36.8189, "lng": 10.1798, "type": "PANNE_TRANSFORMATEUR", "status": "EN_COURS", "severity": "MAJEURE", "reportedAt": "Aujourd'hui à 11:20", "estimatedResolution": "16:30", "affectedCustomers": 1420, "reportedBy": "Télémesure SCADA", "assignedTechnician": "Karim Trabelsi"},
    {"id": "out-02", "reference": "INC-2025-0812", "governorate": "Ariana", "district": "Ennasr 2", "address": "Avenue Hédi Nouira, Ennasr 2", "lat": 36.8711, "lng": 10.1583, "type": "LIGNE_COUPEE", "status": "SIGNALE", "severity": "MOYENNE", "reportedAt": "Aujourd'hui à 13:45", "estimatedResolution": "17:00", "affectedCustomers": 680, "reportedBy": "Citoyen"},
    {"id": "out-03", "reference": "INC-2025-0813", "governorate": "Ben Arous", "district": "Zone Industrielle", "address": "Rue de l'Usine, Mégrine", "lat": 36.7682, "lng": 10.2312, "type": "SURCHARGE_RESEAU", "status": "EN_COURS", "severity": "MAJEURE", "reportedAt": "Aujourd'hui à 12:10", "estimatedResolution": "15:45", "affectedCustomers": 2100, "reportedBy": "Capteur IoT"},
]


@api_view(["GET"])
@permission_classes([AllowAny])
def outages(request):
    """Get all outage reports"""
    import random
    result = []
    for o in MOCK_OUTAGES:
        result.append({**o, "affectedCustomers": o["affectedCustomers"] + random.randint(-50, 50)})
    return Response(result)


@api_view(["POST"])
@permission_classes([AllowAny])
def report_outage(request):
    """Report a new outage"""
    outage = {
        "id": f"out-{datetime.now().strftime('%S')}",
        "reference": f"Inc-{datetime.now().strftime('%Y%m%d')}",
        "governorate": request.data.get("governorate", "Tunis"),
        "district": request.data.get("district", "Centre"),
        "address": request.data.get("address", ""),
        "lat": request.data.get("lat", 36.8065),
        "lng": request.data.get("lng", 10.1815),
        "type": request.data.get("type", "AUTRE"),
        "status": "SIGNALE",
        "severity": request.data.get("severity", "MOYENNE"),
        "reportedAt": "À l'instant",
        "estimatedResolution": "En cours d'évaluation",
        "affectedCustomers": request.data.get("affectedCustomers", 1),
        "reportedBy": request.data.get("reportedBy", "Citoyen"),
        "notes": request.data.get("notes", "Signalement enregistré"),
    }
    MOCK_OUTAGES.append(outage)
    return Response(outage)


@api_view(["PUT"])
@permission_classes([AllowAny])
def update_outage_status(request, outage_id):
    """Update outage status"""
    for o in MOCK_OUTAGES:
        if o["id"] == outage_id:
            o["status"] = request.data.get("status", o["status"])
            o["notes"] = request.data.get("notes", o["notes"])
            o["assignedTechnician"] = request.data.get("assignedTechnician", o.get("assignedTechnician", ""))
            return Response(o)
    return Response({"error": "Outage not found"}, status=404)


@api_view(["POST"])
@permission_classes([AllowAny])
def assign_technician(request, outage_id):
    """Assign technician to outage"""
    for o in MOCK_OUTAGES:
        if o["id"] == outage_id:
            o["assignedTechnician"] = request.data.get("technician", "")
            o["status"] = "EN_COURS"
            return Response(o)
    return Response({"error": "Outage not found"}, status=404)


# ===== FRAUD SERVICE =====
MOCK_FRAUDS = [
    {"id": "FRD-2025-0001", "meterId": "MTR-TUN-3001", "customerName": "Abonné #10420", "governorate": "Tunis", "address": "Zone Résidentielle Tunis", "suspicionScore": 92, "severity": "CRITIQUE", "status": "NOUVEAU", "anomalyType": "Bypass compteur", "detectionDate": "2025-10-15"},
    {"id": "FRD-2025-0002", "meterId": "MTR-ARI-3002", "customerName": "Abonné #10451", "governorate": "Ariana", "address": "Zone Résidentielle Ariana", "suspicionScore": 78, "severity": "MOYENNE", "status": "EN_INSPECTION", "anomalyType": "Consommation nocturne", "detectionDate": "2025-10-14"},
]


@api_view(["GET"])
@permission_classes([AllowAny])
def fraud_alerts(request):
    """Get fraud alerts"""
    import random
    result = []
    for f in MOCK_FRAUDS:
        result.append({**f, "suspicionScore": min(99, max(45, f["suspicionScore"] + random.randint(-5, 5)))})
    return Response(result)


@api_view(["PUT"])
@permission_classes([AllowAny])
def update_fraud_status(request, alert_id):
    """Update fraud alert status"""
    for f in MOCK_FRAUDS:
        if f["id"] == alert_id:
            f["status"] = request.data.get("status", f["status"])
            f["inspectorNotes"] = request.data.get("notes", f.get("inspectorNotes", ""))
            return Response(f)
    return Response({"error": "Fraud alert not found"}, status=404)


# ===== WEATHER SERVICE =====
MOCK_WEATHER = {
    "Tunis": {"temperatureC": 32, "humidityPct": 45, "windSpeedKmh": 18, "weatherCode": 0, "weatherDescription": "Ensoleillé", "weatherIcon": "wb_sunny"},
    "Sousse": {"temperatureC": 31, "humidityPct": 55, "windSpeedKmh": 22, "weatherCode": 0, "weatherDescription": "Ensoleillé", "weatherIcon": "wb_sunny"},
    "Sfax": {"temperatureC": 33, "humidityPct": 48, "windSpeedKmh": 16, "weatherCode": 0, "weatherDescription": "Très ensoleillé", "weatherIcon": "wb_sunny"},
}


@api_view(["GET"])
@permission_classes([AllowAny])
def weather(request, gov_name="Tunis"):
    """Get weather for governorate"""
    gov = MOCK_WEATHER.get(gov_name, MOCK_WEATHER["Tunis"])
    import random
    return Response({**gov, "temperatureC": round(random.uniform(25, 45), 1), "updatedAt": "À l'instant"})


@api_view(["POST"])
@permission_classes([AllowAny])
def refresh_weather(request):
    """Refresh weather"""
    import random
    governors = ["Tunis", "Sousse", "Sfax", "Bizerte", "Tozeur", "Gabès", "Kairouan", "Nabeul"]
    result = {}
    for g in governors:
        result[g] = {
            "temperatureC": round(random.uniform(25, 45), 1),
            "humidityPct": random.randint(30, 70),
            "windSpeedKmh": random.randint(10, 30),
            "weatherCode": random.randint(0, 2),
            "weatherDescription": ["Ensoleillé", "Partiellement voilé", "Pluie légère"][random.randint(0, 2)],
            "weatherIcon": ["wb_sunny", "partly_cloudy_day", "rainy"][random.randint(0, 2)],
            "updatedAt": "À l'instant"
        }
    return Response(result)


# ===== SCHEDULER SERVICE =====
@api_view(["GET"])
@permission_classes([AllowAny])
def tasks(request):
    """Get system scheduler tasks"""
    import random
    base_tasks = [
        {"id": "task-weather-sync", "name": "Synchronisation Météo", "frequency": "Toutes les heures", "status": "SUCCESS", "executionCount": 1428},
        {"id": "task-load-forecast", "name": "Prévision Charge IA", "frequency": "Toutes les 30 min", "status": "SUCCESS", "executionCount": 3890},
        {"id": "task-threshold-check", "name": "Surveillance Seuils", "frequency": "Toutes les 15 min", "status": "SUCCESS", "executionCount": 5210},
    ]
    return Response(base_tasks)