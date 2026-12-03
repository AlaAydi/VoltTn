import random
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.permissions import AllowAny

# Mock data MUST match exactly the frontend TUNISIAN_GOVERNORATES structure
# Frontend expects: id, name, nameAr, code, lat, lng, capacityMw, currentLoadMw, peakLoadMw, status, temperatureC, solarRadiationKwhM2, history24h[24]

GOVERNORATES_DATA = [
    {'id': 'gov-tunis', 'name': 'Tunis', 'nameAr': 'تونس', 'code': 'TN-11', 'lat': 36.8065, 'lng': 10.1815, 'capacityMw': 950, 'currentLoadMw': 780, 'peakLoadMw': 890, 'status': 'ELEVEE', 'temperatureC': 32, 'solarRadiationKwhM2': 5.6, 'history24h': [520, 480, 460, 470, 530, 640, 710, 750, 780, 810, 840, 890, 860, 820, 800, 780, 750, 720, 700, 680, 640, 600, 560, 530]},
    {'id': 'gov-ariana', 'name': 'Ariana', 'nameAr': 'أريانة', 'code': 'TN-12', 'lat': 36.8665, 'lng': 10.1956, 'capacityMw': 480, 'currentLoadMw': 360, 'peakLoadMw': 430, 'status': 'NORMAL', 'temperatureC': 31, 'solarRadiationKwhM2': 5.5, 'history24h': [240, 220, 210, 220, 250, 310, 340, 350, 360, 380, 410, 430, 410, 390, 370, 360, 340, 330, 320, 300, 290, 270, 250, 240]},
    {'id': 'gov-benarous', 'name': 'Ben Arous', 'nameAr': 'بن عروس', 'code': 'TN-13', 'lat': 36.7531, 'lng': 10.2189, 'capacityMw': 620, 'currentLoadMw': 540, 'peakLoadMw': 590, 'status': 'SURCHARGE', 'temperatureC': 33, 'solarRadiationKwhM2': 5.6, 'history24h': [320, 300, 290, 310, 380, 460, 510, 530, 540, 560, 580, 590, 570, 550, 540, 530, 500, 480, 460, 430, 400, 380, 350, 330]},
    {'id': 'gov-manouba', 'name': 'Manouba', 'nameAr': 'منوبة', 'code': 'TN-14', 'lat': 36.8081, 'lng': 10.0972, 'capacityMw': 340, 'currentLoadMw': 230, 'peakLoadMw': 290, 'status': 'NORMAL', 'temperatureC': 32, 'solarRadiationKwhM2': 5.7, 'history24h': [150, 140, 135, 140, 160, 200, 220, 230, 230, 250, 270, 290, 270, 260, 240, 230, 220, 210, 200, 190, 180, 170, 160, 150]},
    {'id': 'gov-nabeul', 'name': 'Nabeul', 'nameAr': 'نابل', 'code': 'TN-21', 'lat': 36.4561, 'lng': 10.7376, 'capacityMw': 580, 'currentLoadMw': 470, 'peakLoadMw': 530, 'status': 'ELEVEE', 'temperatureC': 30, 'solarRadiationKwhM2': 5.8, 'history24h': [280, 260, 250, 260, 300, 380, 420, 450, 470, 500, 520, 530, 510, 490, 470, 460, 440, 420, 400, 380, 350, 330, 300, 280]},
    {'id': 'gov-zaghouan', 'name': 'Zaghouan', 'nameAr': 'زغوان', 'code': 'TN-22', 'lat': 36.4029, 'lng': 10.1429, 'capacityMw': 260, 'currentLoadMw': 170, 'peakLoadMw': 210, 'status': 'NORMAL', 'temperatureC': 33, 'solarRadiationKwhM2': 5.8, 'history24h': [110, 100, 95, 100, 120, 150, 165, 170, 170, 185, 200, 210, 200, 190, 180, 170, 160, 150, 140, 135, 130, 125, 115, 110]},
    {'id': 'gov-bizerte', 'name': 'Bizerte', 'nameAr': 'بنزرت', 'code': 'TN-23', 'lat': 37.2744, 'lng': 9.8739, 'capacityMw': 510, 'currentLoadMw': 390, 'peakLoadMw': 460, 'status': 'NORMAL', 'temperatureC': 29, 'solarRadiationKwhM2': 5.4, 'history24h': [250, 230, 220, 230, 270, 340, 370, 390, 390, 420, 445, 460, 440, 420, 400, 390, 370, 350, 335, 315, 295, 280, 265, 250]},
    {'id': 'gov-beja', 'name': 'Béja', 'nameAr': 'باجة', 'code': 'TN-31', 'lat': 36.7256, 'lng': 9.1817, 'capacityMw': 290, 'currentLoadMw': 195, 'peakLoadMw': 245, 'status': 'NORMAL', 'temperatureC': 34, 'solarRadiationKwhM2': 5.7, 'history24h': [120, 110, 105, 110, 135, 170, 190, 195, 195, 215, 235, 245, 230, 220, 210, 195, 185, 175, 165, 155, 145, 135, 125, 120]},
    {'id': 'gov-jendouba', 'name': 'Jendouba', 'nameAr': 'جندوبة', 'code': 'TN-32', 'lat': 36.5011, 'lng': 8.7802, 'capacityMw': 270, 'currentLoadMw': 180, 'peakLoadMw': 230, 'status': 'NORMAL', 'temperatureC': 33, 'solarRadiationKwhM2': 5.5, 'history24h': [110, 100, 95, 100, 120, 155, 175, 180, 180, 200, 220, 230, 215, 205, 195, 180, 170, 160, 150, 140, 130, 120, 115, 110]},
    {'id': 'gov-kef', 'name': 'Le Kef', 'nameAr': 'الكاف', 'code': 'TN-33', 'lat': 36.1742, 'lng': 8.7049, 'capacityMw': 240, 'currentLoadMw': 160, 'peakLoadMw': 200, 'status': 'NORMAL', 'temperatureC': 34, 'solarRadiationKwhM2': 5.8, 'history24h': [100, 90, 85, 90, 110, 140, 155, 160, 160, 175, 190, 200, 190, 180, 170, 160, 150, 140, 130, 125, 120, 110, 105, 100]},
    {'id': 'gov-siliana', 'name': 'Siliana', 'nameAr': 'سليانة', 'code': 'TN-34', 'lat': 36.0849, 'lng': 9.3708, 'capacityMw': 210, 'currentLoadMw': 135, 'peakLoadMw': 175, 'status': 'NORMAL', 'temperatureC': 35, 'solarRadiationKwhM2': 5.9, 'history24h': [85, 75, 70, 75, 90, 115, 130, 135, 135, 150, 165, 175, 165, 155, 145, 135, 125, 120, 110, 105, 100, 95, 90, 85]},
    {'id': 'gov-sousse', 'name': 'Sousse', 'nameAr': 'سوسة', 'code': 'TN-51', 'lat': 35.8256, 'lng': 10.63699, 'capacityMw': 750, 'currentLoadMw': 620, 'peakLoadMw': 710, 'status': 'ELEVEE', 'temperatureC': 32, 'solarRadiationKwhM2': 6.0, 'history24h': [380, 350, 340, 350, 420, 520, 580, 610, 620, 660, 690, 710, 680, 660, 640, 620, 590, 560, 530, 500, 460, 430, 400, 380]},
    {'id': 'gov-monastir', 'name': 'Monastir', 'nameAr': 'المنستير', 'code': 'TN-52', 'lat': 35.7779, 'lng': 10.8262, 'capacityMw': 540, 'currentLoadMw': 430, 'peakLoadMw': 495, 'status': 'NORMAL', 'temperatureC': 31, 'solarRadiationKwhM2': 6.0, 'history24h': [260, 240, 230, 240, 290, 360, 410, 430, 430, 460, 480, 495, 475, 455, 440, 430, 410, 390, 370, 350, 320, 300, 280, 260]},
    {'id': 'gov-mahdia', 'name': 'Mahdia', 'nameAr': 'المهدية', 'code': 'TN-53', 'lat': 35.5047, 'lng': 11.0622, 'capacityMw': 360, 'currentLoadMw': 260, 'peakLoadMw': 315, 'status': 'NORMAL', 'temperatureC': 30, 'solarRadiationKwhM2': 6.1, 'history24h': [160, 150, 145, 150, 180, 220, 250, 260, 260, 280, 300, 315, 300, 290, 275, 260, 250, 235, 220, 205, 190, 180, 170, 160]},
    {'id': 'gov-sfax', 'name': 'Sfax', 'nameAr': 'صفاقس', 'code': 'TN-61', 'lat': 34.7406, 'lng': 10.7603, 'capacityMw': 880, 'currentLoadMw': 730, 'peakLoadMw': 820, 'status': 'ELEVEE', 'temperatureC': 33, 'solarRadiationKwhM2': 6.2, 'history24h': [450, 420, 400, 420, 500, 620, 690, 720, 730, 770, 800, 820, 790, 765, 745, 730, 700, 660, 620, 580, 540, 500, 470, 450]},
    {'id': 'gov-kairouan', 'name': 'Kairouan', 'nameAr': 'القيروان', 'code': 'TN-41', 'lat': 35.6781, 'lng': 10.0963, 'capacityMw': 410, 'currentLoadMw': 310, 'peakLoadMw': 375, 'status': 'NORMAL', 'temperatureC': 37, 'solarRadiationKwhM2': 6.3, 'history24h': [190, 180, 170, 180, 210, 265, 295, 310, 310, 335, 360, 375, 360, 345, 330, 310, 295, 280, 260, 240, 225, 210, 200, 190]},
    {'id': 'gov-kasserine', 'name': 'Kasserine', 'nameAr': 'القصرين', 'code': 'TN-42', 'lat': 35.1676, 'lng': 8.8365, 'capacityMw': 330, 'currentLoadMw': 220, 'peakLoadMw': 280, 'status': 'NORMAL', 'temperatureC': 36, 'solarRadiationKwhM2': 6.3, 'history24h': [140, 130, 125, 130, 155, 190, 210, 220, 220, 245, 265, 280, 265, 250, 235, 220, 205, 195, 185, 175, 165, 155, 145, 140]},
    {'id': 'gov-sidi-bouzid', 'name': 'Sidi Bouzid', 'nameAr': 'سيدي بوزيد', 'code': 'TN-43', 'lat': 35.0382, 'lng': 9.4858, 'capacityMw': 310, 'currentLoadMw': 205, 'peakLoadMw': 260, 'status': 'NORMAL', 'temperatureC': 36, 'solarRadiationKwhM2': 6.4, 'history24h': [130, 120, 115, 120, 145, 175, 195, 205, 205, 225, 245, 260, 245, 235, 220, 205, 195, 185, 175, 160, 150, 140, 135, 130]},
    {'id': 'gov-gabes', 'name': 'Gabès', 'nameAr': 'قابس', 'code': 'TN-81', 'lat': 33.8815, 'lng': 10.0982, 'capacityMw': 490, 'currentLoadMw': 380, 'peakLoadMw': 440, 'status': 'NORMAL', 'temperatureC': 34, 'solarRadiationKwhM2': 6.5, 'history24h': [230, 215, 205, 215, 260, 320, 360, 380, 380, 405, 425, 440, 420, 405, 390, 380, 360, 340, 320, 300, 280, 260, 245, 230]},
    {'id': 'gov-medenine', 'name': 'Médenine', 'nameAr': 'مدنين', 'code': 'TN-82', 'lat': 33.3549, 'lng': 10.5055, 'capacityMw': 420, 'currentLoadMw': 315, 'peakLoadMw': 370, 'status': 'NORMAL', 'temperatureC': 35, 'solarRadiationKwhM2': 6.6, 'history24h': [195, 180, 170, 180, 215, 270, 300, 315, 315, 335, 355, 370, 355, 340, 325, 315, 300, 285, 265, 250, 235, 220, 205, 195]},
    {'id': 'gov-tataouine', 'name': 'Tataouine', 'nameAr': 'تطاوين', 'code': 'TN-83', 'lat': 32.9297, 'lng': 10.4518, 'capacityMw': 250, 'currentLoadMw': 165, 'peakLoadMw': 210, 'status': 'NORMAL', 'temperatureC': 38, 'solarRadiationKwhM2': 6.9, 'history24h': [100, 95, 90, 95, 115, 140, 155, 165, 165, 185, 200, 210, 200, 190, 175, 165, 155, 145, 135, 125, 120, 115, 105, 100]},
    {'id': 'gov-gafsa', 'name': 'Gafsa', 'nameAr': 'قفصة', 'code': 'TN-71', 'lat': 34.425, 'lng': 8.7842, 'capacityMw': 390, 'currentLoadMw': 290, 'peakLoadMw': 350, 'status': 'NORMAL', 'temperatureC': 37, 'solarRadiationKwhM2': 6.4, 'history24h': [175, 165, 155, 165, 195, 245, 275, 290, 290, 315, 335, 350, 335, 320, 305, 290, 275, 260, 240, 225, 210, 195, 185, 175]},
    {'id': 'gov-tozeur', 'name': 'Tozeur', 'nameAr': 'توزر', 'code': 'TN-72', 'lat': 33.9197, 'lng': 8.1335, 'capacityMw': 220, 'currentLoadMw': 155, 'peakLoadMw': 195, 'status': 'NORMAL', 'temperatureC': 41, 'solarRadiationKwhM2': 6.8, 'history24h': [95, 90, 85, 90, 110, 130, 145, 155, 155, 170, 185, 195, 185, 175, 165, 155, 145, 135, 125, 115, 110, 105, 100, 95]},
    {'id': 'gov-kebili', 'name': 'Kébili', 'nameAr': 'قبلي', 'code': 'TN-73', 'lat': 33.7044, 'lng': 8.969, 'capacityMw': 200, 'currentLoadMw': 135, 'peakLoadMw': 175, 'status': 'NORMAL', 'temperatureC': 40, 'solarRadiationKwhM2': 6.7, 'history24h': [85, 80, 75, 80, 95, 115, 125, 135, 135, 150, 165, 175, 165, 155, 145, 135, 125, 115, 105, 100, 95, 90, 85, 85]},
]


