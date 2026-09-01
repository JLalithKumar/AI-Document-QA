import React, { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  fetchSessions,
  createSession,
  fetchSessionById,
  setCurrentSession,
  deleteSession,
} from '../redux/slices/chatSlice';
import ChatWindow from '../components/ChatWindow';
import { Plus, MessageSquare, Globe, FileText, Trash2 } from 'lucide-react';
import Loader from '../components/Loader';

export default function ChatPage() {
  const { id: routeSessionId } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const { sessions, currentSession, loading } = useSelector((state) => state.chat);

  useEffect(() => {
    dispatch(fetchSessions());
  }, [dispatch]);

  useEffect(() => {
    if (routeSessionId) {
      dispatch(fetchSessionById(routeSessionId));
    } else if (sessions.length > 0 && !currentSession) {
      dispatch(setCurrentSession(sessions[0]));
    }
  }, [routeSessionId, sessions, dispatch]);

  const handleCreateNewAllDocsChat = () => {
    dispatch(createSession({ documentId: null })).then((res) => {
      if (!res.error && res.payload) {
        navigate(`/chat/${res.payload._id}`);
      }
    });
  };

  const handleSelectSession = (session) => {
    dispatch(setCurrentSession(session));
    navigate(`/chat/${session._id}`);
  };

  const handleDeleteSession = (e, sessionId) => {
    e.stopPropagation();
    if (window.confirm('Are you sure you want to delete this chat session?')) {
      dispatch(deleteSession(sessionId)).then((res) => {
        if (!res.error) {
          // If we deleted the active session, navigate to /chat or another session
          if (currentSession && currentSession._id === sessionId) {
            const remaining = sessions.filter((s) => s._id !== sessionId);
            if (remaining.length > 0) {
              navigate(`/chat/${remaining[0]._id}`);
            } else {
              navigate('/chat');
            }
          }
        }
      });
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 h-[calc(100vh-5rem)]">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 h-full">
        
        {/* Sidebar: Chat Sessions List */}
        <div className="md:col-span-1 glass-card rounded-2xl p-4 border border-slate-800 flex flex-col h-full overflow-hidden">
          
          <button
            onClick={handleCreateNewAllDocsChat}
            className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 text-white text-xs font-semibold shadow-lg shadow-indigo-600/20 flex items-center justify-center space-x-2 transition-all mb-4 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>New Chat (All Docs)</span>
          </button>

          <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2 px-2 shrink-0">
            Recent Conversations
          </div>

          <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
            {loading && sessions.length === 0 ? (
              <Loader size="sm" label="Loading sessions..." />
            ) : sessions.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-500 italic">
                No chat sessions yet
              </div>
            ) : (
              sessions.map((sess) => {
                const isSelected = currentSession && currentSession._id === sess._id;
                const isSingleDoc = !!sess.document;

                return (
                  <div
                    key={sess._id}
                    onClick={() => handleSelectSession(sess)}
                    className={`w-full text-left p-3 rounded-xl transition-all duration-200 flex items-center justify-between group cursor-pointer ${
                      isSelected
                        ? 'bg-indigo-600/20 border border-indigo-500/30 text-white shadow-sm'
                        : 'hover:bg-slate-900/60 text-slate-300 hover:text-white border border-transparent'
                    }`}
                  >
                    <div className="flex items-start space-x-2.5 overflow-hidden flex-1 mr-2">
                      <div className="p-1.5 rounded-lg bg-slate-950 text-indigo-400 shrink-0 mt-0.5">
                        {isSingleDoc ? <FileText className="w-3.5 h-3.5" /> : <Globe className="w-3.5 h-3.5" />}
                      </div>
                      <div className="flex-1 overflow-hidden">
                        <p className="text-xs font-medium truncate">{sess.title || 'Untitled Session'}</p>
                        <p className="text-[10px] text-slate-400 truncate mt-0.5">
                          {isSingleDoc ? `Doc: ${sess.document?.filename || 'Document'}` : 'All Documents Scope'}
                        </p>
                      </div>
                    </div>

                    {/* Delete session button */}
                    <button
                      onClick={(e) => handleDeleteSession(e, sess._id)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 opacity-0 group-hover:opacity-100 transition-all shrink-0"
                      title="Delete chat session"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Main Area: Chat Window */}
        <div className="md:col-span-3 h-full">
          <ChatWindow />
        </div>

      </div>
    </div>
  );
}
