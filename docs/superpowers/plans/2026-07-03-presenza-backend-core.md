# Presenza Backend Core Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Django REST API for Presenza's core loop — a host creates an event and guest list, each guest gets an invite link, guests register their data + a facial photo, and the host approves/rejects each registration.

**Architecture:** API-first Django REST Framework backend. Hosts authenticate with JWT (SimpleJWT). Events and Guests are host-scoped resources. Guests register through a public token-based invite endpoint (no auth). Facial handling is isolated behind a small `faces` module so the heavy `face_recognition` dependency is mockable in tests; at registration we require that a face is detectable and store its encoding for future check-in matching (out of scope here).

**Tech Stack:** Python 3.11+, Django 5, Django REST Framework, djangorestframework-simplejwt, dj-database-url, python-dotenv, Pillow, face_recognition (dlib). PostgreSQL for dev/test/prod (local Postgres via `docker-compose.yml`, connection from a gitignored `.env`); SQLite only as a no-container fallback.

## Global Constraints

- Python 3.11+, Django 5.x, Django REST Framework 3.15+.
- Database: PostgreSQL for dev, test, and prod, selected via the `DATABASE_URL` env var (dj-database-url), loaded from a gitignored `.env` (python-dotenv). Local Postgres runs from `docker-compose.yml` (published on host port 5433). SQLite remains the in-code fallback only when no `DATABASE_URL` is set. No hardcoded DB credentials in source.
- All host-owned endpoints require JWT auth and are scoped to `request.user` — a host can never see or modify another host's events/guests.
- The guest invite/registration endpoints (`/api/invite/<token>/...`) are public (no auth) and identified solely by the guest's unique `invite_token` (UUID4).
- Facial logic lives only in `core/faces.py`. No other module imports `face_recognition` directly. This keeps `face_recognition` mockable and swappable (DeepFace later).
- Guest `status` values are exactly: `invited`, `registered`, `approved`, `rejected`. Use a `TextChoices` enum; never bare strings elsewhere.
- Every task ends green (all tests pass) and is committed.

---

## File Structure

- `manage.py` — Django entrypoint.
- `presenza/settings.py` — project settings (DRF, SimpleJWT, DB via env, media).
- `presenza/urls.py` — root URL conf.
- `core/` — the single app holding all domain logic.
  - `core/models.py` — `Event`, `Guest`.
  - `core/serializers.py` — DRF serializers.
  - `core/views.py` — auth, event, guest, invite views.
  - `core/urls.py` — app URL conf.
  - `core/faces.py` — isolated facial encoding module.
  - `core/tests/` — one test module per area.
- `requirements.txt` — pinned dependencies.

---

### Task 1: Project scaffold + host authentication

**Files:**
- Create: `requirements.txt`, `manage.py`, `presenza/__init__.py`, `presenza/settings.py`, `presenza/urls.py`, `presenza/wsgi.py`, `core/__init__.py`, `core/apps.py`, `core/views.py`, `core/serializers.py`, `core/urls.py`, `core/tests/__init__.py`
- Test: `core/tests/test_auth.py`

**Interfaces:**
- Consumes: nothing (first task).
- Produces:
  - `POST /api/auth/register/` — body `{username, email, password}` → 201 `{id, username, email}`.
  - `POST /api/auth/token/` — body `{username, password}` → 200 `{access, refresh}` (SimpleJWT).
  - `POST /api/auth/token/refresh/` — body `{refresh}` → 200 `{access}`.
  - Host = Django's built-in `django.contrib.auth.models.User`. Later tasks FK to `settings.AUTH_USER_MODEL`.

- [ ] **Step 1: Create requirements.txt**

```
Django>=5.0,<6.0
djangorestframework>=3.15
djangorestframework-simplejwt>=5.3
dj-database-url>=2.1
psycopg2-binary>=2.9
python-dotenv>=1.0
Pillow>=10.0
```

