import json
from unittest.mock import Mock, patch

from django.test import SimpleTestCase


class ChatEndpointTests(SimpleTestCase):
    def test_returns_playful_demo_reply(self):
        response = self.client.post(
            "/api/chat/",
            data=json.dumps({"message": "I have too much to do"}),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertIn("reply", response.json())
        self.assertIn("47 tabs", response.json()["reply"])

    def test_rejects_empty_message(self):
        response = self.client.post(
            "/api/chat/",
            data=json.dumps({"message": "  "}),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("error", response.json())

    @patch("chat.views.settings.CHAT_AGENT_URL", "https://agent.example/chat")
    @patch("chat.views.requests.post")
    def test_forwards_message_and_history_to_configured_agent(self, post):
        post.return_value = Mock(
            json=Mock(return_value={"reply": "A delightfully useful answer."})
        )
        history = [{"role": "user", "content": "Earlier question"}]
        response = self.client.post(
            "/api/chat/",
            data=json.dumps({"message": "One more thing", "history": history}),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"reply": "A delightfully useful answer."})
        self.assertEqual(post.call_args.kwargs["json"], {
            "message": "One more thing",
            "history": history,
        })
