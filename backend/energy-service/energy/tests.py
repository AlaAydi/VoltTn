from datetime import timedelta
from unittest.mock import patch

from django.core.management import call_command
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken

from .fraud_scoring import FEATURE_COLUMNS
from .models import Meter, Reading


def _make_token(uid: str, role: str) -> str:
    tok = AccessToken()
    tok["user_id"] = uid
    tok["role"] = role
    return str(tok)


class EnergyServiceTests(TestCase):
    def setUp(self):
        call_command("seed_energy")
        self.client = APIClient()

    def test_public_governorates_forecast_solar_grid_status(self):
        govs = self.client.get("/api/energy/governorates/")
        self.assertEqual(govs.status_code, 200)
        self.assertEqual(len(govs.data), 24)

        status_res = self.client.get("/api/energy/grid-status/")
        self.assertEqual(status_res.status_code, 200)
        self.assertGreater(status_res.data["totalCapacityMw"], 0)

        forecast_res = self.client.get("/api/energy/forecast/?governorateId=gov-tunis&horizon=J+1")
        self.assertEqual(forecast_res.status_code, 200)
        self.assertEqual(len(forecast_res.data["labels"]), 12)

        solar_res = self.client.post(
            "/api/energy/solar/simulate/",
            {"surfaceM2": 31, "orientation": "SUD", "governorateId": "gov-tataouine"},
            format="json",
        )
        self.assertEqual(solar_res.status_code, 200)
        self.assertEqual(solar_res.data["installedPowerKwc"], 5.0)
        self.assertEqual(len(solar_res.data["monthlyProductionChart"]), 12)

    def test_authenticated_dashboard_and_demo_simulation(self):
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {_make_token('1', 'CITOYEN')}")
        dash = self.client.get("/api/energy/dashboard/")
        self.assertEqual(dash.status_code, 200)
        self.assertIn("monthlyHistory", dash.data)

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {_make_token('4', 'ADMIN')}")
        heat = self.client.post("/api/energy/demo/heatwave/", {}, format="json")
        self.assertEqual(heat.status_code, 200)
        self.assertEqual(heat.data["scenario"]["tempDeltaC"], 6.0)

    def test_eco_coach_reading_and_solar_quote(self):
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {_make_token('1', 'CITOYEN')}")
        eco = self.client.get("/api/energy/eco-coach/")
        self.assertEqual(eco.status_code, 200)
        self.assertEqual(len(eco.data["challenges"]), 3)

        prog = self.client.post("/api/energy/eco-coach/challenges/ch-01/progress/", {}, format="json")
        self.assertEqual(prog.status_code, 200)
        self.assertEqual(prog.data["challenges"][0]["status"], "VALIDE")

        reading = self.client.post("/api/energy/readings/", {"indexKwh": 48400}, format="json")
        self.assertEqual(reading.status_code, 201)
        self.assertEqual(reading.data["indexKwh"], 48400.0)

        quote = self.client.post(
            "/api/energy/solar/quote/",
            {"surfaceM2": 36, "orientation": "SUD", "governorateId": "gov-tunis", "monthlyBillTnd": 160},
            format="json",
        )
        self.assertEqual(quote.status_code, 201)
        self.assertIn("PROSOL-", quote.data["reference"])

        holidays = self.client.get("/api/energy/holidays/")
        self.assertEqual(holidays.status_code, 200)
        self.assertEqual(len(holidays.data), 6)

        sankey = self.client.get("/api/energy/sankey/")
        self.assertEqual(sankey.status_code, 200)
        self.assertGreater(sankey.data["totalLoadMw"], 0)

    def test_personal_anomaly_score_does_not_use_shared_demo_readings(self):
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {_make_token('2', 'CITOYEN')}")

        response = self.client.get("/api/energy/my-anomaly-score/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["status"], "insufficient_data")
        self.assertEqual(response.data["observed_periods"], 0)
        self.assertIsNone(response.data["risk_score_100"])

    def test_personal_anomaly_score_uses_only_authenticated_users_history(self):
        meter = Meter.objects.create(
            owner_id="2",
            meter_number="MTR-TN-000002",
            governorate="Tunis",
            address="Adresse citoyen",
        )
        now = timezone.now()
        for index in range(7):
            Reading.objects.create(
                meter=meter,
                recorded_at=now - timedelta(days=index * 30),
                index_kwh=1000 + index * 100,
                consumption_kwh=100 + index * 10,
                cost_tnd=30,
                status="VALIDE",
            )

        class FakeModel:
            def predict_proba(self, features):
                self.features = features
                return [[0.8, 0.2]]

        model = FakeModel()
        with patch(
            "energy.fraud_scoring._load_model_bundle",
            return_value={"model": model, "feature_columns": FEATURE_COLUMNS},
        ):
            self.client.credentials(
                HTTP_AUTHORIZATION=f"Bearer {_make_token('2', 'CITOYEN')}"
            )
            response = self.client.get("/api/energy/my-anomaly-score/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["status"], "scored")
        self.assertEqual(response.data["risk_score_100"], 20.0)
        self.assertEqual(model.features.iloc[0]["period_count"], 7.0)
        self.assertEqual(model.features.iloc[0]["total_consumption_sum"], 910.0)
        expected_std = (sum((value - 130) ** 2 for value in range(100, 161, 10)) / 6) ** 0.5
        self.assertAlmostEqual(
            model.features.iloc[0]["total_consumption_std"],
            expected_std,
        )