> Local Postgres runs from `docker-compose.yml` (`postgres:16-alpine`, host port 5433). Copy `.env.example` → `.env` (gitignored) with `DATABASE_URL=postgres://presenza:presenza@localhost:5433/presenza`; `settings.py` loads it via `load_dotenv`. Start it with `docker compose up -d` before running the app or tests.

> The facial backend (`face_recognition`, which builds `dlib` and needs `cmake` + a C++ toolchain) is deliberately NOT in `requirements.txt`. It is imported guardedly by `core/faces.py` (Task 4) and every test mocks it, so the whole suite runs without it. Install it only when enabling real facial detection in deployment: `brew install cmake && pip install face_recognition` (macOS) / `apt-get install cmake build-essential && pip install face_recognition` (Linux).

- [ ] **Step 2: Create the venv (Python 3.13), install deps, scaffold**

Run:
```bash
python3.13 -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
django-admin startproject presenza .
python manage.py startapp core
```
Expected: `manage.py`, `presenza/`, and `core/` created with no errors. Use `python3.13` explicitly — the machine's default `python3` is 3.9, which cannot run Django 5. All later steps run inside this activated venv.

- [ ] **Step 3: Configure settings**

Edit `presenza/settings.py`. Replace/add these blocks:

```python
import os
from pathlib import Path
import dj_database_url
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")  # DATABASE_URL etc. from gitignored .env

SECRET_KEY = os.environ.get("SECRET_KEY", "dev-insecure-key-change-me-in-production")  # >=32 bytes so SimpleJWT stays quiet in tests
DEBUG = os.environ.get("DEBUG", "1") == "1"
ALLOWED_HOSTS = os.environ.get("ALLOWED_HOSTS", "*").split(",")

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    "core",
]

# ... keep the default MIDDLEWARE, TEMPLATES, etc. ...

DATABASES = {
    "default": dj_database_url.config(
        default=os.environ.get("DATABASE_URL", f"sqlite:///{BASE_DIR / 'db.sqlite3'}"),
        conn_max_age=600,
    )
}

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ),
    "DEFAULT_PERMISSION_CLASSES": (
        "rest_framework.permissions.IsAuthenticated",
    ),
}

MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"
INVITE_BASE_URL = os.environ.get("INVITE_BASE_URL", "http://localhost:5173/invite")
```

- [ ] **Step 4: Write the failing auth test**

Create `core/tests/test_auth.py`:

```python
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
```

- [ ] **Step 5: Run test to verify it fails**

Run: `python manage.py test core.tests.test_auth -v 2`
Expected: FAIL (404 — routes not defined yet).

- [ ] **Step 6: Implement the register serializer + view**

Create `core/serializers.py`:

```python
from django.contrib.auth.models import User
from rest_framework import serializers


class HostRegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = User
        fields = ("id", "username", "email", "password")

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)
```

Add to `core/views.py`:

```python
from rest_framework import generics, permissions
from .serializers import HostRegisterSerializer


class HostRegisterView(generics.CreateAPIView):
    serializer_class = HostRegisterSerializer
    permission_classes = [permissions.AllowAny]
```

- [ ] **Step 7: Wire URLs**

Create `core/urls.py`:

```python
from django.urls import path
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from . import views

urlpatterns = [
    path("auth/register/", views.HostRegisterView.as_view()),
    path("auth/token/", TokenObtainPairView.as_view()),
    path("auth/token/refresh/", TokenRefreshView.as_view()),
]
```

Edit `presenza/urls.py`:

```python
from django.contrib import admin
from django.urls import path, include

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include("core.urls")),
]
```

- [ ] **Step 8: Run tests to verify they pass**

Run: `python manage.py test core.tests.test_auth -v 2`
Expected: PASS (2 tests).

- [ ] **Step 9: Commit**

```bash
git init && git add -A
git commit -m "feat: project scaffold + host JWT auth"
```

---

### Task 2: Event model + CRUD

**Files:**
- Modify: `core/models.py`, `core/serializers.py`, `core/views.py`, `core/urls.py`
- Create: `core/tests/test_events.py`
- Migration: generated

