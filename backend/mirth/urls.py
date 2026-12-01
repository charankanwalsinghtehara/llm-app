from django.urls import path
from django.http import JsonResponse
from chat.views import savage_chat


def health_check(request):
    return JsonResponse({
        "status": "ok",
        "message": "Django backend is running"
    })


urlpatterns = [
    path("health/", health_check, name="health_check"),
    path("api/chat/", savage_chat, name="chat"),
]
