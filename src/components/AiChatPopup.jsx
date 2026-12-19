import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Send, User, Loader2, X, Trash2, MessageSquare } from 'lucide-react';
import { getAllExercises } from '@/lib/data';
import ExerciseName from '@/components/ExerciseName';

export default function AiChatPopup({ user, showToast }) {
  if (!user) return null;

  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      content: "Ask about workouts, exercise form, nutrition, or routine adjustments."
    }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [loading, setLoading] = useState(false);
  
  const messagesEndRef = useRef(null);

  // Load chat history on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('wg_ai_chat_history');
      if (saved) {
        try {
          setMessages(JSON.parse(saved));
        } catch (e) {
          console.warn('Failed to parse cached chat history', e);
        }
      }
    }
  }, []);

  // Auto-scroll to bottom of chat when new messages arrive
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, loading, isOpen]);

  // Persist messages to localStorage
  useEffect(() => {
    localStorage.setItem('wg_ai_chat_history', JSON.stringify(messages));
  }, [messages]);

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    if (!inputValue.trim() || loading) return;

    const userMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: inputValue
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue('');
    setLoading(true);

    try {
      const chatHistory = [...messages, userMessage].map(msg => ({
        role: msg.role,
        content: msg.content
      }));

      const res = await fetch('/api/workouts/ai-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: chatHistory,
          userProfile: user?.profile || null
        })
      });

      if (!res.ok) {
        throw new Error('API request failed');
      }

      const data = await res.json();

      setMessages(prev => [
        ...prev,
        {
          id: Date.now().toString(),
          role: 'assistant',
          content: data.content
        }
      ]);
    } catch (err) {
      console.error(err);
      showToast('Could not reach your AI Coach. Verify API configuration.', 'error');
      setMessages(prev => [
        ...prev,
        {
          id: Date.now().toString(),
          role: 'assistant',
          content: "Sorry, I ran into an issue communicating with my servers. Please make sure your `GEMINI_API_KEY` is configured correctly in the backend environment! 🛠️"
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  // Immediate send for quick suggestion chips
  const handleSendPrompt = async (promptText) => {
    if (loading) return;
    const userMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: promptText
    };

    setMessages(prev => [...prev, userMessage]);
    setLoading(true);

    try {
      const chatHistory = [...messages, userMessage].map(msg => ({
        role: msg.role,
        content: msg.content
      }));

      const res = await fetch('/api/workouts/ai-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: chatHistory,
          userProfile: user?.profile || null
        })
      });

      if (!res.ok) {
        throw new Error('API request failed');
      }

      const data = await res.json();

      setMessages(prev => [
        ...prev,
        {
          id: Date.now().toString(),
          role: 'assistant',
          content: data.content
        }
      ]);
    } catch (err) {
      console.error(err);
      showToast('Could not reach your AI Coach. Verify API configuration.', 'error');
      setMessages(prev => [
        ...prev,
        {
          id: Date.now().toString(),
          role: 'assistant',
          content: "Sorry, I ran into an issue communicating with my servers. Please make sure your `GEMINI_API_KEY` is configured correctly in the backend environment! 🛠️"
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleClearChat = () => {
    if (window.confirm("Are you sure you want to clear your conversation history?")) {
      const welcomeMsg = [
        {
          id: 'welcome',
          role: 'assistant',
          content: "Ask about workouts, exercise form, nutrition, or routine adjustments."
        }
      ];
      setMessages(welcomeMsg);
      localStorage.setItem('wg_ai_chat_history', JSON.stringify(welcomeMsg));
      showToast('Chat history cleared', 'info');
    }
  };

  const suggestedPrompts = [
    "What splits are best for 4 training days?",
    "How to improve barbell bench form?",
    "Tell me high protein vegetarian ideas",
    "Is progressive overload needed for core?",
    "How to recover from hamstring soreness?"
  ];

  const allExercises = useMemo(() => getAllExercises(), []);

  const renderFormattedContent = (content, isAssistant) => {
    if (!isAssistant || !content) return content;

    // Find known exercise names in message content
    const knownNames = allExercises.map(e => e.name).sort((a, b) => b.length - a.length);
    const regexPattern = new RegExp(`\\b(${knownNames.map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`, 'gi');

    const parts = [];
    let lastIndex = 0;
    let match;

    while ((match = regexPattern.exec(content)) !== null) {
      if (match.index > lastIndex) {
        parts.push(content.substring(lastIndex, match.index));
      }
      const matchedName = match[0];
      parts.push(
        <ExerciseName key={`${matchedName}-${match.index}`} name={matchedName} className="font-bold underline decoration-accent-cyan/50 text-accent-cyan" />
      );
      lastIndex = regexPattern.lastIndex;
    }

    if (lastIndex < content.length) {
      parts.push(content.substring(lastIndex));
    }

    return parts.length > 0 ? parts : content;
  };

  return (
    <>
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-40 h-11 px-3.5 rounded-md bg-surface border border-border hover:border-border-strong text-text-primary flex items-center gap-2 cursor-pointer transition-colors duration-150"
          title="Open assistant"
        >
          <MessageSquare className="w-4 h-4 text-accent" strokeWidth={1.75} />
          <span className="text-xs font-medium">Assistant</span>
        </button>
      )}

      {isOpen && (
        <div className="fixed bottom-20 right-4 sm:bottom-6 sm:right-6 z-50 w-[calc(100vw-2rem)] sm:w-[380px] h-[500px] max-h-[calc(100vh-120px)] bg-surface rounded-lg border border-border overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-border bg-surface-subtle flex items-center justify-between shrink-0">
            <div>
              <h3 className="text-sm font-semibold text-text-primary leading-none">
                Training assistant
              </h3>
              <span className="text-[11px] text-text-muted mt-1 block">
                Gemini
              </span>
            </div>

            <div className="flex items-center gap-1">
              {messages.length > 1 && (
                <button
                  type="button"
                  onClick={handleClearChat}
                  className="p-1.5 rounded-md text-text-muted hover:text-danger hover:bg-danger-subtle transition-colors cursor-pointer"
                  title="Clear chat"
                >
                  <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-md text-text-muted hover:text-text-primary hover:bg-surface transition-colors cursor-pointer"
                title="Close chat"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-background">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-2 max-w-[88%] ${
                    isUser ? 'ml-auto flex-row-reverse text-right' : 'mr-auto text-left'
                  }`}
                >
                  <div
                    className={`px-3 py-2 rounded-md text-xs leading-relaxed whitespace-pre-wrap text-left border ${
                      isUser
                        ? 'bg-accent text-accent-foreground border-accent'
                        : 'bg-surface border-border text-text-primary'
                    }`}
                  >
                    {renderFormattedContent(msg.content, !isUser)}
                  </div>
                </div>
              );
            })}

            {loading && (
              <div className="flex items-center gap-2 text-text-muted text-xs">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-accent" />
                <span>Thinking...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="border-t border-border bg-surface p-3 shrink-0 space-y-2">
            <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-hide">
              {suggestedPrompts.map((prompt, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSendPrompt(prompt)}
                  disabled={loading}
                  className="shrink-0 px-2.5 py-1 rounded-md bg-surface-subtle hover:border-border-strong border border-border text-[11px] font-medium text-text-secondary hover:text-text-primary transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Ask a question..."
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                disabled={loading}
                className="flex-grow h-9 px-3 rounded-md bg-background border border-border text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent disabled:opacity-75"
              />
              <button
                type="submit"
                disabled={loading || !inputValue.trim()}
                className="h-9 px-3 rounded-md bg-accent hover:bg-accent-hover text-accent-foreground flex items-center justify-center transition-colors cursor-pointer shrink-0 disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
