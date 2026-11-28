from django.urls import path

from chat.views import chat

urlpatterns = [
    path("api/chat/", chat, name="chat"),
]
