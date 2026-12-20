from datetime import date, timedelta
from django.core.management.base import BaseCommand
from django.utils import timezone
from energy.models import (
    ConsumptionSeriesPoint,
    EcoChallenge,
    EnergyTip,
    Governorate,
    GridScenario,
    Invoice,
    MLModelVersion,
    Meter,
    Reading,
    TunisianHoliday,
)

GOVERNORATES = [
    ("gov-tunis", "Tunis", "تونس", "TN-11", 36.8065, 10.1815, 950, 780, 890, 850, "ELEVEE", 32, 5.6, [520, 480, 460, 470, 530, 640, 710, 750, 780, 810, 840, 890, 860, 820, 800, 780, 750, 720, 700, 680, 640, 600, 560, 530]),
    ("gov-ariana", "Ariana", "أريانة", "TN-12", 36.8665, 10.1956, 480, 360, 430, 440, "NORMAL", 31, 5.5, [240, 220, 210, 220, 250, 310, 340, 350, 360, 380, 410, 430, 410, 390, 370, 360, 340, 330, 320, 300, 290, 270, 250, 240]),
    ("gov-benarous", "Ben Arous", "بن عروس", "TN-13", 36.7531, 10.2189, 620, 540, 590, 530, "SURCHARGE", 33, 5.6, [320, 300, 290, 310, 380, 460, 510, 530, 540, 560, 580, 590, 570, 550, 540, 530, 500, 480, 460, 430, 400, 380, 350, 330]),
    ("gov-manouba", "Manouba", "منوبة", "TN-14", 36.8081, 10.0972, 340, 230, 290, 300, "NORMAL", 32, 5.7, [150, 140, 135, 140, 160, 200, 220, 230, 230, 250, 270, 290, 270, 260, 240, 230, 220, 210, 200, 190, 180, 170, 160, 150]),
    ("gov-nabeul", "Nabeul", "نابل", "TN-21", 36.4561, 10.7376, 580, 470, 530, 500, "ELEVEE", 30, 5.8, [280, 260, 250, 260, 300, 380, 420, 450, 470, 500, 520, 530, 510, 490, 470, 460, 440, 420, 400, 380, 350, 330, 300, 280]),
    ("gov-zaghouan", "Zaghouan", "زغوان", "TN-22", 36.4029, 10.1429, 260, 170, 210, 230, "NORMAL", 33, 5.8, [110, 100, 95, 100, 120, 150, 165, 170, 170, 185, 200, 210, 200, 190, 180, 170, 160, 150, 140, 135, 130, 125, 115, 110]),
    ("gov-bizerte", "Bizerte", "بنزرت", "TN-23", 37.2744, 9.8739, 510, 390, 460, 420, "NORMAL", 29, 5.4, [250, 230, 220, 230, 270, 340, 370, 390, 390, 420, 445, 460, 440, 420, 400, 390, 370, 350, 335, 315, 295, 280, 265, 250]),
    ("gov-beja", "Béja", "باجة", "TN-31", 36.7256, 9.1817, 290, 195, 245, 250, "NORMAL", 34, 5.7, [120, 110, 105, 110, 135, 170, 190, 195, 195, 215, 235, 245, 230, 220, 210, 195, 185, 175, 165, 155, 145, 135, 125, 120]),
    ("gov-jendouba", "Jendouba", "جندوبة", "TN-32", 36.5011, 8.7802, 270, 180, 230, 240, "NORMAL", 33, 5.5, [110, 100, 95, 100, 120, 155, 175, 180, 180, 200, 220, 230, 215, 205, 195, 180, 170, 160, 150, 140, 130, 120, 115, 110]),
    ("gov-kef", "Le Kef", "الكاف", "TN-33", 36.1742, 8.7049, 240, 160, 200, 210, "NORMAL", 34, 5.8, [100, 90, 85, 90, 110, 140, 155, 160, 160, 175, 190, 200, 190, 180, 170, 160, 150, 140, 130, 125, 120, 110, 105, 100]),
    ("gov-siliana", "Siliana", "سليانة", "TN-34", 36.0849, 9.3708, 210, 135, 175, 185, "NORMAL", 35, 5.9, [85, 75, 70, 75, 90, 115, 130, 135, 135, 150, 165, 175, 165, 155, 145, 135, 125, 120, 110, 105, 100, 95, 90, 85]),
    ("gov-kairouan", "Kairouan", "القيروان", "TN-41", 35.6781, 10.0963, 410, 310, 375, 360, "NORMAL", 37, 6.3, [190, 180, 170, 180, 210, 265, 295, 310, 310, 335, 360, 375, 360, 345, 330, 310, 295, 280, 260, 240, 225, 210, 200, 190]),
    ("gov-kasserine", "Kasserine", "القصرين", "TN-42", 35.1676, 8.8365, 330, 220, 280, 290, "NORMAL", 36, 6.3, [140, 130, 125, 130, 155, 190, 210, 220, 220, 245, 265, 280, 265, 250, 235, 220, 205, 195, 185, 175, 165, 155, 145, 140]),
    ("gov-sidibouzid", "Sidi Bouzid", "سيدي بوزيد", "TN-43", 35.0382, 9.4858, 310, 205, 260, 275, "NORMAL", 36, 6.4, [130, 120, 115, 120, 145, 175, 195, 205, 205, 225, 245, 260, 245, 235, 220, 205, 195, 185, 175, 160, 150, 140, 135, 130]),
    ("gov-sousse", "Sousse", "سوسة", "TN-51", 35.8256, 10.63699, 750, 620, 710, 650, "ELEVEE", 32, 6.0, [380, 350, 340, 350, 420, 520, 580, 610, 620, 660, 690, 710, 680, 660, 640, 620, 590, 560, 530, 500, 460, 430, 400, 380]),
    ("gov-monastir", "Monastir", "المنستير", "TN-52", 35.7779, 10.8262, 540, 430, 495, 480, "NORMAL", 31, 6.0, [260, 240, 230, 240, 290, 360, 410, 430, 430, 460, 480, 495, 475, 455, 440, 430, 410, 390, 370, 350, 320, 300, 280, 260]),
    ("gov-mahdia", "Mahdia", "المهدية", "TN-53", 35.5047, 11.0622, 360, 260, 315, 320, "NORMAL", 30, 6.1, [160, 150, 145, 150, 180, 220, 250, 260, 260, 280, 300, 315, 300, 290, 275, 260, 250, 235, 220, 205, 190, 180, 170, 160]),
    ("gov-sfax", "Sfax", "صفاقس", "TN-61", 34.7406, 10.7603, 880, 730, 820, 750, "ELEVEE", 33, 6.2, [450, 420, 400, 420, 500, 620, 690, 720, 730, 770, 800, 820, 790, 765, 745, 730, 700, 660, 620, 580, 540, 500, 470, 450]),
    ("gov-gafsa", "Gafsa", "قفصة", "TN-71", 34.425, 8.7842, 390, 290, 350, 350, "NORMAL", 37, 6.4, [175, 165, 155, 165, 195, 245, 275, 290, 290, 315, 335, 350, 335, 320, 305, 290, 275, 260, 240, 225, 210, 195, 185, 175]),
    ("gov-tozeur", "Tozeur", "توزر", "TN-72", 33.9197, 8.1335, 220, 155, 195, 195, "NORMAL", 41, 6.8, [95, 90, 85, 90, 110, 130, 145, 155, 155, 170, 185, 195, 185, 175, 165, 155, 145, 135, 125, 115, 110, 105, 100, 95]),
    ("gov-kebili", "Kébili", "قبلي", "TN-73", 33.7044, 8.969, 200, 135, 175, 175, "NORMAL", 40, 6.7, [85, 80, 75, 80, 95, 115, 125, 135, 135, 150, 165, 175, 165, 155, 145, 135, 125, 115, 105, 100, 95, 90, 85, 85]),
    ("gov-gabes", "Gabès", "قابس", "TN-81", 33.8815, 10.0982, 490, 380, 440, 430, "NORMAL", 34, 6.5, [230, 215, 205, 215, 260, 320, 360, 380, 380, 405, 425, 440, 420, 405, 390, 380, 360, 340, 320, 300, 280, 260, 245, 230]),
    ("gov-medenine", "Médenine", "مدنين", "TN-82", 33.3549, 10.5055, 420, 315, 370, 370, "NORMAL", 35, 6.6, [195, 180, 170, 180, 215, 270, 300, 315, 315, 335, 355, 370, 355, 340, 325, 315, 300, 285, 265, 250, 235, 220, 205, 195]),
    ("gov-tataouine", "Tataouine", "تطاوين", "TN-83", 32.9297, 10.4518, 250, 165, 210, 220, "NORMAL", 38, 6.9, [100, 95, 90, 95, 115, 140, 155, 165, 165, 185, 200, 210, 200, 190, 175, 165, 155, 145, 135, 125, 120, 115, 105, 100]),
]

