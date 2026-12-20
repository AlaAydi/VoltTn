import math
from django.core.management.base import BaseCommand
from operations.models import (
    EquipmentRisk,
    FraudAlert,
    Intervention,
    Notification,
    Outage,
    ScheduledTask,
    SchedulerLog,
    WeatherSnapshot,
)

INITIAL_OUTAGES = [
    ("INC-2025-0811", "Tunis", "Belvédère / Mutuelleville", "Avenue de la Liberté, Tunis", 36.8189, 10.1798, "PANNE_TRANSFORMATEUR", "EN_COURS", "MAJEURE", "16:30", 1420, "Télémesure SCADA Poste Central", "Karim Trabelsi", "Remplacement d'un disjoncteur moyenne tension 30kV en cours d'acheminement."),
    ("INC-2025-0812", "Ariana", "Ennasr 2", "Avenue Hédi Nouira, Ennasr 2", 36.8711, 10.1583, "LIGNE_COUPEE", "SIGNALE", "MOYENNE", "17:00", 680, "Citoyen (Signalement App)", "", "Câble aérien endommagé suite à des travaux de voirie."),
    ("INC-2025-0813", "Ben Arous", "Zone Industrielle Mégrine", "Rue de l'Usine, Mégrine Riadh", 36.7682, 10.2312, "SURCHARGE_RESEAU", "EN_COURS", "MAJEURE", "15:45", 2100, "Capteur IoT Smart Grid", "Équipe Mobile Nord-Est", "Délestage tournant préventif activé pour protéger le transformateur principal."),
    ("INC-2025-0814", "Sousse", "Sousse Ville / Khezama", "Route Touristique, Sousse", 35.8456, 10.6125, "MAINTENANCE_PREVENTIVE", "RESOLU", "MINEURE", "Résolu à 10:15", 350, "Planification Réseau Sousse", "Slim Ben Amor", "Élagage d'arbres à proximité de la ligne 10kV terminé sans incident."),
    ("INC-2025-0815", "Sfax", "Route de Téniour Km 4", "Ceinture Bourguiba, Sfax", 34.7645, 10.7412, "INTEMPERIES", "EN_COURS", "MOYENNE", "18:00", 920, "Centre d'Appels STEG", "Mounir Chaari", "Fort vent de sirocco ayant provoqué un court-circuit sur l'isolateur."),
    ("INC-2025-0816", "Bizerte", "Corniche de Bizerte", "Boulevard Hassan Nouri, Bizerte", 37.2834, 9.8789, "PANNE_TRANSFORMATEUR", "SIGNALE", "MINEURE", "18:30", 180, "Citoyen (Signalement App)", "", "Bruit anormal et étincelles signalés sur le poste de quartier."),
    ("INC-2025-0817", "Nabeul", "Hammamet Nord", "Avenue de la Paix, Hammamet", 36.4124, 10.6289, "MAINTENANCE_PREVENTIVE", "RESOLU", "MINEURE", "Résolu à 17:30", 220, "District Nabeul", "Khaled Jlassi", "Remplacement d'un câble souterrain vieillissant."),
    ("INC-2025-0818", "Kairouan", "Médina / Bab El Jalladine", "Rue Ali Belhaouane, Kairouan", 35.6721, 10.1012, "SURCHARGE_RESEAU", "SIGNALE", "MOYENNE", "19:00", 850, "Poste HT Kairouan-Ouest", "", "Forte demande en climatisation due à 42°C mesurés."),
]

OTHER_GOVS = [
    "Monastir", "Mahdia", "Gabès", "Médenine", "Gafsa", "Jendouba", "Béja", "Le Kef",
    "Siliana", "Zaghouan", "Tozeur", "Kébili", "Tataouine", "Sidi Bouzid", "Kasserine", "Manouba",
]

FRAUD_GOVS = ["Tunis", "Sfax", "Sousse", "Ben Arous", "Nabeul", "Ariana", "Bizerte", "Kairouan", "Gabès", "Monastir"]
ANOMALY_TYPES = [
    "Bypass compteur (dérivation de phase)",
    "Chute de consommation brutale post-canicule",
    "Consommation nulle en journée / forte la nuit",
    "Index figé malgré activité déclarée",
    "Inversion de polarité du tore de mesure",
    "Sous-comptage suspect sur abonnement triphasé",
]