**Interfaces:**
- Consumes: authenticated `request.user` (Task 1).
- Produces:
  - `Event` model: `id`, `host` (FK User), `name` (str), `event_type` (choices: `wedding`, `debut_15`, `party`, `other`), `date` (date, nullable), `created_at`.
  - `GET/POST /api/events/`, `GET/PUT/PATCH/DELETE /api/events/<pk>/` — scoped to the requesting host.

- [ ] **Step 1: Write the failing test**

Create `core/tests/test_events.py`:

```python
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
        self.assertEqual(len(resp.data), 1)
        self.assertEqual(resp.data[0]["name"], "Ana")

    def test_requires_auth(self):
        resp = self.client.get("/api/events/")
        self.assertEqual(resp.status_code, 401)
```

- [ ] **Step 2: Run test to verify it fails**

Run: `python manage.py test core.tests.test_events -v 2`
Expected: FAIL (no `Event` model / no route).

- [ ] **Step 3: Add the Event model**

In `core/models.py`:

```python
from django.conf import settings
from django.db import models


class Event(models.Model):
    class Type(models.TextChoices):
        WEDDING = "wedding", "Casamento"
        DEBUT_15 = "debut_15", "15 Anos"
        PARTY = "party", "Festa"
        OTHER = "other", "Outro"

    host = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="events"
    )
    name = models.CharField(max_length=200)
    event_type = models.CharField(max_length=20, choices=Type.choices)
    date = models.DateField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name
```

- [ ] **Step 4: Add serializer + viewset**

In `core/serializers.py`:

```python
from .models import Event


class EventSerializer(serializers.ModelSerializer):
    class Meta:
        model = Event
        fields = ("id", "name", "event_type", "date", "created_at")
        read_only_fields = ("id", "created_at")
```

In `core/views.py`:

```python
from rest_framework import viewsets
from .models import Event
from .serializers import EventSerializer


class EventViewSet(viewsets.ModelViewSet):
    serializer_class = EventSerializer

    def get_queryset(self):
        return Event.objects.filter(host=self.request.user)

    def perform_create(self, serializer):
        serializer.save(host=self.request.user)
```

- [ ] **Step 5: Register the router**

In `core/urls.py`, add:

```python
from rest_framework.routers import DefaultRouter

router = DefaultRouter()
router.register("events", views.EventViewSet, basename="event")

urlpatterns += router.urls
```

- [ ] **Step 6: Make and run migrations, then tests**

Run:
```bash
python manage.py makemigrations core
python manage.py test core.tests.test_events -v 2
```
Expected: PASS (3 tests).

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: event model + host-scoped CRUD"
```

---

### Task 3: Guest model + host adds guest → invite link

**Files:**
- Modify: `core/models.py`, `core/serializers.py`, `core/views.py`, `core/urls.py`
- Create: `core/tests/test_guests.py`
- Migration: generated

**Interfaces:**
- Consumes: `Event` (Task 2), authenticated host.
- Produces:
  - `Guest` model: `id`, `event` (FK Event), `name` (str, host-provided), `phone` (str, host-provided), `invite_token` (UUID4, unique), `status` (`Guest.Status`, default `invited`), plus guest-filled fields added in Task 5 (`registered_name`, `num_companions`, `photo`, `face_encoding`, `registered_at`) — declare them all now nullable so migrations stay simple.
  - `Guest.Status` TextChoices: `INVITED="invited"`, `REGISTERED="registered"`, `APPROVED="approved"`, `REJECTED="rejected"`.
  - `POST /api/events/<event_id>/guests/` → 201 `{id, name, phone, status, invite_token, invite_url}`.
  - `GET /api/events/<event_id>/guests/?status=<status>` → host's guest list, optional status filter.

- [ ] **Step 1: Write the failing test**

Create `core/tests/test_guests.py`:

```python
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
        self.assertEqual(len(resp.data), 1)
        self.assertEqual(resp.data[0]["name"], "B")
```

- [ ] **Step 2: Run test to verify it fails**

Run: `python manage.py test core.tests.test_guests -v 2`
Expected: FAIL (no `Guest` model / no route).

- [ ] **Step 3: Add the Guest model**

In `core/models.py`:

```python
import uuid


