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
            {
                "governorate": "Tunis",
                "district": "Menzah 6",
                "address": "14 Rue Liberté",
                "type": "PANNE_TRANSFORMATEUR",
                "lat": 36.8189,
                "lng": 10.1798,
            },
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

    def test_report_requires_real_coordinates_and_assignment_is_limited_to_20km(self):
        citizen = _make_token("1", "CITOYEN")
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {citizen}")
        missing = self.client.post(
            "/api/operations/outages/",
            {"governorate": "Tunis", "district": "Menzah 6", "address": "14 Rue Liberté"},
            format="json",
        )
        self.assertEqual(missing.status_code, 400)

        report = self.client.post(
            "/api/operations/outages/",
            {
                "governorate": "Tunis",
                "district": "Menzah 6",
                "address": "14 Rue Liberté",
                "lat": 36.8189,
                "lng": 10.1798,
            },
            format="json",
        )
        self.assertEqual(report.status_code, 201)

        operator = _make_token("2", "OPERATEUR")
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {operator}")
        far = self.client.post(
            f"/api/operations/outages/{report.data['id']}/assign/",
            {
                "assignedTechnician": "Technicien Sousse",
                "technicianId": "8",
                "technicianLat": 35.8256,
                "technicianLng": 10.6369,
            },
            format="json",
        )
        self.assertEqual(far.status_code, 400)

        near = self.client.post(
            f"/api/operations/outages/{report.data['id']}/assign/",
            {
                "assignedTechnician": "Karim Trabelsi",
                "technicianId": "3",
                "technicianLat": 36.7531,
                "technicianLng": 10.2189,
            },
            format="json",
        )
        self.assertEqual(near.status_code, 200)