ML_MODELS = [
    ("ml-01", "VoltPredict-LightGBM", "LightGBM Regressor + Lag Features", "v2.4.1", "2025-10-12", 18.4, 24.1, 2.12, 42, "ACTIF", "Modèle de référence en production pour la prévision nationale J+1 et J+7.", 7),
    ("ml-02", "VoltPredict-XGBoost", "XGBoost with Weather Interaction", "v2.3.8", "2025-09-28", 21.2, 27.6, 2.45, 38, "ARCHIVE", "Ancienne version de production, robuste mais plus lente sur les pics soudains.", 7),
    ("ml-03", "DeepVolt-LSTM", "Bidirectional LSTM + Attention", "v3.0.0-Beta", "2025-10-15", 16.9, 22.3, 1.95, 56, "EN_EVALUATION", "Réseau de neurones récurrent en cours de validation pour la saison hivernale.", 14),
]

TIPS = [
    ("tip-1", "Optimisation Climatisation en Été", "تعديل المكيف في الصيف", "Régler le climatiseur sur 26°C au lieu de 22°C réduit votre facture de 22% sans perte de confort.", "ضبط المكيف على 26 درجة بدلاً من 22 يوفر 22% من الفاتورة مع راحة ممتازة.", 45, "CHAUFFAGE_CLIM", "ac_unit", "FACILE"),
    ("tip-2", "Heures Pleines STEG (19h - 22h)", "تجنب ساعات الذروة (19 - 22)", "Décalez l'usage du lave-linge et chauffe-eau après 22h pour profiter du tarif creux et soulager le réseau.", "تأجيل تشغيل الغسالة بعد العاشرة ليلاً يخفف الحمل عن الشبكة ويقلص التعريفة.", 28, "ELECTROMENAGER", "schedule", "FACILE"),
    ("tip-3", "Passage aux LED Haute Efficacité", "التحول لمصابيح LED", "Remplacer 8 ampoules traditionnelles par des LED à lumière chaude économise jusqu'à 80% sur l'éclairage.", "استبدال 8 مصابيح قديمة بمصابيح LED موفرة يوفر حتى 80% في الإضاءة.", 18, "ECLAIRAGE", "lightbulb", "FACILE"),
    ("tip-4", "Installation Photovoltaïque Autoconsommation", "تركيب طاقة شمسية ذاتية", "Un kit de 3 kWc amorti en 4 ans grâce à la subvention ANME Prosol couvre 75% de vos besoins annuels.", "محطة منزلية بقدرة 3 كيلوواط تسترجع كلفتها خلال 4 سنوات بفضل دعم صندوق بروسول.", 120, "SOLAIRE", "solar_power", "AVANCE"),
]


