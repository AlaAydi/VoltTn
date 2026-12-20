from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient

from identity.models import User


class IdentityServiceTests(TestCase):
    def setUp(self):
        call_command("seed_identity")
        self.client = APIClient()

    def test_seed_creates_demo_users(self):
        self.assertTrue(User.objects.filter(email="citoyen@volttn.tn").exists())
        self.assertTrue(User.objects.filter(email="admin@volttn.tn", role="ADMIN").exists())

    def test_login_and_me_profile(self):
        res = self.client.post(
            "/api/auth/token/",
            {"email": "citoyen@volttn.tn", "password": "citoyen123"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertIn("access", res.data)
        self.assertEqual(res.data["user"]["role"], "CITOYEN")

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")
        me_res = self.client.get("/api/auth/me/")
        self.assertEqual(me_res.status_code, 200)
        self.assertEqual(me_res.data["email"], "citoyen@volttn.tn")

        patch_res = self.client.patch(
            "/api/auth/me/",
            {"phone": "+216 20 111 222", "consumptionThresholdKwh": 500},
            format="json",
        )
        self.assertEqual(patch_res.status_code, 200)
        self.assertEqual(patch_res.data["consumptionThresholdKwh"], 500)

    def test_blocked_user_cannot_login(self):
        res = self.client.post(
            "/api/auth/token/",
            {"email": "nizar.romdhane@gmail.com", "password": "citoyen123"},
            format="json",
        )
        self.assertIn(res.status_code, (401, 403))

    def test_register_and_admin_actions(self):
        reg = self.client.post(
            "/api/auth/register/",
            {
                "name": "Ali Gharbi",
                "email": "ali.gharbi@volttn.tn",
                "password": "password123",
                "role": "CITOYEN",
                "governorate": "Sfax",
            },
            format="json",
        )
        self.assertEqual(reg.status_code, 201)
        self.assertIn("access", reg.data)
        new_id = reg.data["user"]["id"]

        login_admin = self.client.post(
            "/api/auth/token/",
            {"email": "admin@volttn.tn", "password": "admin123"},
            format="json",
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login_admin.data['access']}")

        users_res = self.client.get("/api/auth/users/")
        self.assertEqual(users_res.status_code, 200)
        self.assertGreaterEqual(len(users_res.data), 4)

        role_res = self.client.patch(f"/api/auth/users/{new_id}/role/", {"role": "OPERATEUR"}, format="json")
        self.assertEqual(role_res.status_code, 200)
        self.assertEqual(role_res.data["role"], "OPERATEUR")

        status_res = self.client.patch(f"/api/auth/users/{new_id}/status/", {}, format="json")
        self.assertEqual(status_res.status_code, 200)
        self.assertEqual(status_res.data["status"], "BLOQUE")

        tech_res = self.client.get("/api/auth/technicians/")
        self.assertEqual(tech_res.status_code, 200)
        self.assertGreaterEqual(len(tech_res.data), 1)

        stats_res = self.client.get("/api/auth/stats/")
        self.assertEqual(stats_res.status_code, 200)
        self.assertGreaterEqual(stats_res.data["totalUsers"], 11)
