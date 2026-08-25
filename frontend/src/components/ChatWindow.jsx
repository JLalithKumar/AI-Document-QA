import React, { useState, useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  addMessageToCurrentSession,
  appendToLastAssistantMessage,
  setLastAssistantSources,
  setStreaming,
} from '../redux/slices/chatSlice';
import MessageBubble from './MessageBubble';
import { Send, Sparkles, FileText, Globe, AlertCircle } from 'lucide-react';
import Loader from './Loader';

export default function ChatWindow() {
  const [question, setQuestion] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const messagesEndRef = useRef(null);

  const dispatch = useDispatch();
  const { currentSession, streaming } = useSelector((state) => state.chat);
  const { userInfo } = useSelector((state) => state.auth);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [currentSession?.messages, streaming]);

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!question.trim() || streaming || !currentSession) return;

    const userQ = question.trim();
    setQuestion('');
    setErrorMessage('');

    // 1. Add User Message to Redux
    dispatch(
      addMessageToCurrentSession({
        role: 'user',
        content: userQ,
        sources: [],
      })
    );

    // 2. Add empty Assistant Message to Redux for streaming text accumulation
    dispatch(
      addMessageToCurrentSession({
        role: 'assistant',
        content: '',
        sources: [],
      })
    );

    dispatch(setStreaming(true));

    try {
      // 3. Initiate SSE connection via Fetch API + ReadableStream reader
      const token = userInfo?.token;
      const response = await fetch(
        `/api/chat/sessions/${currentSession._id}/message`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ question: userQ }),
        }
      );

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.message || 'Failed to send message');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop(); // Keep last incomplete event frame in buffer

        for (const frame of lines) {
          if (!frame.trim()) continue;

          const eventMatch = frame.match(/event:\s*(\w+)/);
          const dataMatch = frame.match(/data:\s*(.+)/);

          if (eventMatch && dataMatch) {
            const eventType = eventMatch[1];
            try {
              const dataPayload = JSON.parse(dataMatch[1]);

              if (eventType === 'metadata') {
                if (dataPayload.sources) {
                  dispatch(setLastAssistantSources(dataPayload.sources));
                }
              } else if (eventType === 'token') {
                if (dataPayload.token) {
                  dispatch(appendToLastAssistantMessage(dataPayload.token));
                }
              } else if (eventType === 'done') {
                // Completed stream
              }
            } catch (err) {
              console.warn('SSE payload JSON parse error:', err);
            }
          }
        }
      }
    } catch (err) {
      console.error('SSE Stream Error:', err.message);
      setErrorMessage(err.message);
    } finally {
      dispatch(setStreaming(false));
    }
  };

  if (!currentSession) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-center glass-card rounded-2xl border border-slate-800">
        <Sparkles className="w-12 h-12 text-indigo-400 mb-3" />
        <h3 className="text-base font-semibold text-white">No Chat Session Selected</h3>
        <p className="text-xs text-slate-400 max-w-sm mt-1">
          Select an existing chat session from the sidebar or click "New Chat" to begin asking questions grounded in your documents.
        </p>
      </div>
    );
  }

  const documentScope = currentSession.document;

  return (
    <div className="h-full flex flex-col glass-card rounded-2xl border border-slate-800 overflow-hidden">
      
      {/* Scope Header */}
      <div className="px-6 py-4 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="p-2 rounded-xl bg-indigo-600/10 text-indigo-400 border border-indigo-500/20">
            {documentScope ? <FileText className="w-4 h-4" /> : <Globe className="w-4 h-4" />}
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white truncate max-w-md">
              {currentSession.title || 'Chat Session'}
            </h2>
            <div className="flex items-center space-x-2 text-[11px] text-slate-400 mt-0.5">
              <span>Scope:</span>
              <span className="font-semibold text-indigo-300">
                {documentScope ? `Single Document (${documentScope.filename})` : 'Chat Across All Documents'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Message List */}
      <div className="flex-1 p-6 overflow-y-auto space-y-6">
        {currentSession.messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center space-y-3 text-slate-400 my-auto py-12">
            <Sparkles className="w-8 h-8 text-indigo-400 animate-bounce" />
            <h4 className="text-sm font-semibold text-white">Ask your document a question</h4>
            <p className="text-xs max-w-sm">
              Answers are grounded strictly in your uploaded text chunks, complete with page citations.
            </p>
          </div>
        ) : (
          currentSession.messages.map((msg, idx) => {
            const isLastMessage = idx === currentSession.messages.length - 1;
            return (
              <MessageBubble
                key={idx}
                message={msg}
                isStreaming={isLastMessage && streaming}
              />
            );
          })
        )}

        {errorMessage && (
          <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Box */}
      <form onSubmit={handleSendMessage} className="p-4 border-t border-slate-800 bg-slate-950/80">
        <div className="relative flex items-center">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            disabled={streaming}
            placeholder={
              documentScope
                ? `Ask anything about ${documentScope.filename}...`
                : 'Ask a question across all your uploaded documents...'
            }
            className="w-full pl-4 pr-12 py-3 rounded-xl glass-input text-sm text-white placeholder:text-slate-500 focus:outline-none disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={!question.trim() || streaming}
            className="absolute right-2 p-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-40 disabled:hover:bg-indigo-600 transition-all shadow-md shadow-indigo-600/20"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
