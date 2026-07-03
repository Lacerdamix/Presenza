from unittest import mock
from django.test import SimpleTestCase
from core import faces


class FacesTests(SimpleTestCase):
    @mock.patch("core.faces.face_recognition")
    def test_returns_encoding_when_face_present(self, fr):
        fr.load_image_file.return_value = "img"
        fr.face_encodings.return_value = [[0.1] * 128]
        result = faces.extract_encoding(b"fake-bytes")
        self.assertEqual(len(result), 128)
        self.assertIsInstance(result[0], float)
        self.assertEqual(result[0], 0.1)

    @mock.patch("core.faces.face_recognition")
    def test_returns_none_when_no_face(self, fr):
        fr.load_image_file.return_value = "img"
        fr.face_encodings.return_value = []
        self.assertIsNone(faces.extract_encoding(b"fake-bytes"))

    @mock.patch("core.faces.face_recognition")
    def test_returns_none_on_unreadable_image(self, fr):
        fr.load_image_file.side_effect = Exception("bad image")
        self.assertIsNone(faces.extract_encoding(b"garbage"))

    @mock.patch("core.faces.face_recognition", None)
    def test_raises_when_backend_missing(self):
        self.assertRaises(RuntimeError, faces.extract_encoding, b"x")
