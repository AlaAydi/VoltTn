from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken


def _make_token(uid: str, role: str) -> str:
    tok = AccessToken()
    tok["user_id"] = uid
    tok["role"] = role
    return str(tok)


class OperationsServiceTests(TestCase):
    def setUp(self):
        call_command("seed_operations")
        self.client = APIClient()

    def test_public_outages_and_weather(self):
        outages = self.client.get("/api/operations/outages/")
        self.assertEqual(outages.status_code, 200)
        self.assertEqual(len(outages.data), 30)

        weather = self.client.get("/api/operations/weather/Tunis/")
        self.assertEqual(weather.status_code, 200)
        self.assertEqual(weather.data["governorate"], "Tunis")

    def test_citizen_report_and_operator_assign_and_fraud(self):
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {_make_token('1', 'CITOYEN')}")
        report = self.client.post(
            "/api/operations/outages/",
            {"governorate": "Tunis", "district": "Menzah 6", "address": "14 Rue Liberté", "type": "PANNE_TRANSFORMATEUR"},
            format="json",
        )
        self.assertEqual(report.status_code, 201)
        outage_id = report.data["id"]

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {_make_token('2', 'OPERATEUR')}")
        assign = self.client.post(
            f"/api/operations/outages/{outage_id}/assign/",
            {"assignedTechnician": "Karim Trabelsi"},
            format="json",
        )
        self.assertEqual(assign.status_code, 200)
        self.assertEqual(assign.data["status"], "EN_COURS")

        alerts = self.client.get("/api/operations/fraud-alerts/")
        self.assertEqual(alerts.status_code, 200)
        self.assertEqual(len(alerts.data), 50)

        upd = self.client.patch(
            "/api/operations/fraud-alerts/FRD-2025-0001/status/",
            {"status": "VALIDE", "inspectorNotes": "Fraude confirmée"},
            format="json",
        )
        self.assertEqual(upd.status_code, 200)
        self.assertEqual(upd.data["status"], "VALIDE")

        tasks = self.client.get("/api/operations/tasks/")
        self.assertEqual(tasks.status_code, 200)
        self.assertEqual(len(tasks.data["tasks"]), 6)

        run_task = self.client.post("/api/operations/tasks/task-weather-sync/run/", {}, format="json")
        self.assertEqual(run_task.status_code, 200)
        self.assertEqual(run_task.data["task"]["executionCount"], 1429)

        notifs = self.client.get("/api/operations/notifications/")
        self.assertEqual(notifs.status_code, 200)
        self.assertGreaterEqual(len(notifs.data), 2)

        risks = self.client.get("/api/operations/equipment-risks/")
        self.assertEqual(risks.status_code, 200)
        self.assertEqual(len(risks.data), 4)

        nlp = self.client.post("/api/operations/outages/extract-nlp/", {"text": "Avis coupure Sfax"}, format="json")
        self.assertEqual(nlp.status_code, 200)
        self.assertEqual(nlp.data["governorate"], "Sfax")
