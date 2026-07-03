from django.urls import path
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from rest_framework.routers import DefaultRouter
from . import views

router = DefaultRouter()
router.register("events", views.EventViewSet, basename="event")

guest_list = views.GuestViewSet.as_view({"get": "list", "post": "create"})
guest_detail = views.GuestViewSet.as_view(
    {"get": "retrieve", "patch": "partial_update", "delete": "destroy"}
)
guest_approve = views.GuestViewSet.as_view({"post": "approve"})
guest_reject = views.GuestViewSet.as_view({"post": "reject"})

urlpatterns = [
    path("auth/register/", views.HostRegisterView.as_view()),
    path("auth/token/", TokenObtainPairView.as_view()),
    path("auth/token/refresh/", TokenRefreshView.as_view()),
]

urlpatterns += router.urls

urlpatterns += [
    path("events/<int:event_id>/guests/", guest_list),
    path("events/<int:event_id>/guests/<int:pk>/", guest_detail),
]

urlpatterns += [
    path("events/<int:event_id>/guests/<int:pk>/approve/", guest_approve),
    path("events/<int:event_id>/guests/<int:pk>/reject/", guest_reject),
]

urlpatterns += [
    path("invite/<uuid:token>/", views.InviteDetailView.as_view()),
    path("invite/<uuid:token>/register/", views.InviteRegisterView.as_view()),
]
