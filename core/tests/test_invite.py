import io
import tempfile
from unittest import mock
from django.contrib.auth.models import User
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from PIL import Image
from rest_framework.test import APITestCase
from core.models import Event, Guest


def _jpeg_bytes():
    # ponytail: DRF's ImageField validates real image content via Pillow (already
    # a dependency of Guest.photo), so fixtures must be a decodable image, not
    # arbitrary bytes - otherwise "no face" tests would 400 on bad image data
    # instead of exercising the mocked faces.extract_encoding path.
    buf = io.BytesIO()
    Image.new("RGB", (2, 2)).save(buf, format="JPEG")
    return buf.getvalue()


@override_settings(MEDIA_ROOT=tempfile.mkdtemp())
class InviteTests(APITestCase):
    def setUp(self):
        self.ana = User.objects.create_user(username="ana", password="pw-12345678")
        self.event = Event.objects.create(host=self.ana, name="Ana", event_type="party")
        self.guest = Guest.objects.create(event=self.event, name="Carlos")

    def test_view_invite_is_public(self):
        resp = self.client.get(f"/api/invite/{self.guest.invite_token}/")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["event_name"], "Ana")
        self.assertEqual(resp.data["guest_name"], "Carlos")
        self.assertEqual(resp.data["status"], "invited")

    @mock.patch("core.views.faces.extract_encoding", return_value=[0.2] * 128)
    def test_register_with_face_sets_registered(self, _):
        photo = SimpleUploadedFile("me.jpg", _jpeg_bytes(), content_type="image/jpeg")
        resp = self.client.post(
            f"/api/invite/{self.guest.invite_token}/register/",
            {"registered_name": "Carlos Silva", "num_companions": 2, "photo": photo},
            format="multipart",
        )
        self.assertEqual(resp.status_code, 200)
        self.guest.refresh_from_db()
        self.assertEqual(self.guest.status, "registered")
        self.assertEqual(self.guest.num_companions, 2)
        self.assertIsNotNone(self.guest.face_encoding)
        self.assertIsNotNone(self.guest.registered_at)

    @mock.patch("core.views.faces.extract_encoding", side_effect=RuntimeError)
    def test_register_returns_503_when_backend_missing(self, _):
        photo = SimpleUploadedFile("me.jpg", _jpeg_bytes(), content_type="image/jpeg")
        resp = self.client.post(
            f"/api/invite/{self.guest.invite_token}/register/",
            {"registered_name": "Carlos", "photo": photo},
            format="multipart",
        )
        self.assertEqual(resp.status_code, 503)
        self.guest.refresh_from_db()
        self.assertEqual(self.guest.status, "invited")

    @mock.patch("core.views.faces.extract_encoding", return_value=None)
    def test_register_without_face_rejected(self, _):
        photo = SimpleUploadedFile("bad.jpg", _jpeg_bytes(), content_type="image/jpeg")
        resp = self.client.post(
            f"/api/invite/{self.guest.invite_token}/register/",
            {"registered_name": "Carlos", "photo": photo},
            format="multipart",
        )
        self.assertEqual(resp.status_code, 400)
        self.guest.refresh_from_db()
        self.assertEqual(self.guest.status, "invited")

    @mock.patch("core.views.faces.extract_encoding", return_value=[0.2] * 128)
    def test_cannot_register_after_decision(self, _):
        self.guest.status = "approved"
        self.guest.save()
        photo = SimpleUploadedFile("me.jpg", _jpeg_bytes(), content_type="image/jpeg")
        resp = self.client.post(
            f"/api/invite/{self.guest.invite_token}/register/",
            {"registered_name": "Carlos", "photo": photo},
            format="multipart",
        )
        self.assertEqual(resp.status_code, 409)
