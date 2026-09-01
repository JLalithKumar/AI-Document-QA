import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api';

export const fetchSessions = createAsyncThunk(
  'chat/fetchSessions',
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await api.get('/chat/sessions');
      return data;
    } catch (error) {
      return rejectWithValue(
        error.response && error.response.data.message
          ? error.response.data.message
          : error.message
      );
    }
  }
);

export const createSession = createAsyncThunk(
  'chat/createSession',
  async ({ documentId = null } = {}, { rejectWithValue }) => {
    try {
      const { data } = await api.post('/chat/sessions', { documentId });
      return data;
    } catch (error) {
      return rejectWithValue(
        error.response && error.response.data.message
          ? error.response.data.message
          : error.message
      );
    }
  }
);

export const fetchSessionById = createAsyncThunk(
  'chat/fetchSessionById',
  async (sessionId, { rejectWithValue }) => {
    try {
      const { data } = await api.get(`/chat/sessions/${sessionId}`);
      return data;
    } catch (error) {
      return rejectWithValue(
        error.response && error.response.data.message
          ? error.response.data.message
          : error.message
      );
    }
  }
);

export const deleteSession = createAsyncThunk(
  'chat/deleteSession',
  async (sessionId, { rejectWithValue }) => {
    try {
      const { data } = await api.delete(`/chat/sessions/${sessionId}`);
      return data;
    } catch (error) {
      return rejectWithValue(
        error.response && error.response.data.message
          ? error.response.data.message
          : error.message
      );
    }
  }
);

const chatSlice = createSlice({
  name: 'chat',
  initialState: {
    sessions: [],
    currentSession: null,
    loading: false,
    streaming: false,
    error: null,
  },
  reducers: {
    setCurrentSession: (state, action) => {
      state.currentSession = action.payload;
    },
    addMessageToCurrentSession: (state, action) => {
      if (state.currentSession) {
        state.currentSession.messages.push(action.payload);
      }
    },
    appendToLastAssistantMessage: (state, action) => {
      if (state.currentSession && state.currentSession.messages.length > 0) {
        const lastMsg = state.currentSession.messages[state.currentSession.messages.length - 1];
        if (lastMsg.role === 'assistant') {
          lastMsg.content += action.payload;
        }
      }
    },
    setLastAssistantSources: (state, action) => {
      if (state.currentSession && state.currentSession.messages.length > 0) {
        const lastMsg = state.currentSession.messages[state.currentSession.messages.length - 1];
        if (lastMsg.role === 'assistant') {
          lastMsg.sources = action.payload;
        }
      }
    },
    setStreaming: (state, action) => {
      state.streaming = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch Sessions
      .addCase(fetchSessions.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchSessions.fulfilled, (state, action) => {
        state.loading = false;
        state.sessions = action.payload;
      })
      .addCase(fetchSessions.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Create Session
      .addCase(createSession.fulfilled, (state, action) => {
        state.sessions.unshift(action.payload);
        state.currentSession = action.payload;
      })
      // Fetch Session By ID
      .addCase(fetchSessionById.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchSessionById.fulfilled, (state, action) => {
        state.loading = false;
        state.currentSession = action.payload;
      })
      // Delete Session
      .addCase(deleteSession.fulfilled, (state, action) => {
        const deletedId = action.payload?.id || action.meta.arg;
        state.sessions = state.sessions.filter((s) => s._id !== deletedId);
        if (state.currentSession && state.currentSession._id === deletedId) {
          state.currentSession = state.sessions.length > 0 ? state.sessions[0] : null;
        }
      });
  },
});

export const {
  setCurrentSession,
  addMessageToCurrentSession,
  appendToLastAssistantMessage,
  setLastAssistantSources,
  setStreaming,
} = chatSlice.actions;

export default chatSlice.reducer;