@api_view(['GET'])
@permission_classes([AllowAny])
def governorates(request):
    """Get all 24 Tunisian governorates - EXACT format for frontend electricity.service.ts"""
    return Response(GOVERNORATES_DATA)


@api_view(['GET'])
@permission_classes([AllowAny])
def forecast(request):
    """Get forecast J+1 or J+7 - must match frontend ElectricityService.getForecast() return format"""
    governorate_id = request.query_params.get('governorateId', '')
    horizon = request.query_params.get('horizon', 'J+1')
    
    gov = next((g for g in GOVERNORATES_DATA if g['id'] == governorate_id), GOVERNORATES_DATA[0])
    
    hours_map = {
        'J+1': ['00h', '02h', '04h', '06h', '08h', '10h', '12h', '14h', '16h', '18h', '20h', '22h'],
        'J+7': ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']
    }
    hours = hours_map.get(horizon, hours_map['J+1'])
    
    basePeak = gov['peakLoadMw']
    
    actual = [round(basePeak * (0.4 + (i / 12) * 0.6) + random.randint(-20, 20)) for i in range(12)]
    predicted = [round(v * 1.03) for v in actual]
    upperConfidence = [round(v * 1.05) for v in predicted]
    lowerConfidence = [round(v * 0.95) for v in predicted]
    
    mae = round(18.4 + random.uniform(0, 3), 1)
    rmse = round(24.1 + random.uniform(0, 5), 1)
    mape = round(2.1 + random.uniform(0, 0.5), 2)
    
    return Response({
        'labels': hours,
        'actual': actual,
        'predicted': predicted,
        'upperConfidence': upperConfidence,
        'lowerConfidence': lowerConfidence,
        'metrics': {'mae': mae, 'rmse': rmse, 'mape': mape}
    })


