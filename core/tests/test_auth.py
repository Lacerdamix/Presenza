from django.contrib.auth.models import User
from rest_framework.test import APITestCase


class AuthTests(APITestCase):
    def test_register_creates_host(self):
        resp = self.client.post(
            "/api/auth/register/",
            {"username": "ana", "email": "ana@x.com", "password": "s3cret-pass"},
            format="json",
        )
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(resp.data["username"], "ana")
        self.assertNotIn("password", resp.data)
        self.assertTrue(User.objects.filter(username="ana").exists())

    def test_register_rejects_weak_password(self):
        resp = self.client.post(
            "/api/auth/register/",
            {"username": "weakuser", "email": "weak@x.com", "password": "password"},
            format="json",
        )
        self.assertEqual(resp.status_code, 400)
        self.assertFalse(User.objects.filter(username="weakuser").exists())

    def test_login_returns_jwt(self):
        User.objects.create_user(username="ana", password="s3cret-pass")
        resp = self.client.post(
            "/api/auth/token/",
            {"username": "ana", "password": "s3cret-pass"},
            format="json",
        )
        self.assertEqual(resp.status_code, 200)
        self.assertIn("access", resp.data)
        self.assertIn("refresh", resp.data)