class Guest(models.Model):
    class Status(models.TextChoices):
        INVITED = "invited", "Convidado"
        REGISTERED = "registered", "Cadastrado"
        APPROVED = "approved", "Aprovado"
        REJECTED = "rejected", "Rejeitado"

    event = models.ForeignKey(Event, on_delete=models.CASCADE, related_name="guests")
    name = models.CharField(max_length=200)
    phone = models.CharField(max_length=30, blank=True)
    invite_token = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.INVITED
    )
    # Guest-filled at registration (Task 5):
    registered_name = models.CharField(max_length=200, blank=True)
    num_companions = models.PositiveSmallIntegerField(default=0)
    photo = models.ImageField(upload_to="guest_photos/", null=True, blank=True)
    face_encoding = models.JSONField(null=True, blank=True)
    registered_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.name} ({self.status})"
```

- [ ] **Step 4: Add serializer with invite_url**

In `core/serializers.py`:

```python
from django.conf import settings
from .models import Guest


class GuestSerializer(serializers.ModelSerializer):
    invite_url = serializers.SerializerMethodField()

    class Meta:
        model = Guest
        fields = (
            "id", "name", "phone", "status", "invite_token", "invite_url",
            "num_companions", "registered_at", "created_at",
        )
        read_only_fields = ("id", "status", "invite_token", "num_companions",
                            "registered_at", "created_at")

    def get_invite_url(self, obj):
        return f"{settings.INVITE_BASE_URL}/{obj.invite_token}"
```

- [ ] **Step 5: Add the nested guest viewset**

In `core/views.py`:

```python
from django.shortcuts import get_object_or_404
from .models import Guest
from .serializers import GuestSerializer


class GuestViewSet(viewsets.ModelViewSet):
    serializer_class = GuestSerializer

    def get_event(self):
        return get_object_or_404(
            Event, pk=self.kwargs["event_id"], host=self.request.user
        )

    def get_queryset(self):
        qs = Guest.objects.filter(event=self.get_event())
        status = self.request.query_params.get("status")
        return qs.filter(status=status) if status else qs

    def perform_create(self, serializer):
        serializer.save(event=self.get_event())
```

- [ ] **Step 6: Register nested routes**

In `core/urls.py`, add explicit paths (keep it dependency-free — no nested-router lib):

```python
guest_list = views.GuestViewSet.as_view({"get": "list", "post": "create"})
guest_detail = views.GuestViewSet.as_view(
    {"get": "retrieve", "patch": "partial_update", "delete": "destroy"}
)

urlpatterns += [
    path("events/<int:event_id>/guests/", guest_list),
    path("events/<int:event_id>/guests/<int:pk>/", guest_detail),
]
```

- [ ] **Step 7: Make migrations and run tests**

Run:
```bash
python manage.py makemigrations core
python manage.py test core.tests.test_guests -v 2
```
Expected: PASS (3 tests).

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "feat: guest model + host adds guest with invite link"
```

---

### Task 4: Isolated facial encoding module

**Files:**
- Create: `core/faces.py`, `core/tests/test_faces.py`

**Interfaces:**
- Consumes: nothing app-specific.
- Produces:
  - `faces.extract_encoding(image_bytes: bytes) -> list[float] | None` — returns the 128-float encoding of the first detected face, or `None` if no face is found or the image can't be decoded.
  - This is the ONLY module that imports `face_recognition`. Task 5 calls it and mocks it in tests.

- [ ] **Step 1: Write the failing test (mock face_recognition)**

Create `core/tests/test_faces.py`:

```python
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

    @mock.patch("core.faces.face_recognition")
    def test_returns_none_when_no_face(self, fr):
        fr.load_image_file.return_value = "img"
        fr.face_encodings.return_value = []
        self.assertIsNone(faces.extract_encoding(b"fake-bytes"))

    @mock.patch("core.faces.face_recognition")
    def test_returns_none_on_unreadable_image(self, fr):
        fr.load_image_file.side_effect = Exception("bad image")
        self.assertIsNone(faces.extract_encoding(b"garbage"))
```

