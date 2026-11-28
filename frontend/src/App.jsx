import { useEffect, useRef, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000/api/chat/";
const CHAT_STORAGE_KEY = "yaptrap-conversations";
const ACTIVE_CHAT_STORAGE_KEY = "yaptrap-active-conversation";
const VOICE_REPLIES_STORAGE_KEY = "yaptrap-voice-replies";

const suggestions = [
  { icon: "01", title: "Roast my to-do list", detail: "Then help me actually do it", prompt: "Roast my to-do list and then help me pick the first thing. My list: " },
  { icon: "02", title: "Explain it like a raccoon", detail: "Curiosity, but with tiny hands", prompt: "Explain something complicated like I'm a clever raccoon. Pick a fun topic." },
  { icon: "03", title: "Write the awkward text", detail: "Kind, clear, zero weird energy", prompt: "Help me write a kind but direct message to someone. Here's the situation: " },
];

function loadChatState() {
  try {
    const saved = JSON.parse(localStorage.getItem(CHAT_STORAGE_KEY) || "[]");
    const conversations = Array.isArray(saved)
      ? saved.filter((conversation) =>
        conversation
        && typeof conversation.id === "string"
        && typeof conversation.title === "string"
        && Array.isArray(conversation.messages)
        && conversation.messages.every((message) =>
          message
          && ["user", "assistant"].includes(message.role)
          && typeof message.content === "string",
        ),
      ).sort((a, b) => b.updatedAt - a.updatedAt)
      : [];
    const activeId = localStorage.getItem(ACTIVE_CHAT_STORAGE_KEY);
    const active = conversations.find((conversation) => conversation.id === activeId);
    return {
      conversations,
      activeConversationId: active?.id || null,
      messages: active?.messages || [],
    };
  } catch (loadError) {
    console.error("Could not restore saved Yaptrap conversations.", loadError);
    return { conversations: [], activeConversationId: null, messages: [] };
  }
}

function makeConversationTitle(message) {
  const title = message.trim().replace(/\s+/g, " ");
  return title.length > 38 ? `${title.slice(0, 37)}…` : title;
}

function Icon({ name, size = 18 }) {
  const paths = {
    plus: <><path d="M12 5v14M5 12h14" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    mic: <><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3m-4 0h8" /></>,
    arrow: <><path d="M12 19V5m-7 7 7-7 7 7" /></>,
    speaker: <><path d="M11 5 6 9H3v6h3l5 4z" /><path d="M15.5 8.5a5 5 0 0 1 0 7m3-10a9 9 0 0 1 0 13" /></>,
    stop: <><rect x="6" y="6" width="12" height="12" rx="2" /></>,
    menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
    spark: <><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /><path d="m19 15 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z" /></>,
    moon: <><path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z" /></>,
    sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" /></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function App() {
  const [chatState, setChatState] = useState(loadChatState);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [mobileSidebar, setMobileSidebar] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [voiceReplies, setVoiceReplies] = useState(() => localStorage.getItem(VOICE_REPLIES_STORAGE_KEY) === "true");
  const [theme, setTheme] = useState(
    () => localStorage.getItem("yaptrap-theme") || localStorage.getItem("mirth-theme") || "light",
  );
  const { conversations, activeConversationId, messages } = chatState;
  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const recognitionRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, loading]);

  useEffect(() => {
    try {
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(conversations));
      if (activeConversationId) {
        localStorage.setItem(ACTIVE_CHAT_STORAGE_KEY, activeConversationId);
      } else {
        localStorage.removeItem(ACTIVE_CHAT_STORAGE_KEY);
      }
    } catch (storageError) {
      console.error("Could not save Yaptrap conversations.", storageError);
      setError("This conversation couldn't be saved in your browser. Check available storage.");
    }
  }, [conversations, activeConversationId]);

  useEffect(() => {
    const handleShortcut = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        startFresh();
      } else if (event.key === "Escape") {
        setMobileSidebar(false);
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  useEffect(() => () => {
    recognitionRef.current?.stop();
    window.speechSynthesis?.cancel();
  }, []);

  function toggleTheme() {
    setTheme((current) => {
      const next = current === "light" ? "dark" : "light";
      localStorage.setItem("yaptrap-theme", next);
      return next;
    });
  }

  function toggleVoiceReplies() {
    const next = !voiceReplies;
    localStorage.setItem(VOICE_REPLIES_STORAGE_KEY, String(next));
    setVoiceReplies(next);
    if (!next) stopSpeaking();
  }

  function saveConversation(conversationId, nextMessages, firstMessage, activate = false) {
    setChatState((current) => {
      const existing = current.conversations.find((conversation) => conversation.id === conversationId);
      const conversation = {
        id: conversationId,
        title: existing?.title || makeConversationTitle(firstMessage || nextMessages[0]?.content || "New conversation"),
        messages: nextMessages,
        updatedAt: Date.now(),
      };
      return {
        ...current,
        activeConversationId: activate || current.activeConversationId === conversationId
          ? conversationId
          : current.activeConversationId,
        messages: activate || current.activeConversationId === conversationId
          ? nextMessages
          : current.messages,
        conversations: [conversation, ...current.conversations.filter((item) => item.id !== conversationId)],
      };
    });
  }

  async function sendMessage(text = input) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    const nextMessages = [...messages, { role: "user", content: trimmed }];
    const conversationId = activeConversationId || crypto.randomUUID();
    saveConversation(conversationId, nextMessages, trimmed, true);
    setInput("");
    setError("");
    setLoading(true);
    try {
      const response = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed, history: messages }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The reply couldn't get through. Try again?");
      if (typeof data.reply !== "string" || !data.reply.trim()) {
        throw new Error("The chat server returned an empty reply. Try again?");
      }
      const replyMessages = [...nextMessages, { role: "assistant", content: data.reply }];
      saveConversation(conversationId, replyMessages, trimmed);
      if (voiceReplies) speak(data.reply);
    } catch (requestError) {
      setError(requestError.message || "Couldn't reach Yaptrap. Check that the Django server is running.");
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  }

  function toggleVoiceInput() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError("Voice input isn't available in this browser. Try Chrome or Edge.");
      return;
    }
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = navigator.language || "en-US";
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results).map((result) => result[0].transcript).join("");
      setInput(transcript);
      if (event.results[event.results.length - 1].isFinal) {
        setListening(false);
        inputRef.current?.focus();
      }
    };
    recognition.onerror = () => {
      setListening(false);
      setError("I couldn't catch that. Give the mic another try?");
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
    setError("");
  }

  function speak(text) {
    if (!window.speechSynthesis) {
      setError("Spoken replies aren't supported in this browser.");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
    setSpeaking(true);
  }

  function stopSpeaking() {
    window.speechSynthesis?.cancel();
    setSpeaking(false);
  }

  function openConversation(conversation) {
    if (loading) return;
    setChatState((current) => ({
      ...current,
      activeConversationId: conversation.id,
      messages: conversation.messages,
    }));
    setInput("");
    setError("");
    setSpeaking(false);
    window.speechSynthesis?.cancel();
    setMobileSidebar(false);
  }

  function startFresh() {
    setChatState((current) => ({ ...current, activeConversationId: null, messages: [] }));
    setInput("");
    setError("");
    window.speechSynthesis?.cancel();
    setSpeaking(false);
    setMobileSidebar(false);
    inputRef.current?.focus();
  }

  const visibleConversations = conversations.filter((conversation) =>
    conversation.title.toLowerCase().includes(searchQuery.trim().toLowerCase()),
  );

  return (
    <div className="app-shell" data-theme={theme}>
      {mobileSidebar && <button className="mobile-backdrop" onClick={() => setMobileSidebar(false)} aria-label="Close menu" />}
      <aside className={`sidebar ${mobileSidebar ? "sidebar-open" : ""}`}>
        <div className="brand-row">
          <a className="brand" href="#" onClick={(event) => { event.preventDefault(); startFresh(); }}>
            <span className="brand-mark"><span /></span>
            <span>yaptrap<span className="brand-period">.</span></span>
          </a>
          <span className="edition">SIDEKICK STUDIO</span>
        </div>
        <button className="new-chat" onClick={startFresh}><Icon name="plus" size={17} /> New conversation <span className="shortcut">⌘ K</span></button>
        <div className="sidebar-section">
          <div className="section-label">THE CONTROL ROOM</div>
          <label className="sidebar-search">
            <Icon name="search" size={15} />
            <input
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search conversations"
              aria-label="Search conversations"
            />
          </label>
        </div>
        <div className="history">
          <div className="section-label">YOUR RECENT PLOT TWISTS</div>
          {visibleConversations.length ? visibleConversations.map((conversation, index) => (
            <button
              key={conversation.id}
              className={`history-item ${activeConversationId === conversation.id ? "history-active" : ""}`}
              onClick={() => openConversation(conversation)}
              disabled={loading}
            >
              <span className={`history-indicator indicator-${index % 3}`} />
              <span>{conversation.title}</span>
            </button>
          )) : (
            <p className="history-empty">
              {searchQuery ? "No plot twists match that search." : "No saved chaos. Start your first conversation."}
            </p>
          )}
        </div>
        <div className="sidebar-bottom">
          <div className="side-note"><span className="note-star">✳</span><p>Big feelings.<br /><strong>Small next steps.</strong><br />No weird robot voice.</p></div>
          <div className="profile">
            <span className="avatar">Y</span>
            <span className="profile-copy"><strong>Your space</strong><small>Just you & Yaptrap</small></span>
            <span className="profile-local">SAVED HERE</span>
          </div>
        </div>
      </aside>

      <main className="main-panel">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setMobileSidebar(true)} aria-label="Open menu"><Icon name="menu" /></button>
          <div className="topbar-context"><span className="context-dot" /> No meetings. Just thoughts.</div>
          <div className="topbar-right"><span className="online-status"><i /> Here for it</span><button className={`voice-reply-toggle ${voiceReplies ? "enabled" : ""}`} onClick={toggleVoiceReplies} aria-pressed={voiceReplies} title="Automatically read Yaptrap's replies aloud"><Icon name="speaker" size={15} /><span>Voice replies</span><i /></button><button className="theme-toggle" onClick={toggleTheme} aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`} title={`Switch to ${theme === "light" ? "dark" : "light"} mode`}><Icon name={theme === "light" ? "moon" : "sun"} size={16} /><span>{theme === "light" ? "Night mode" : "Day mode"}</span></button></div>
        </header>

        <section className={`conversation ${messages.length ? "conversation-active" : ""}`}>
          {messages.length === 0 ? (
            <div className="home-layout">
              <div className="welcome">
                <div className="welcome-kicker"><span>✳</span> YOUR THINKING PARTNER (WITH A SENSE OF HUMOR)</div>
                <h1>What's the<br />plot <em>today?</em></h1>
                <p className="welcome-copy">Bring the big mess, the tiny question, or that text<br className="desktop-break" /> you've rewritten 14 times. We'll figure it out.</p>
                <div className="prompt-heading"><span>PICK YOUR SIDE QUEST</span><span>OR JUST START TYPING ↓</span></div>
                <div className="prompt-grid">
                  {suggestions.map((item) => (
                    <button className="prompt-card" key={item.title} onClick={() => { setInput(item.prompt); inputRef.current?.focus(); }}>
                      <span className="prompt-icon">{item.icon}</span>
                      <span className="prompt-copy"><span className="prompt-title">{item.title}</span><span className="prompt-detail">{item.detail}</span></span>
                      <span className="prompt-arrow">↗</span>
                    </button>
                  ))}
                </div>
                <div className="tiny-aside"><span className="aside-line" /> No question too weird. (We checked.)</div>
              </div>
              <aside className="mood-card">
                <div className="mood-card-top"><span>YOUR CO-PILOT</span><span className="mood-live"><i /> ONLINE-ISH</span></div>
                <div className="mascot-art" aria-label="Yaptrap mascot illustration" role="img">
                  <div className="mascot-sun" />
                  <div className="mascot-spark spark-one">✳</div>
                  <div className="mascot-spark spark-two">✦</div>
                  <div className="mascot"><div className="mascot-eye eye-left" /><div className="mascot-eye eye-right" /><div className="mascot-mouth" /><div className="mascot-cheek cheek-left" /><div className="mascot-cheek cheek-right" /></div>
                  <div className="mascot-caption">doing my best<br />with the information provided</div>
                </div>
                <div className="mood-card-bottom"><span>Current mood</span><strong>Optimistically nosy <span>↗</span></strong></div>
              </aside>
            </div>
          ) : (
            <div className="message-list">
              <div className="chat-date"><span /> THE PLOT SO FAR <span /></div>
              {messages.map((message, index) => (
                <article className={`message message-${message.role}`} key={`${index}-${message.role}`}>
                  {message.role === "assistant" && <div className="message-avatar"><span className="brand-mark mini"><span /></span></div>}
                  <div className="message-content">
                    <div className="message-label">{message.role === "user" ? "YOU" : "YAPTRAP"}</div>
                    <p>{message.content}</p>
                    {message.role === "assistant" && <button className="speak-button" onClick={() => speaking ? stopSpeaking() : speak(message.content)}><Icon name={speaking ? "stop" : "speaker"} size={14} /> {speaking ? "Stop reading" : "Read aloud"}</button>}
                  </div>
                </article>
              ))}
              {loading && <div className="message message-assistant"><div className="message-avatar"><span className="brand-mark mini"><span /></span></div><div className="message-content"><div className="message-label">YAPTRAP</div><div className="typing-indicator"><i /><i /><i /><span>consulting the tiny committee</span></div></div></div>}
              <div ref={bottomRef} />
            </div>
          )}
        </section>

        <div className="composer-wrap">
          {error && <div className="error-message" role="alert">{error}<button onClick={() => setError("")} aria-label="Dismiss error">×</button></div>}
          <form className="composer" onSubmit={(event) => { event.preventDefault(); sendMessage(); }}>
            <textarea
              ref={inputRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  sendMessage();
                }
              }}
              placeholder="What's taking up brain space?"
              rows="1"
              aria-label="Message Yaptrap"
            />
            <div className="composer-tools">
              <span className="voice-hint">{listening ? "I'm listening..." : "Say it or type it"}</span>
              <div className="composer-actions">
                <button className={`mic-button ${listening ? "is-listening" : ""}`} type="button" onClick={toggleVoiceInput} aria-label={listening ? "Stop voice input" : "Use voice input"}><Icon name="mic" size={17} /></button>
                <button className="send-button" type="submit" disabled={!input.trim() || loading} aria-label="Send message"><Icon name="arrow" size={17} /></button>
              </div>
            </div>
          </form>
          <div className="composer-foot"><span>Shift + Enter for a new line</span><span><Icon name="spark" size={13} /> Saved in this browser · sent to your server.</span></div>
        </div>
      </main>
    </div>
  );
}

export default App;
