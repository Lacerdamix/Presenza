from django.contrib.auth.models import User
from rest_framework.test import APITestCase
from core.models import Event, Guest


class ApprovalTests(APITestCase):
    def setUp(self):
        self.ana = User.objects.create_user(username="ana", password="pw-12345678")
        self.bob = User.objects.create_user(username="bob", password="pw-12345678")
        self.event = Event.objects.create(host=self.ana, name="Ana", event_type="party")
        self.guest = Guest.objects.create(
            event=self.event, name="Carlos", status="registered"
        )

    def url(self, action):
        return f"/api/events/{self.event.id}/guests/{self.guest.id}/{action}/"

    def test_host_approves(self):
        self.client.force_authenticate(self.ana)
        resp = self.client.post(self.url("approve"))
        self.assertEqual(resp.status_code, 200)
        self.guest.refresh_from_db()
        self.assertEqual(self.guest.status, "approved")

    def test_host_rejects(self):
        self.client.force_authenticate(self.ana)
        resp = self.client.post(self.url("reject"))
        self.assertEqual(resp.status_code, 200)
        self.guest.refresh_from_db()
        self.assertEqual(self.guest.status, "rejected")

    def test_non_owner_cannot_approve(self):
        self.client.force_authenticate(self.bob)
        resp = self.client.post(self.url("approve"))
        self.assertEqual(resp.status_code, 404)
        self.guest.refresh_from_db()
        self.assertEqual(self.guest.status, "registered")

    def test_non_owner_cannot_reject(self):
        self.client.force_authenticate(self.bob)
        resp = self.client.post(self.url("reject"))
        self.assertEqual(resp.status_code, 404)
        self.guest.refresh_from_db()
        self.assertEqual(self.guest.status, "registered")