- [ ] **Step 2: Run test to verify it fails**

Run: `python manage.py test core.tests.test_faces -v 2`
Expected: FAIL (no `core/faces.py`).

- [ ] **Step 3: Implement the module**

Create `core/faces.py`:

```python
import io

try:
    import face_recognition
except ImportError:  # facial backend optional in dev/test (see requirements.txt note)
    face_recognition = None


def extract_encoding(image_bytes):
    """Return the 128-float encoding of the first face, or None.

    None means: no detectable face or an undecodable image. Callers should
    treat None as a rejected registration. Raises RuntimeError if the facial
    backend is not installed (a deployment misconfiguration, not a bad photo).
    """
    if face_recognition is None:
        raise RuntimeError(
            "Facial backend not installed. Run: pip install face_recognition"
        )
    try:
        image = face_recognition.load_image_file(io.BytesIO(image_bytes))
        encodings = face_recognition.face_encodings(image)
    except Exception:
        return None
    if not encodings:
        return None
    return [float(x) for x in encodings[0]]
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `python manage.py test core.tests.test_faces -v 2`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: isolated facial encoding module"
```

---

### Task 5: Public invite view + guest registration with facial

**Files:**
- Modify: `core/serializers.py`, `core/views.py`, `core/urls.py`
- Create: `core/tests/test_invite.py`

**Interfaces:**
- Consumes: `Guest` (Task 3), `faces.extract_encoding` (Task 4).
- Produces:
  - `GET /api/invite/<uuid:token>/` (public) → `{event_name, event_type, guest_name, status}`.
  - `POST /api/invite/<uuid:token>/register/` (public, multipart) — fields `registered_name`, `num_companions` (int, optional), `photo` (file). On success: stores photo, computes+stores `face_encoding`, sets `status=registered`, `registered_at=now`; returns 200 `{status}`. If no face detected → 400 `{detail: "Nenhum rosto detectado na foto."}`. If guest already `approved`/`rejected` → 409.

- [ ] **Step 1: Write the failing test**

Create `core/tests/test_invite.py`:

```python
from unittest import mock
from django.contrib.auth.models import User
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APITestCase
from core.models import Event, Guest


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
        photo = SimpleUploadedFile("me.jpg", b"jpeg-bytes", content_type="image/jpeg")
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

    @mock.patch("core.views.faces.extract_encoding", return_value=None)
    def test_register_without_face_rejected(self, _):
        photo = SimpleUploadedFile("bad.jpg", b"no-face", content_type="image/jpeg")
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
        photo = SimpleUploadedFile("me.jpg", b"jpeg-bytes", content_type="image/jpeg")
        resp = self.client.post(
            f"/api/invite/{self.guest.invite_token}/register/",
            {"registered_name": "Carlos", "photo": photo},
            format="multipart",
        )
        self.assertEqual(resp.status_code, 409)
```

- [ ] **Step 2: Run test to verify it fails**

Run: `python manage.py test core.tests.test_invite -v 2`
Expected: FAIL (no invite routes).

- [ ] **Step 3: Add the registration serializer**

In `core/serializers.py`:

```python
class GuestRegistrationSerializer(serializers.Serializer):
    registered_name = serializers.CharField(max_length=200)
    num_companions = serializers.IntegerField(min_value=0, default=0)
    photo = serializers.ImageField()
```

- [ ] **Step 4: Add invite views**

In `core/views.py`:

