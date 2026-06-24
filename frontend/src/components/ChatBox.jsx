import React, { useState, useEffect, useRef, useCallback } from 'react';
import socket from '../services/socket';

const ChatBox = ({ roomId }) => {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [hearts, setHearts] = useState([]);
  const messagesEndRef = useRef(null);
  const heartIdCounter = useRef(0);

  const spawnHeart = useCallback(() => {
    const id = heartIdCounter.current++;
    const left = Math.random() * 80 + 10; // 10% to 90%
    setHearts(prev => [...prev, { id, left }]);
    
    setTimeout(() => {
      setHearts(prev => prev.filter(h => h.id !== id));
    }, 1000);
  }, []);

  useEffect(() => {
    socket.on('chat-message', (data) => {
      setMessages((prev) => [...prev, data]);
    });

    socket.on('reaction', () => {
      spawnHeart();
    });

    return () => {
      socket.off('chat-message');
      socket.off('reaction');
    };
  }, [spawnHeart]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = (e) => {
    e.preventDefault();
    if (!input.trim()) return;

    const newMsg = {
      senderId: 'me',
      text: input,
    };
    
    setMessages((prev) => [...prev, newMsg]);
    socket.emit('chat-message', input);
    setInput('');
  };

  const sendReaction = () => {
    spawnHeart();
    socket.emit('reaction');
  };

  return (
    <div className="flex flex-col h-full overflow-hidden relative">
      {/* Floating Hearts Container */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-50">
        {hearts.map(h => (
          <div 
            key={h.id} 
            className="absolute bottom-12 text-3xl animate-float-up"
            style={{ left: `${h.left}%` }}
          >
            ❤️
          </div>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto space-y-4 pr-2 scrollbar-thin pb-4">
        {messages.map((msg, i) => {
          const isMe = msg.senderId === 'me';
          return (
            <div key={i} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
              <div 
                className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm shadow-md ${
                  isMe 
                    ? 'bg-[#E50914] text-white rounded-br-sm'
                    : 'bg-gray-800 text-gray-200 border border-gray-700 rounded-bl-sm'
                }`}
              >
                {msg.text}
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      <form onSubmit={sendMessage} className="mt-auto flex gap-2 pt-2 border-t border-gray-800 mt-2">
        <button
          type="button"
          onClick={sendReaction}
          className="bg-gray-800 hover:bg-gray-700 text-xl px-3 rounded-lg border border-gray-700 transition"
          title="Thả tim"
        >
          ❤️
        </button>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Nhắn tin..."
          className="flex-1 bg-gray-800 text-white rounded-lg px-3 py-3 border border-gray-700 focus:outline-none focus:border-[#E50914] transition-all text-sm"
        />
        <button 
          type="submit" 
          disabled={!input.trim()}
          className="bg-[#E50914] hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed text-white px-4 py-2 rounded-lg font-bold transition-colors"
        >
          Gửi
        </button>
      </form>
    </div>
  );
};

export default ChatBox;