ECO_CHALLENGES = [
    ("ch-01", "Défi Climatisation 26°C", "Maintenez la température à 26°C minimum lors des journées chaudes.", "ac_unit", 7, 120),
    ("ch-02", "Veille Zéro Nocturne", "Coupez vos multiprises avant de vous coucher (TV, box, ordi).", "nightlight", 30, 150),
    ("ch-03", "Lessives en Heures Creuses", "Lancez vos machines après 22h00 pour profiter du tarif réduit.", "local_laundry_service", 5, 100),
]

TUNISIAN_HOLIDAYS = [
    ("20 Mar", "Fête de l'Indépendance", "عيد الاستقلال", -350),
    ("09 Avr", "Journée des Martyrs", "عيد الشهداء", -280),
    ("01 Mai", "Fête du Travail", "عيد الشغل", -410),
    ("25 Juil", "Fête de la République", "عيد الجمهورية", -380),
    ("15 Oct", "Fête de l'Évacuation", "عيد الجلاء", -320),
    ("12 Nov", "Aïd el-Fitr (Estimation)", "عيد الفطر", -450),
]

HOURLY_POINTS = [
    ("06h", 0.4, 0.12, False), ("08h", 1.1, 0.35, False), ("10h", 0.8, 0.25, False),
    ("12h", 2.2, 0.75, True), ("14h", 3.1, 1.05, True), ("16h", 2.6, 0.88, True),
    ("18h", 1.8, 0.60, False), ("20h", 2.4, 0.82, True), ("22h", 1.2, 0.40, False),
]

