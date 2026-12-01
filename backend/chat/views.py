
import json
import logging
import requests

from django.conf import settings
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST

logger = logging.getLogger(__name__)


@csrf_exempt
@require_POST
def savage_chat(request):
    try:
        payload = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({"error": "Invalid JSON"}, status=400)

    if not isinstance(payload, dict):
        return JsonResponse({"error": "JSON object required"}, status=400)

    message = payload.get("message", "")
    history = payload.get("history", [])

    if not isinstance(message, str) or not message.strip():
        return JsonResponse({"error": "Message required"}, status=400)

    if not isinstance(history, list):
        return JsonResponse({"error": "History must be a list"}, status=400)

    if not settings.CHAT_AGENT_URL:
        return JsonResponse(
            {"error": "CHAT_AGENT_URL is not configured"},
            status=503
        )

    headers = {"Content-Type": "application/json"}

    if settings.CHAT_AGENT_API_KEY:
        headers["Authorization"] = (
            f"Bearer {settings.CHAT_AGENT_API_KEY}"
        )

    try:
        response = requests.post(
            settings.CHAT_AGENT_URL,
            headers=headers,
            json={
                "message": message.strip(),
                "history": history
            },
            timeout=180
        )

        response.raise_for_status()
        result = response.json()

        if not isinstance(result, dict):
            raise ValueError("Invalid AI response")

        return JsonResponse(result)

    except requests.RequestException:
        logger.exception("AI server request failed")
        return JsonResponse(
            {"error": "AI server unavailable"},
            status=502
        )

    except ValueError:
        logger.exception("Invalid AI response")
        return JsonResponse(
            {"error": "Invalid AI server response"},
            status=502
        )

from django.http import JsonResponse

def health_check(request):
    return JsonResponse({
        "status": "ok",
        "message": "Django backend is running"
    })

