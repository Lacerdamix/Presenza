from django.contrib.auth.models import User
from rest_framework.test import APITestCase


class EventTests(APITestCase):
    def setUp(self):
        self.ana = User.objects.create_user(username="ana", password="pw-12345678")
        self.bob = User.objects.create_user(username="bob", password="pw-12345678")

    def auth(self, user):
        self.client.force_authenticate(user=user)

    def test_create_event(self):
        self.auth(self.ana)
        resp = self.client.post(
            "/api/events/",
            {"name": "Casamento Ana", "event_type": "wedding", "date": "2026-09-10"},
            format="json",
        )
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(resp.data["name"], "Casamento Ana")

    def test_list_only_own_events(self):
        from core.models import Event
        Event.objects.create(host=self.ana, name="Ana", event_type="party")
        Event.objects.create(host=self.bob, name="Bob", event_type="party")
        self.auth(self.ana)
        resp = self.client.get("/api/events/")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["count"], 1)
        self.assertEqual(resp.data["results"][0]["name"], "Ana")

    def test_requires_auth(self):
        resp = self.client.get("/api/events/")
        self.assertEqual(resp.status_code, 401)

    def test_cannot_retrieve_others_event(self):
        from core.models import Event
        event = Event.objects.create(host=self.ana, name="Ana", event_type="party")
        self.auth(self.bob)
        resp = self.client.get(f"/api/events/{event.id}/")
        self.assertEqual(resp.status_code, 404)
