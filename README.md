# Yaptrap

A playful voice-enabled chat app with a React/Vite frontend and a Django API. Yaptrap includes local conversation history and search, light/dark themes, optional spoken replies, and friendly demo responses. Point Django at your own AI agent when you're ready.

## Run locally

### Django API

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python manage.py runserver
```

### React app

In another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the Vite URL shown in the terminal (normally `http://localhost:5173`).

## Connect your AI agent

Set `CHAT_AGENT_URL` and, if needed, `CHAT_AGENT_API_KEY` in the Django process environment. The backend sends a `POST` request with:

```json
{"message": "the latest message", "history": [{"role": "user", "content": "..."}]}
```

Your agent endpoint should return:

```json
{"reply": "your agent's response"}
```

The API key is only used server-side and is never exposed to the browser. To change the frontend API location, set `VITE_API_URL` before starting Vite.

Conversations are saved in the current browser's local storage. Voice input uses the browser's Web Speech API; individual replies can be read aloud, or enable **Voice replies** to speak responses automatically. Browser and language support varies. Voice recognition usually requires localhost or HTTPS.
