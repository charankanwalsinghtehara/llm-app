import json
import logging

import requests
from django.conf import settings
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST

logger = logging.getLogger(__name__)

import os
import json
import requests

from django.http import JsonResponse
from django.views.decorators.http import require_POST

@require_POST
def savage_chat(request):
    data = json.loads(request.body)

    message = data.get("message", "").strip()
    history = data.get("history", [])

    if not message:
        return JsonResponse(
            {"error": "Message required"},
            status=400
        )

    try:
        response = requests.post(
            os.environ["SAVAGE_API_URL"] + "/chat",
            headers={
                "Authorization": "Bearer " +
                os.environ["SAVAGE_API_KEY"]
            },
            json={
                "message": message,
                "history": history
            },
            timeout=180
        )

        response.raise_for_status()
        return JsonResponse(response.json())

    except requests.RequestException:
        return JsonResponse(
            {"error": "AI server unavailable"},
            status=503
        )



def _playful_reply(message):
    lower_message = message.lower()
    if any(word in lower_message for word in ("dish", "dishes", "laundry", "clean", "chores")):
        return (
            "The laundry has entered its third act, where the pile gets a speaking "
            "role. Let's not give it a spin-off: set a five-minute timer and do the "
            "smallest visible bit. One plate. One shirt. A sock reunion. Momentum "
            "is just procrastination with its shoes on."
        )
    if any(word in lower_message for word in ("overwhelmed", "too much", "where to start", "stressed")):
        return (
            "Your brain has opened 47 tabs and one of them is playing mysterious "
            "music. Don't solve all 47. Dump them onto a list, then pick the one "
            "thing that would make tomorrow-you send a thank-you note. That's the "
            "move. The rest can stay open; we are not IT."
        )
    if any(word in lower_message for word in ("email", "text", "message", "reply", "write")):
        return (
            "The ancient art of writing a normal message while rereading it 26 "
            "times. I can help. Give me the situation, who it's for, and whether "
            "you want kind, firm, or 'HR would approve this,' and I'll draft it."
        )
    if any(word in lower_message for word in ("explain", "what is", "how does", "why does")):
        return (
            "Absolutely. I can explain it without making you feel like you missed "
            "a prerequisite lecture in 2009. Tell me the topic and pick your "
            "flavor: plain English, an analogy, or 'explain it to a raccoon with "
            "excellent questions.'"
        )
    return (
        "Okay, I'm listening. We can turn this into a plan, make it make sense, "
        "or write the awkward message you keep rehearsing in the shower. Pick a "
        "lane—or give me one more detail and I'll make an educated guess. "
        "A *responsible* guess. I have a tiny clipboard."
    )


def _ask_agent(message, history):
    headers = {"Content-Type": "application/json"}
    if settings.CHAT_AGENT_API_KEY:
        headers["Authorization"] = f"Bearer {settings.CHAT_AGENT_API_KEY}"
    response = requests.post(
        settings.CHAT_AGENT_URL,
        json={"message": message, "history": history},
        headers=headers,
        timeout=30,
    )
    response.raise_for_status()
    data = response.json()
    if not isinstance(data, dict):
        raise ValueError("Configured agent response must be a JSON object.")
    reply = data.get("reply")
    if not isinstance(reply, str) or not reply.strip():
        raise ValueError("Configured agent response must include a non-empty 'reply' string.")
    return reply


@csrf_exempt
@require_POST
def chat(request):
    try:
        payload = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({"error": "Request body must be valid JSON."}, status=400)

    if not isinstance(payload, dict):
        return JsonResponse({"error": "Request body must be a JSON object."}, status=400)

    message = payload.get("message")
    history = payload.get("history", [])
    if not isinstance(message, str) or not message.strip():
        return JsonResponse({"error": "'message' must be a non-empty string."}, status=400)
    if not isinstance(history, list):
        return JsonResponse({"error": "'history' must be a list."}, status=400)

    try:
        reply = (
            _ask_agent(message.strip(), history)
            if settings.CHAT_AGENT_URL
            else _playful_reply(message.strip())
        )
    except (requests.RequestException, ValueError):
        logger.exception("Configured AI agent request failed")
        return JsonResponse(
            {"error": "The configured AI agent couldn't reply. Check its URL and response format."},
            status=502,
        )
    return JsonResponse({"reply": reply})