DAILY_POINTS = [
    ("10 Oct", "Ven", 16.2, 5.5, 14.8), ("11 Oct", "Sam", 18.4, 6.2, 17.1),
    ("12 Oct", "Dim", 19.1, 6.5, 18.0), ("13 Oct", "Lun", 13.9, 4.7, 14.2),
    ("14 Oct", "Mar", 14.2, 4.8, 13.9), ("15 Oct", "Mer", 15.0, 5.1, 14.5),
    ("16 Oct", "Jeu", 14.8, 5.0, 14.1),
]

MONTHLY_POINTS = [
    ("Nov", "نوفمبر", 240, 81.6, 250), ("Déc", "ديسمبر", 290, 98.6, 300),
    ("Jan", "جانفي", 310, 105.4, 315), ("Fév", "فيفري", 270, 91.8, 280),
    ("Mar", "مارس", 220, 74.8, 230), ("Avr", "أفريل", 210, 71.4, 215),
    ("Mai", "ماي", 250, 85.0, 260), ("Juin", "جوان", 380, 133.0, 360),
    ("Juil", "جويلية", 580, 208.8, 520), ("Août", "أوت", 640, 230.4, 570),
    ("Sept", "سبتمبر", 410, 143.5, 390), ("Oct", "أكتوبر", 320, 108.8, 310),
]