```python
from django.utils import timezone
from rest_framework import status as http_status
from rest_framework.response import Response
from rest_framework.views import APIView
from . import faces
from .serializers import GuestRegistrationSerializer


class InviteDetailView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, token):
        guest = get_object_or_404(Guest, invite_token=token)
        return Response({
            "event_name": guest.event.name,
            "event_type": guest.event.event_type,
            "guest_name": guest.name,
            "status": guest.status,
        })


class InviteRegisterView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request, token):
        guest = get_object_or_404(Guest, invite_token=token)
        if guest.status in (Guest.Status.APPROVED, Guest.Status.REJECTED):
            return Response(
                {"detail": "Cadastro já finalizado pelo anfitrião."},
                status=http_status.HTTP_409_CONFLICT,
            )
        serializer = GuestRegistrationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        photo = serializer.validated_data["photo"]
        encoding = faces.extract_encoding(photo.read())
        if encoding is None:
            return Response(
                {"detail": "Nenhum rosto detectado na foto."},
                status=http_status.HTTP_400_BAD_REQUEST,
            )
        photo.seek(0)
        guest.registered_name = serializer.validated_data["registered_name"]
        guest.num_companions = serializer.validated_data["num_companions"]
        guest.photo = photo
        guest.face_encoding = encoding
        guest.status = Guest.Status.REGISTERED
        guest.registered_at = timezone.now()
        guest.save()
        return Response({"status": guest.status})
```

- [ ] **Step 5: Wire invite URLs**

In `core/urls.py`, add:

```python
urlpatterns += [
    path("invite/<uuid:token>/", views.InviteDetailView.as_view()),
    path("invite/<uuid:token>/register/", views.InviteRegisterView.as_view()),
]
```

- [ ] **Step 6: Run tests to verify they pass**

Run: `python manage.py test core.tests.test_invite -v 2`
Expected: PASS (4 tests).

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: public invite view + guest registration with facial check"
```

---

### Task 6: Host approval / rejection

**Files:**
- Modify: `core/views.py`, `core/urls.py`
- Create: `core/tests/test_approval.py`

**Interfaces:**
- Consumes: `Guest` (Task 3), authenticated host.
- Produces:
  - `POST /api/events/<event_id>/guests/<pk>/approve/` → 200 `{status: "approved"}`.
  - `POST /api/events/<event_id>/guests/<pk>/reject/` → 200 `{status: "rejected"}`.
  - Both are host-only and scoped to the owning host; a non-owner gets 404.

- [ ] **Step 1: Write the failing test**

Create `core/tests/test_approval.py`:

```python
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `python manage.py test core.tests.test_approval -v 2`
Expected: FAIL (no approve/reject actions).

- [ ] **Step 3: Add approve/reject actions to GuestViewSet**

In `core/views.py`, add to `GuestViewSet` (import `action` and `Response` at top):

```python
from rest_framework.decorators import action

    # inside GuestViewSet:
    def _set_status(self, request, new_status):
        guest = get_object_or_404(
            Guest, pk=self.kwargs["pk"], event=self.get_event()
        )
        guest.status = new_status
        guest.save(update_fields=["status"])
        return Response({"status": guest.status})

    @action(detail=True, methods=["post"])
    def approve(self, request, event_id=None, pk=None):
        return self._set_status(request, Guest.Status.APPROVED)

    @action(detail=True, methods=["post"])
    def reject(self, request, event_id=None, pk=None):
        return self._set_status(request, Guest.Status.REJECTED)
```

- [ ] **Step 4: Wire the action URLs**

In `core/urls.py`, add:

```python
guest_approve = views.GuestViewSet.as_view({"post": "approve"})
guest_reject = views.GuestViewSet.as_view({"post": "reject"})

urlpatterns += [
    path("events/<int:event_id>/guests/<int:pk>/approve/", guest_approve),
    path("events/<int:event_id>/guests/<int:pk>/reject/", guest_reject),
]
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `python manage.py test core.tests.test_approval -v 2`
Expected: PASS (3 tests).

- [ ] **Step 6: Run the full suite**

Run: `python manage.py test -v 2`
Expected: PASS (all tasks' tests green — 18 tests total).

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: host approve/reject guest registrations"
```

---

## Out of scope for this plan (later plans)

- **WhatsApp Cloud API disparo** (paid auto-send) — separate plan.
- **Billing** (per-event / monthly) — separate plan.
- **React PWA frontend** (host dashboard + guest webcam capture) — separate plan; this backend is its API.
- **Facial matching / live check-in** — future; encodings are already stored to enable it.
