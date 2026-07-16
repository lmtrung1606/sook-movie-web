import React, { useState, useRef, useEffect } from 'react';
import apiClient from '../utils/apiClient';

const AIChatWidget = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    { role: 'assistant', content: 'Xin chào! Tôi là trợ lý AI Phim Ảnh. Tôi có thể giúp bạn tìm kiếm phim, giải đáp thắc mắc về diễn viên, đạo diễn, và nhiều hơn nữa!' }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!input.trim()) return;

    const userMessage = { role: 'user', content: input };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const response = await apiClient.post('/api/ai/chat', {
        messages: [...messages, userMessage].map(m => ({ role: m.role, content: m.content }))
      });
      setMessages(prev => [...prev, response.data.response]);
    } catch (error) {
      console.error('Lỗi khi gọi AI:', error);
      setMessages(prev => [...prev, { role: 'assistant', content: 'Xin lỗi, hiện tại tôi đang gặp sự cố kết nối. Vui lòng thử lại sau!' }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-[9999]">
      {isOpen && (
        <div className="bg-[#181818] border border-gray-700 rounded-2xl shadow-2xl w-[90vw] sm:w-96 h-[500px] flex flex-col mb-4 overflow-hidden shadow-black/50 transition-all duration-300">
          {/* Header */}
          <div className="bg-[#E50914] text-white p-4 flex justify-between items-center shadow-md">
            <div className="flex items-center gap-2">
              <span className="text-xl">🤖</span>
              <h3 className="font-bold text-lg">AI Phim Ảnh</h3>
            </div>
            <button onClick={() => setIsOpen(false)} className="hover:text-gray-300 transition-colors">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#141414] scrollbar-thin scrollbar-thumb-gray-600 scrollbar-track-transparent">
            {messages.map((msg, index) => (
              <div key={index} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div 
                  className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm leading-relaxed ${msg.role === 'user' ? 'bg-[#c11119] text-white rounded-br-sm' : 'bg-[#2a2a2a] text-gray-200 rounded-bl-sm border border-gray-700'}`}
                  style={{ wordBreak: 'break-word' }}
                >
                  {msg.content}
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="flex justify-start">
                <div className="bg-[#2a2a2a] text-gray-400 rounded-2xl rounded-bl-sm px-4 py-2.5 flex items-center gap-1.5 border border-gray-700">
                  <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-ping"></div>
                  <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-ping" style={{ animationDelay: '0.2s' }}></div>
                  <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-ping" style={{ animationDelay: '0.4s' }}></div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <form onSubmit={handleSubmit} className="p-3 bg-[#181818] border-t border-gray-700 flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Nhập câu hỏi của bạn..."
              className="flex-1 bg-[#2a2a2a] text-white rounded-full px-4 py-2 outline-none focus:ring-1 focus:ring-[#c11119] transition-all text-sm placeholder-gray-500"
            />
            <button 
              type="submit"
              disabled={!input.trim() || isLoading}
              className="bg-[#c11119] hover:bg-[#9a0e14] disabled:bg-[#2b2b2b] disabled:text-gray-600 text-white p-2 rounded-full transition-colors flex items-center justify-center w-10 h-10 flex-shrink-0"
            >
              <svg className="w-4 h-4 ml-0.5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
              </svg>
            </button>
          </form>
        </div>
      )}

      {/* Floating Button */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="bg-[#E50914] hover:bg-red-700 text-white w-14 h-14 rounded-full shadow-lg shadow-red-900/50 transition-transform transform hover:scale-110 flex items-center justify-center"
          title="Trợ lý AI"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
             <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
          </svg>
        </button>
      )}
    </div>
  );
};

export default AIChatWidget;
