import React, { useState, useEffect, useRef, useCallback, useContext } from 'react';
import socket from '../services/socket';
import { AuthContext } from '../context/AuthContext';
import { useSeasonalTheme } from '../context/SeasonalThemeContext';
import { normalizeReactionKind } from '../utils/seasonalThemeCore';
import { ReactionVectorIcon } from './seasonal/SeasonalIcons';
import axios from 'axios';
import { toast } from 'react-hot-toast';

const ChatBox = ({ roomId, initialMessages = [] }) => {
  const { user } = useContext(AuthContext);
  const { themeMeta } = useSeasonalTheme();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [hearts, setHearts] = useState([]);
  const [showGifMenu, setShowGifMenu] = useState(false);
  const [gifSearch, setGifSearch] = useState('');
  const [gifs, setGifs] = useState([]);
  const [isTranslating, setIsTranslating] = useState(null);
  
  const chatContainerRef = useRef(null);
  const heartIdCounter = useRef(0);

  const spawnReaction = useCallback((rawKind = 'heart') => {
    const id = heartIdCounter.current++;
    const left = Math.random() * 76 + 12; // 12% to 88%
    const kind = normalizeReactionKind(rawKind);
    setHearts((prev) => [...prev, { id, left, kind }]);

    setTimeout(() => {
      setHearts((prev) => prev.filter((h) => h.id !== id));
    }, 1100);
  }, []);

  useEffect(() => {
    if (!Array.isArray(initialMessages) || initialMessages.length === 0) return;
    setMessages((prev) => {
      const existingIds = new Set(prev.map((m) => m.id).filter(Boolean));
      const hydrated = initialMessages
        .filter((m) => !m.id || !existingIds.has(m.id))
        .map((m, idx) => ({
          ...m,
          id: m.id || `hist-${idx}-${m.timestamp || Date.now()}`,
          isMe: Boolean(user?.username && m.senderUsername === user.username),
        }));
      if (hydrated.length === 0) return prev;
      return prev.length === 0 ? hydrated : [...hydrated, ...prev];
    });
  }, [initialMessages, user?.username]);

  useEffect(() => {
    const onChatMessage = (data) => {
      setMessages((prev) => [
        ...prev,
        {
          ...data,
          isMe: Boolean(user?.username && data?.senderUsername && data.senderUsername === user.username),
          id: data?.id || Math.random().toString(),
        },
      ]);
    };

    const onReaction = (payload) => {
      spawnReaction(payload);
    };

    socket.on('chat-message', onChatMessage);
    socket.on('reaction', onReaction);

    return () => {
      socket.off('chat-message', onChatMessage);
      socket.off('reaction', onReaction);
    };
  }, [spawnReaction, user?.username]);

  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTo({
        top: chatContainerRef.current.scrollHeight,
        behavior: 'smooth'
      });
    }
  }, [messages]);

  const searchGifs = async (query) => {
    try {
      const q = query || 'excited';
      // Lấy API Key từ biến môi trường (cần thêm VITE_GIPHY_API_KEY vào .env)
      const apiKey = import.meta.env.VITE_GIPHY_API_KEY || 'YOUR_GIPHY_API_KEY';
      const res = await axios.get(`https://api.giphy.com/v1/gifs/search?api_key=${apiKey}&q=${q}&limit=12`);
      setGifs(res.data.data || []);
    } catch (e) {
      console.log('GIF fetch error', e);
    }
  };

  useEffect(() => {
    if (showGifMenu && gifs.length === 0) searchGifs('excited');
  }, [showGifMenu]);

  useEffect(() => {
    const delay = setTimeout(() => {
      if (showGifMenu && gifSearch.trim()) searchGifs(gifSearch);
    }, 500);
    return () => clearTimeout(delay);
  }, [gifSearch]);

  const handleTranslate = async (msgId, text) => {
    setIsTranslating(msgId);
    try {
      const res = await axios.get(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=vi&dt=t&q=${encodeURIComponent(text)}`);
      const translatedText = res.data[0].map(item => item[0]).join('');
      setMessages(prev => prev.map(m => m.id === msgId ? { ...m, translatedText } : m));
    } catch (error) {
      toast.error('Lỗi dịch thuật');
    }
    setIsTranslating(null);
  };

  const sendMessage = (e, gifUrl = null) => {
    if (e) e.preventDefault();
    if (!input.trim() && !gifUrl) return;

    const newMsg = {
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      senderUsername: user?.username || '',
      senderId: user?.displayName || user?.username || 'me',
      avatarUrl: user?.avatarUrl,
      text: input,
      gifUrl: gifUrl,
      isMe: true
    };
    
    setMessages((prev) => [...prev, newMsg]);
    socket.emit('chat-message', { text: input, gifUrl: gifUrl, username: user?.username, displayName: user?.displayName, avatarUrl: user?.avatarUrl });
    setInput('');
    setShowGifMenu(false);
  };

  const sendReaction = (kind = 'heart') => {
    const safeKind = normalizeReactionKind(kind);
    spawnReaction(safeKind);
    socket.emit('reaction', { kind: safeKind });
  };

  const activeReactions = themeMeta?.reactions?.length
    ? themeMeta.reactions
    : [{ kind: 'heart', label: 'Thả tim' }];

  return (
    <div className="flex flex-col flex-1 min-h-0 overflow-hidden relative">
      {/* Floating Vector Reactions Container (0% Unicode Emoji — REQ-THEME-004 & REQ-THEME-005) */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-50">
        {hearts.map((h) => (
          <div
            key={h.id}
            className="absolute bottom-12 animate-float-up drop-shadow-[0_4px_12px_rgba(0,0,0,0.65)]"
            style={{ left: `${h.left}%` }}
          >
            <ReactionVectorIcon kind={h.kind} className="w-7 h-7" />
          </div>
        ))}
      </div>

      <div ref={chatContainerRef} className="flex-1 overflow-y-auto space-y-4 pr-2 scrollbar-thin pb-4">
        {messages.map((msg, i) => {
          return (
            <div key={msg.id || i} className={`flex ${msg.isMe ? 'justify-end' : 'justify-start'} mb-3 items-end gap-2`}>
              {!msg.isMe && (
                <img 
                  src={msg.avatarUrl || 'https://api.dicebear.com/7.x/avataaars/svg?seed=fallback'} 
                  alt="avatar" 
                  className="w-8 h-8 rounded-full bg-gray-800 flex-shrink-0" 
                />
              )}
              <div className="flex flex-col max-w-[75%] min-w-0">
                {!msg.isMe && <span className="text-xs text-gray-400 ml-1 mb-1 truncate w-full block">{msg.senderId}</span>}
                <div 
                  className={`rounded-2xl text-sm break-words ${
                    msg.gifUrl && !msg.text 
                      ? 'bg-transparent p-0' 
                      : (msg.isMe 
                          ? 'bg-[#c11119] text-white px-4 py-2 shadow-sm'
                          : 'bg-[#2a2a2a] text-gray-200 px-4 py-2 shadow-sm')
                  } ${msg.isMe ? 'rounded-br-sm' : 'rounded-bl-sm'}`}
                  style={{ wordBreak: 'break-word' }}
                >
                  {msg.gifUrl && <img src={msg.gifUrl} alt="GIF" className={`w-48 h-auto object-cover ${msg.gifUrl && !msg.text ? 'rounded-2xl ' + (msg.isMe ? 'rounded-br-sm' : 'rounded-bl-sm') : 'rounded-lg mb-1'}`} />}
                  {msg.text && <div>{msg.text}</div>}
                  {msg.translatedText && (
                    <div className="mt-1 pt-1 border-t border-white/20 text-xs opacity-90 italic">
                      {msg.translatedText}
                    </div>
                  )}
                </div>
                {!msg.isMe && msg.text && !msg.translatedText && (
                  <button 
                    onClick={() => handleTranslate(msg.id, msg.text)}
                    disabled={isTranslating === msg.id}
                    className="text-[10px] text-gray-500 hover:text-gray-300 ml-1 mt-1 text-left transition"
                  >
                    {isTranslating === msg.id ? 'Đang dịch...' : 'Dịch sang Tiếng Việt'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <form onSubmit={(e) => sendMessage(e)} className="mt-2 flex gap-1.5 sm:gap-2 items-center relative pb-1">
        {showGifMenu && (
          <div className="absolute bottom-full mb-2 left-0 w-[min(17rem,calc(100vw-2rem))] bg-[#181818] border border-gray-700 rounded-xl shadow-2xl p-2 z-50">
            <input 
              type="text" 
              placeholder="Tìm kiếm GIF..." 
              value={gifSearch}
              onChange={(e) => setGifSearch(e.target.value)}
              className="w-full bg-[#2a2a2a] text-white text-base sm:text-xs rounded-lg px-3 py-2 mb-2 outline-none focus:ring-1 focus:ring-[#c11119]"
            />
            <div className="grid grid-cols-3 gap-1 max-h-48 overflow-y-auto scrollbar-thin">
              {gifs.map(g => {
                const gifUrl = g.images?.fixed_height?.url || g.images?.original?.url || '';
                if (!gifUrl) return null;
                return (
                  <img 
                    key={g.id} 
                    src={gifUrl} 
                    alt="gif" 
                    className="w-full h-16 object-cover rounded cursor-pointer hover:opacity-80 transition"
                    onClick={() => sendMessage(null, gifUrl)}
                  />
                );
              })}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => setShowGifMenu(!showGifMenu)}
          className="text-gray-400 hover:text-white hover:bg-[#333] p-2 rounded-full font-bold text-xs transition-colors flex-shrink-0"
          title="Gửi GIF"
        >
          GIF
        </button>

        <div className="flex items-center gap-0.5 bg-[#202020] border border-white/[0.08] rounded-full px-1 py-0.5 flex-shrink-0 transition-all">
          {(input.trim().length > 0 ? activeReactions.slice(0, 1) : activeReactions).map(
            (item) => (
              <button
                key={item.kind}
                type="button"
                onClick={() => sendReaction(item.kind)}
                className="hover:bg-white/[0.1] active:scale-90 p-1 sm:p-1.5 rounded-full transition-all flex-shrink-0 cursor-pointer"
                title={item.label}
                aria-label={item.label}
              >
                <ReactionVectorIcon kind={item.kind} className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
              </button>
            )
          )}
        </div>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Nhập tin nhắn..."
          className="flex-1 bg-[#2a2a2a] text-white rounded-full px-4 py-2 sm:py-2.5 outline-none focus:ring-1 focus:ring-[#c11119] transition-all text-base sm:text-sm placeholder-gray-500 min-w-0"
        />
        <button 
          type="submit" 
          disabled={!input.trim()}
          className="bg-[#c11119] hover:bg-[#9a0e14] disabled:bg-[#2b2b2b] disabled:text-gray-600 text-white p-2.5 rounded-full transition-colors flex-shrink-0 flex items-center justify-center w-10 h-10"
          title="Gửi tin nhắn"
        >
          <svg className="w-4 h-4 ml-0.5" fill="currentColor" viewBox="0 0 24 24">
            <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
          </svg>
        </button>
      </form>
    </div>
  );
};

export default ChatBox;
