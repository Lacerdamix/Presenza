from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, permissions, viewsets
from rest_framework import status as http_status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView
from . import faces
from .serializers import (
    HostRegisterSerializer,
    EventSerializer,
    GuestSerializer,
    GuestRegistrationSerializer,
)
from .models import Event, Guest


class HostRegisterView(generics.CreateAPIView):
    serializer_class = HostRegisterSerializer
    permission_classes = [permissions.AllowAny]


class EventViewSet(viewsets.ModelViewSet):
    serializer_class = EventSerializer

    def get_queryset(self):
        return Event.objects.filter(host=self.request.user).order_by("id")

    def perform_create(self, serializer):
        serializer.save(host=self.request.user)


class GuestViewSet(viewsets.ModelViewSet):
    serializer_class = GuestSerializer

    def get_event(self):
        return get_object_or_404(
            Event, pk=self.kwargs["event_id"], host=self.request.user
        )

    def get_queryset(self):
        qs = Guest.objects.filter(event=self.get_event()).order_by("id")
        status = self.request.query_params.get("status")
        return qs.filter(status=status) if status else qs

    def perform_create(self, serializer):
        serializer.save(event=self.get_event())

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
        try:
            encoding = faces.extract_encoding(photo.read())
        except RuntimeError:
            return Response(
                {"detail": "Cadastro temporariamente indisponível. Tente novamente em instantes."},
                status=http_status.HTTP_503_SERVICE_UNAVAILABLE,
            )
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