TASKS = [
    ("task-weather-sync", "Synchronisation Météo Open-Meteo", "مزامنة الطقس اليومي", "Récupère la température, l'humidité et l'irradiance DNI pour les 24 gouvernorats.", "Toutes les heures & à 05:00", "Dans 14 min", "Il y a 46 min", "SUCCESS", 1428, "routine"),
    ("task-load-forecast", "Calcul Prévisions de Charge IA (H+1 & J+7)", "حساب توقعات الأحمال بالذكاء الاصطناعي", "Modèle LightGBM v2.4 pour estimer les pics de consommation et la réserve de puissance.", "Toutes les 30 minutes", "Dans 8 min", "Il y a 22 min", "SUCCESS", 3890, "trending_up"),
    ("task-meter-batch-scoring", "Scoring Nocturne Anti-Fraude par Lots", "معالجة شبهات التلاعب بالعدادات", "Analyse les courbes de charge de 100 000 compteurs et calcule les valeurs SHAP.", "Quotidien à 02:00", "Demain à 02:00", "Aujourd'hui à 02:00", "IDLE", 365, "security"),
    ("task-threshold-check", "Surveillance Seuils Personnels & Surcharges", "مراقبة تجاوز السقف وتنبيه المواطنين", "Détecte les dépassements des seuils citoyens et génère les alertes automatiques.", "Toutes les 15 minutes", "Dans 3 min", "Il y a 12 min", "SUCCESS", 5210, "notification_important"),
    ("task-outage-clustering", "Regroupement & Déduplication des Coupures", "دمج بلاغات الانقطاع المتقاربة لمنع التكرار", "Regroupe les signalements citoyens distants de moins de 500m sur le même poste HT/MT.", "Temps réel continu (Event-driven)", "À l'écoute (continu)", "Il y a 5 min", "SUCCESS", 780, "hub"),
    ("task-power-restored-notifier", "Notification Automatique de Rétablissement", "إشعار فوري بعودة التيار للمواطنين", "Diffuse un push et un email dès qu'une intervention terrain est clôturée.", "Instantané lors du statut RÉSOLU", "En attente d'événement", "Il y a 1 h", "IDLE", 412, "mark_email_read"),
]

INITIAL_LOGS = [
    "[09:20:14] SYSTEM_DAEMON: Initialisation de la boucle planifiée VoltTN Daemon v2.4",
    "[09:20:15] WEATHER_SYNC: 24 gouvernorats interrogés avec succès via Open-Meteo",
    "[09:21:00] ML_FORECAST: Prédiction nationale H+1 calculée : 3 710 MW (marge 23%)",
    "[09:22:30] CLUSTERING: 3 signalements consolidés sous la référence INC-2025-0811",
    "[09:25:00] THRESHOLDS: 14 notifications de dépassement émises aux foyers abonnés",
]

INITIAL_WEATHER = [
    ("Tunis", 32, 45, 18, 820, 0, "Ensoleillé / Chaleur estivale", "wb_sunny", "Temps réel"),
    ("Sousse", 31, 55, 22, 850, 0, "Ensoleillé / Brise marine", "wb_sunny", "Temps réel"),
    ("Sfax", 33, 48, 16, 870, 0, "Très ensoleillé", "wb_sunny", "Temps réel"),
    ("Tozeur", 41, 18, 24, 980, 0, "Canicule désertique & Solaire maximal", "local_fire_department", "Temps réel"),
    ("Bizerte", 29, 58, 20, 790, 1, "Partiellement voilé", "partly_cloudy_day", "Temps réel"),
    ("Kairouan", 37, 32, 15, 900, 0, "Chaleur sèche & Ensoleillé", "wb_sunny", "Temps réel"),
    ("Gabès", 34, 46, 19, 890, 0, "Ensoleillé", "wb_sunny", "Temps réel"),
    ("Nabeul", 30, 52, 21, 830, 0, "Brise côtière ensoleillée", "wb_sunny", "Temps réel"),
]


INITIAL_EQUIPMENT_RISKS = [
    ("eq-01", "Poste HT 225kV Radès", "Sous-Station Électrique", "Ben Arous", 58, "CRITIQUE", "22 Oct 2025", "Remplacement disjoncteur SF6 sous 48h"),
    ("eq-02", "Transformateur MT 630kVA Belvédère", "Poste Transformateur", "Tunis", 72, "MOYEN", "Aujourd'hui 14h", "Filtration de l'huile diélectrique"),
    ("eq-03", "Départ Aérien 30kV Métline", "Ligne Moyenne Tension", "Bizerte", 84, "FAIBLE", "30 Oct 2025", "Inspection par drone des isolateurs"),
    ("eq-04", "Centrale Ghannouch Turbine 1", "Groupe Turbo-Gaz", "Gabès", 76, "MOYEN", "05 Nov 2025", "Révision standard des injecteurs"),
]

