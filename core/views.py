from django.shortcuts import get_object_or_404
from rest_framework import generics, permissions, viewsets
from .serializers import HostRegisterSerializer, EventSerializer, GuestSerializer
from .models import Event, Guest


class HostRegisterView(generics.CreateAPIView):
    serializer_class = HostRegisterSerializer
    permission_classes = [permissions.AllowAny]


class EventViewSet(viewsets.ModelViewSet):
    serializer_class = EventSerializer

    def get_queryset(self):
        return Event.objects.filter(host=self.request.user)

    def perform_create(self, serializer):
        serializer.save(host=self.request.user)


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
