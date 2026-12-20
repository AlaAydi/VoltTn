from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken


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
