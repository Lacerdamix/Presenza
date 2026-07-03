from django.contrib.auth.models import User
from rest_framework.test import APITestCase
from core.models import Event


class GuestCreateTests(APITestCase):
    def setUp(self):
        self.ana = User.objects.create_user(username="ana", password="pw-12345678")
        self.bob = User.objects.create_user(username="bob", password="pw-12345678")
        self.event = Event.objects.create(host=self.ana, name="Ana", event_type="party")

    def test_host_adds_guest_gets_invite_url(self):
        self.client.force_authenticate(self.ana)
        resp = self.client.post(
            f"/api/events/{self.event.id}/guests/",
            {"name": "Carlos", "phone": "+5511999998888"},
            format="json",
        )
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(resp.data["status"], "invited")
        self.assertIn("invite_token", resp.data)
        self.assertTrue(resp.data["invite_url"].endswith(resp.data["invite_token"]))

    def test_cannot_add_guest_to_others_event(self):
        self.client.force_authenticate(self.bob)
        resp = self.client.post(
            f"/api/events/{self.event.id}/guests/",
            {"name": "Carlos", "phone": "+5511999998888"},
            format="json",
        )
        self.assertEqual(resp.status_code, 404)

    def test_list_guests_filtered_by_status(self):
        from core.models import Guest
        Guest.objects.create(event=self.event, name="A", status="invited")
        Guest.objects.create(event=self.event, name="B", status="registered")
        self.client.force_authenticate(self.ana)
        resp = self.client.get(f"/api/events/{self.event.id}/guests/?status=registered")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["count"], 1)
        self.assertEqual(resp.data["results"][0]["name"], "B")