@api_view(['POST'])
@permission_classes([AllowAny])
def update_scenario(request):
    """Update scenario - must match frontend ElectricityService.updateScenario()"""
    params = request.data
    return Response({'success': True})


@api_view(['POST'])
@permission_classes([AllowAny])
def reset_scenario(request):
    """Reset scenario - must match frontend ElectricityService.resetScenario()"""
    return Response({'success': True})


@api_view(['GET'])
@permission_classes([AllowAny])
def get_governorate(request, id):
    """Get governorate by id - must match frontend ElectricityService.getGovernorate()"""
    gov = next((g for g in GOVERNORATES_DATA if g['id'] == id), None)
    if gov:
        return Response(gov)
    return Response({'error': 'Governorate not found'}, status=404)


@api_view(['POST'])
@permission_classes([AllowAny])
def update_governorate(request, id):
    """Update governorate status - must match frontend ElectricityService.updateGovernorate()"""
    govs = GOVERNORATES_DATA
    for g in govs:
        if g['id'] == id:
            data = request.data
            if 'status' in data:
                g['status'] = data['status']
            if 'currentLoadMw' in data:
                g['currentLoadMw'] = data['currentLoadMw'] + random.randint(-10, 10)
            return Response(g)
    return Response({'error': 'Governorate not found'}, status=404)