class Command(BaseCommand):
    help = "Seed Tunisian governorates, ML models, tips, eco-challenges, scenario, and demo meters."

    def handle(self, *args, **options):
        for ch in ECO_CHALLENGES:
            EcoChallenge.objects.get_or_create(
                id=ch[0],
                defaults={
                    "title": ch[1],
                    "desc": ch[2],
                    "icon": ch[3],
                    "target_days": ch[4],
                    "points_reward": ch[5],
                },
            )

        if not TunisianHoliday.objects.exists():
            for dt, name, name_ar, impact in TUNISIAN_HOLIDAYS:
                TunisianHoliday.objects.create(
                    date_label=dt, name=name, name_ar=name_ar, impact_mw=impact
                )

        if not ConsumptionSeriesPoint.objects.filter(meter_number="MTR-TN-882419").exists():
            for idx, (lbl, kwh, cost, peak) in enumerate(HOURLY_POINTS):
                ConsumptionSeriesPoint.objects.create(
                    meter_number="MTR-TN-882419",
                    period_type=ConsumptionSeriesPoint.PeriodType.HOURLY,
                    sort_order=idx,
                    label=lbl,
                    kwh=kwh,
                    cost_tnd=cost,
                    is_peak=peak,
                )
            for idx, (lbl, sub, kwh, cost, ref) in enumerate(DAILY_POINTS):
                ConsumptionSeriesPoint.objects.create(
                    meter_number="MTR-TN-882419",
                    period_type=ConsumptionSeriesPoint.PeriodType.DAILY,
                    sort_order=idx,
                    label=lbl,
                    sub_label=sub,
                    kwh=kwh,
                    cost_tnd=cost,
                    reference_kwh=ref,
                )
            for idx, (lbl, lbl_ar, kwh, cost, ref) in enumerate(MONTHLY_POINTS):
                ConsumptionSeriesPoint.objects.create(
                    meter_number="MTR-TN-882419",
                    period_type=ConsumptionSeriesPoint.PeriodType.MONTHLY,
                    sort_order=idx,
                    label=lbl,
                    label_ar=lbl_ar,
                    kwh=kwh,
                    cost_tnd=cost,
                    reference_kwh=ref,
                )
        for g in GOVERNORATES:
            Governorate.objects.get_or_create(
                id=g[0],
                defaults={
                    "name": g[1], "name_ar": g[2], "code": g[3], "lat": g[4], "lng": g[5],
                    "capacity_mw": g[6], "current_load_mw": g[7], "peak_load_mw": g[8],
                    "alert_threshold_mw": g[9], "status": g[10], "temperature_c": g[11],
                    "solar_radiation_kwh_m2": g[12], "history_24h": g[13],
                },
            )

        if not GridScenario.objects.exists():
            GridScenario.objects.create()

        for m in ML_MODELS:
            MLModelVersion.objects.get_or_create(
                id=m[0],
                defaults={
                    "name": m[1], "algorithm": m[2], "version": m[3], "trained_at": m[4],
                    "mae_mw": m[5], "rmse_mw": m[6], "mape_percent": m[7], "features_count": m[8],
                    "status": m[9], "description": m[10], "horizon_days": m[11],
                },
            )

        for t in TIPS:
            EnergyTip.objects.get_or_create(
                id=t[0],
                defaults={
                    "title": t[1], "title_ar": t[2], "description": t[3], "description_ar": t[4],
                    "savings_tnd_per_month": t[5], "category": t[6], "icon": t[7], "difficulty": t[8],
                },
            )

        meter, created = Meter.objects.get_or_create(
            meter_number="MTR-TN-882419",
            defaults={
                "owner_id": "1",
                "client_code": "STEG-TN-10420",
                "governorate": "Tunis",
                "address": "14 Rue de la Liberté, Menzah 6, Tunis",
                "installed_at": date(2024, 1, 15),
            },
        )
        if created:
            now = timezone.now()
            samples = [
                (0, 48291, 191, 84.750, 3.4, "OCR_PHOTO"),
                (30, 48100, 220, 98.400, 3.1, "TELERELEVE"),
                (60, 47880, 265, 124.800, 4.2, "TELERELEVE"),
                (90, 47615, 240, 110.200, 3.8, "CONTROLEUR"),
            ]
            for days_ago, idx_val, conso, cost, pwr, src in samples:
                Reading.objects.create(
                    meter=meter,
                    recorded_at=now - timedelta(days=days_ago),
                    index_kwh=idx_val,
                    consumption_kwh=conso,
                    cost_tnd=cost,
                    power_kw=pwr,
                    source=src,
                    status="VALIDE",
                )
            Invoice.objects.create(
                owner_id="1",
                meter=meter,
                reference="FAC-2025-10-8824",
                period_start=date(2025, 9, 15),
                period_end=date(2025, 10, 15),
                consumption_kwh=191,
                amount_tnd=84.750,
                due_date=date(2025, 11, 5),
                status="IMPAYEE",
            )

        self.stdout.write(self.style.SUCCESS("Energy seed OK (24 governorates, ML models, tips, demo meter)."))
