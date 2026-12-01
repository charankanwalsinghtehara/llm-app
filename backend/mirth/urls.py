
from django.urls import path
from django.http import JsonResponse
from chat.views import savage_chat


def home(request):
    return JsonResponse({
        "status": "online",
        "model": "English Savage GPT",
        "message": "Backend is running"
    })


urlpatterns = [
    path("", home, name="home"),
    path("chat/", savage_chat, name="savage_chat"),
    path("health/", health_check, name="health_check"),


]