INITIAL_NOTIFICATIONS = [
    ("Alerte Pic de Consommation", "تنبيه ذروة الاستهلاك", "Pic estival prévu entre 13h et 16h sur le Grand Tunis. Modérez la climatisation.", "ذروة صيفية مرتقبة بين الساعة 13 و16 بتونس الكبرى. يرجى تعديل المكيفات.", "WARNING", "/citoyen/tips", "ALL", False),
    ("Réseau Sousse Rétabli", "إعادة تشغيل شبكة سوسة", "L'incident au poste Sousse-Sud a été résolu avec succès par les équipes d'intervention.", "تم إصلاح العطب في محطة سوسة الجنوبية بنجاح من قبل الفرق الميدانية.", "SUCCESS", "/outages", "ALL", False),
    ("Nouvelle Anomalie Détectée", "اكتشاف شبهة تجاوز جديدة", "Score SHAP 92% détecté sur le compteur MTR-SFX-3312 (Gouvernorat de Sfax).", "درجة اشتباه 92% على العداد MTR-SFX-3312 بولاية صفاقس.", "ALERT", "/operateur/fraud", "OPERATEUR", True),
    ("Production Solaire Optimale", "إنتاج شمسي قياسي", "Ensoleillement exceptionnel aujourd'hui dans le Sud (Tozeur, Tataouine) : +18% de rendement.", "إشعاع شمسي استثنائي اليوم بالجنوب: +18% في المردودية.", "INFO", "/solar", "ALL", True),
]