@api_view(['GET'])
@permission_classes([AllowAny])
def grid_status(request):
    """Get overall grid status - compute like frontend ElectricityService"""
    total_capacity = sum(g['capacityMw'] for g in GOVERNORATES_DATA)
    total_load = sum(g['currentLoadMw'] for g in GOVERNORATES_DATA)
    return Response({
        'totalCapacityMw': total_capacity,
        'totalCurrentLoadMw': total_load,
        'reserveMarginPct': round(((total_capacity - total_load) / total_capacity) * 100),
        'nationalSolarMw': round(640 + random.uniform(0, 100)),
        'solarSharePct': round((640 / total_load) * 100, 1) if total_load > 0 else 0,
    })


@api_view(['POST'])
@permission_classes([AllowAny])
def solar_simulate(request):
    """Solar simulation - must match frontend CitizenService/SolarService expectations"""
    surface_m2 = float(request.data.get('surfaceM2', 0))
    orientation = request.data.get('orientation', 'SUD')
    governorate_id = request.data.get('governorateId', 'gov-tunis')
    
    # Yield map matching frontend SOLAR_YIELD_MAP
    SOLAR_YIELD_MAP = {
        'gov-tunis': 1680, 'gov-ariana': 1690, 'gov-benarous': 1685,
        'gov-manouba': 1700, 'gov-nabeul': 1720, 'gov-bizerte': 1640,
        'gov-sousse': 1780, 'gov-monastir': 1790, 'gov-mahdia': 1810,
        'gov-sfax': 1850, 'gov-kairouan': 1860, 'gov-gabes': 1920,
        'gov-medenine': 1980, 'gov-tataouine': 2120, 'gov-tozeur': 2080,
        'gov-kebili': 2060, 'gov-gafsa': 1910
    }
    
    ORIENTATION_FACTORS = {
        'SUD': 1.0, 'SUD_EST': 0.96, 'SUD_OUEST': 0.96, 'EST': 0.86, 'OUEST': 0.85
    }
    
    yield_kwh_per_kwc = SOLAR_YIELD_MAP.get(governorate_id, 1750)
    orientation_factor = ORIENTATION_FACTORS.get(orientation, 0.95)
    
    # 1 kWc nécessite environ 6.2 m² de panneaux photovoltaïques modernes (400Wc/panneau)
    installed_power_kwc = round((surface_m2 / 6.2), 1)
    
    # Production annuelle brute
    annual_production_kwh = round(installed_power_kwc * yield_kwh_per_kwc * orientation_factor * 0.84)
    
    # Économies financières en Dinars Tunisiens
    annual_savings_tnd = round(annual_production_kwh * 0.335)
    
    # Coût brut du système clé en main
    system_cost_tnd = round(installed_power_kwc * 3100)
    
    # Prime ANME (environ 25%)
    steg_subsidy_tnd = round(system_cost_tnd * 0.25)
    net_cost_tnd = system_cost_tnd - steg_subsidy_tnd
    
    # ROI
    roi_years = round(net_cost_tnd / max(annual_savings_tnd, 1), 1)
    
    # CO2 évité
    co2_saved = round((annual_production_kwh * 0.55) / 1000, 2)
    
    # Répartition sur 12 mois
    month_coeffs = [0.06, 0.07, 0.085, 0.095, 0.11, 0.12, 0.125, 0.115, 0.09, 0.075, 0.065, 0.06]
    months = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sept', 'Oct', 'Nov', 'Déc']
    monthly_chart = [{'month': m, 'kwh': round(annual_production_kwh * c)} for m, c in zip(months, month_coeffs)]
    
    return Response({
        'installedPowerKwc': installed_power_kwc,
        'annualProductionKwh': annual_production_kwh,
        'annualSavingsTnd': annual_savings_tnd,
        'systemCostTnd': system_cost_tnd,
        'stegSubsidyTnd': steg_subsidy_tnd,
        'netCostTnd': net_cost_tnd,
        'roiYears': roi_years,
        'co2SavedTonsPerYear': co2_saved,
        'monthlyProductionChart': monthly_chart
    })