class Command(BaseCommand):
    help = "Seed outages, fraud alerts, interventions, scheduler tasks, notifications, equipment risks, and weather."

    def handle(self, *args, **options):
        for eq in INITIAL_EQUIPMENT_RISKS:
            EquipmentRisk.objects.get_or_create(
                id=eq[0],
                defaults={
                    "name": eq[1], "equipment_type": eq[2], "governorate": eq[3],
                    "health_index_pct": eq[4], "failure_risk": eq[5],
                    "planned_maintenance": eq[6], "recommendation": eq[7],
                },
            )

        if Notification.objects.count() == 0:
            for n in INITIAL_NOTIFICATIONS:
                Notification.objects.create(
                    title=n[0], title_ar=n[1], message=n[2], message_ar=n[3],
                    notif_type=n[4], link=n[5], target_role=n[6], read=n[7],
                )
        if Outage.objects.count() == 0:
            for item in INITIAL_OUTAGES:
                Outage.objects.create(
                    reference=item[0], reporter_id="1", governorate=item[1], district=item[2],
                    address=item[3], latitude=item[4], longitude=item[5], outage_type=item[6],
                    status=item[7], severity=item[8], estimated_resolution=item[9],
                    affected_customers=item[10], reported_by=item[11], assigned_technician=item[12],
                    notes=item[13],
                )
            for i in range(9, 31):
                gov = OTHER_GOVS[i % len(OTHER_GOVS)]
                Outage.objects.create(
                    reference=f"INC-2025-08{i + 10}",
                    reporter_id="1",
                    governorate=gov,
                    district=f"Secteur Centre {gov}",
                    address=f"Rue Principale, {gov}",
                    latitude=round(35.0 + (math.sin(i) * 1.6), 6),
                    longitude=round(9.8 + (math.cos(i) * 0.9), 6),
                    outage_type="PANNE_TRANSFORMATEUR" if i % 4 == 0 else ("LIGNE_COUPEE" if i % 3 == 0 else "MAINTENANCE_PREVENTIVE"),
                    status="RESOLU" if i % 3 == 0 else ("EN_COURS" if i % 2 == 0 else "SIGNALE"),
                    severity="MAJEURE" if i % 5 == 0 else ("MOYENNE" if i % 2 == 0 else "MINEURE"),
                    estimated_resolution=f"{16 + (i % 4)}:00",
                    affected_customers=120 + (i * 45),
                    reported_by="Capteur IoT" if i % 2 == 0 else "Citoyen",
                    assigned_technician="Karim Trabelsi" if i % 3 == 0 else ("Équipe de garde" if i % 2 == 0 else ""),
                    notes=f"Intervention programmée sur réseau local {gov}.",
                )

        if FraudAlert.objects.count() == 0:
            for i in range(1, 51):
                gov = FRAUD_GOVS[i % len(FRAUD_GOVS)]
                score = min(99, max(45, round(98 - (i * 1.1) + (math.sin(i) * 8))))
                sev = "CRITIQUE" if score >= 80 else ("MOYENNE" if score >= 65 else "FAIBLE")
                st = "NOUVEAU" if i <= 6 else ("EN_INSPECTION" if i <= 18 else ("VALIDE" if i % 2 == 0 else "REJETE"))
                drop = round(40 + (score * 0.45))
                loss = round((drop * 18) + (i * 35))
                shap_factors = [
                    {"name": "drop_pct", "nameFr": "Chute brutale de kWh", "impactScore": round(0.35 + (drop / 200), 2), "description": f"Baisse de charge de {drop}% par rapport au profil saisonnier", "observedValue": f"-{drop}%", "referenceValue": "± 5%"},
                    {"name": "night_ratio", "nameFr": "Ratio consommation nocturne", "impactScore": round(0.20 + (i % 3) * 0.08, 2), "description": "Consommation disproportionnée entre 01h et 05h", "observedValue": f"{45 + (i % 20)}%", "referenceValue": "12% moyenne"},
                    {"name": "temp_correlation", "nameFr": "Décorrélation météo", "impactScore": round(0.15 + (i % 2) * 0.05, 2), "description": f"Absence de hausse lors des pics de canicule à {gov}", "observedValue": "R = -0.12", "referenceValue": "R > +0.75"},
                    {"name": "neighborhood_var", "nameFr": "Écart aux voisins directs", "impactScore": round(0.12 + (score / 400), 2), "description": "Consommation 3.8x inférieure aux abonnés mitoyens de même surface", "observedValue": "110 kWh/m", "referenceValue": "420 kWh/m"},
                ]
                FraudAlert.objects.create(
                    reference=f"FRD-2025-{i:04d}",
                    meter_number=f"MTR-{gov[:3].upper()}-{3000 + i * 27}",
                    customer_name=f"Abonné #{10420 + i * 31}",
                    customer_reference=f"CLI-{10420 + i * 31}",
                    governorate=gov,
                    address=f"Zone Résidentielle Secteur {(i % 7) + 1}, {gov}",
                    suspicion_score=score,
                    severity=sev,
                    status=st,
                    kwh_drop_percentage=drop,
                    estimated_loss_tnd=loss,
                    anomaly_type=ANOMALY_TYPES[i % len(ANOMALY_TYPES)],
                    shap_factors=shap_factors,
                    inspector_notes="Équipe technique mandatée pour vérification du scellé physique." if st == "EN_INSPECTION" else "",
                    detection_date=f"2025-10-{max(1, 16 - (i // 3)):02d}",
                )

        if Intervention.objects.count() == 0:
            Intervention.objects.create(technician_id="3", title="Poste MT/BT Belvédère", equipment_type="Transformateur 630 kVA", governorate="Tunis", district="Belvédère", priority="HAUTE", status="EN_COURS", description="Contrôle niveau d'huile diélectrique et resserrage des bornes MT.")
            Intervention.objects.create(technician_id="3", title="Départ Aérien 30kV Ennasr", equipment_type="Ligne Moyenne Tension", governorate="Ariana", district="Ennasr 2", priority="MOYENNE", status="PLANIFIEE", description="Élagage préventif des eucalyptus à proximité de la portée 12-14.")
            Intervention.objects.create(technician_id="3", title="Sous-Station Mégrine Riadh", equipment_type="Disjoncteur SF6", governorate="Ben Arous", district="Mégrine", priority="MOYENNE", status="PLANIFIEE", description="Vérification de la pression de gaz SF6 et contacts auxiliaires.")

        for t in TASKS:
            ScheduledTask.objects.get_or_create(
                id=t[0],
                defaults={
                    "name": t[1], "name_ar": t[2], "description": t[3], "frequency": t[4],
                    "next_run": t[5], "last_run": t[6], "status": t[7], "execution_count": t[8], "icon": t[9],
                },
            )

        if SchedulerLog.objects.count() == 0:
            for entry in INITIAL_LOGS:
                SchedulerLog.objects.create(entry=entry)

        for w in INITIAL_WEATHER:
            WeatherSnapshot.objects.get_or_create(
                governorate=w[0],
                defaults={
                    "temperature_c": w[1], "humidity_pct": w[2], "wind_speed_kmh": w[3],
                    "direct_normal_irradiance_wm2": w[4], "weather_code": w[5],
                    "weather_description": w[6], "weather_icon": w[7], "updated_at_label": w[8],
                },
            )

        self.stdout.write(self.style.SUCCESS("Operations seed OK (30 outages, 50 fraud alerts, 6 tasks, weather)."))
