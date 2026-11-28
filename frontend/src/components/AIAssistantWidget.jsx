import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Bot, Send, Sparkles, X } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

const TELUGU_LABEL = '\u0c24\u0c46\u0c32\u0c41\u0c17\u0c41';
const TELUGU_QUESTION = '\u0c2e\u0c40\u0020\u0c2a\u0c4d\u0c30\u0c36\u0c4d\u0c28\u0020\u0c05\u0c21\u0c17\u0c02\u0c21\u0c3f\u2026';
const TELUGU_ERROR = '\u0c15\u0c4d\u0c37\u0c2e\u0c3f\u0c02\u0c1a\u0c02\u0c21\u0c3f\u002c\u0020\u0c2a\u0c4d\u0c30\u0c38\u0c4d\u0c24\u0c41\u0c24\u0c02\u0020\u0c38\u0c39\u0c3e\u0c2f\u0c15\u0c41\u0c21\u0c41\u0020\u0c05\u0c02\u0c26\u0c41\u0c2c\u0c3e\u0c1f\u0c41\u0c32\u0c4b\u0020\u0c32\u0c47\u0c30\u0c41\u002e\u0020\u0c15\u0c4a\u0c26\u0c4d\u0c26\u0c3f\u0c38\u0c47\u0c2a\u0c1f\u0c3f\u0020\u0c24\u0c30\u0c4d\u0c35\u0c3e\u0c24\u0020\u0c2e\u0c33\u0c4d\u0c32\u0c40\u0020\u0c2a\u0c4d\u0c30\u0c2f\u0c24\u0c4d\u0c28\u0c3f\u0c02\u0c1a\u0c02\u0c21\u0c3f\u002e';

const renderReply = (content) => (content || '').split(/(\*\*[^*]+\*\*)/g).map((part, index) => (
  part.startsWith('**') && part.endsWith('**')
    ? <strong key={index}>{part.slice(2, -2)}</strong>
    : part
));
export const AIAssistantWidget = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [language, setLanguage] = useState('en');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([{
    role: 'assistant',
    content: 'Namaste! I can check live produce and prices, help track an order, or offer practical crop guidance.',
    suggested_actions: ['Show vegetables', 'Compare prices', 'Ask about a crop'],
  }]);
  const endRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loading: authLoading } = useAuth();
  const { itemCount, isReady, canUseCart } = useCart();
  const path = location.pathname;
  const shoppingPage = path === '/' || path === '/products' || path.startsWith('/products/') || path === '/farmers' || path === '/how-it-works';
  const cartBarVisible = !authLoading && isReady && canUseCart && user?.role === 'CONSUMER' && itemCount > 0 && shoppingPage;

  useEffect(() => { if (isOpen) endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, isOpen]);
  const send = async (suggestion) => {
    const message = (suggestion || input).trim();
    if (!message || loading) return;
    setMessages((current) => [...current, { role: 'user', content: message }]);
    setInput('');
    setLoading(true);
    try {
      const history = messages.slice(-8).map(({ role, content }) => ({ role, content }));
      const response = await api.post('/ai/assistant', { message, language, history });
      setMessages((current) => [...current, { role: 'assistant', content: response.data.reply, suggested_actions: response.data.suggested_actions || [], action_url: response.data.action_url }]);
    } catch {
      setMessages((current) => [...current, { role: 'assistant', content: language === 'te' ? TELUGU_ERROR : 'Sorry, the assistant is unavailable right now. Please try again in a moment.' }]);
    } finally { setLoading(false); }
  };

  return <div className={'fixed right-5 z-[70] ' + (cartBarVisible ? 'bottom-24' : 'bottom-5')}>
    {!isOpen && <button onClick={() => setIsOpen(true)} className="flex items-center gap-2 rounded-full bg-[#244938] hover:bg-[#173b30] text-white px-4 py-3 shadow-xl"><Sparkles size={17} className="text-[#e4c875]" /><span className="text-xs font-bold">Farm assistant</span></button>}
    {isOpen && <div className="w-[370px] max-w-[calc(100vw-2rem)] h-[530px] rounded-2xl shadow-2xl bg-[#f9f8f2] border border-[#e5e6dc] overflow-hidden flex flex-col">
      <header className="bg-[#173b30] text-white px-4 py-3 flex items-center gap-3"><span className="w-9 h-9 rounded-full bg-white/10 grid place-items-center"><Bot size={19} /></span><div className="flex-1"><strong className="block text-xs">Farm2Home Assistant</strong><small className="text-[9px] text-emerald-100/70">Produce, orders and farming</small></div><div className="flex rounded-lg bg-white/10 p-0.5"><button onClick={() => setLanguage('en')} className={'px-2 py-1 text-[9px] rounded ' + (language === 'en' ? 'bg-[#e3c875] text-[#294536]' : '')}>EN</button><button onClick={() => setLanguage('te')} className={'px-2 py-1 text-[9px] rounded ' + (language === 'te' ? 'bg-[#e3c875] text-[#294536]' : '')}>{TELUGU_LABEL}</button></div><button onClick={() => setIsOpen(false)} className="p-1 text-white/70"><X size={17} /></button></header>
      <div className="flex-1 overflow-auto p-3 space-y-3">{messages.map((message, index) => <div key={index} className={'flex flex-col ' + (message.role === 'user' ? 'items-end' : 'items-start')}><div className={'max-w-[88%] whitespace-pre-line rounded-2xl px-3 py-2.5 text-xs leading-5 ' + (message.role === 'user' ? 'bg-[#315540] text-white rounded-br-sm' : 'bg-white border border-[#e7e7df] text-gray-700 rounded-bl-sm')}>{message.role === "assistant" ? renderReply(message.content) : message.content}</div>{message.action_url && <button onClick={() => { navigate(message.action_url); setIsOpen(false); }} className="mt-1 text-[10px] text-[#a76349] inline-flex items-center gap-1">Open this page <ArrowRight size={12} /></button>}{message.suggested_actions?.length > 0 && <div className="flex flex-wrap gap-1 mt-1">{message.suggested_actions.slice(0, 3).map((action) => <button key={action} onClick={() => send(action)} className="rounded-full bg-white border border-[#e5e5dc] px-2 py-1 text-[9px] text-gray-600">{action}</button>)}</div>}</div>)}{loading && <p className="text-[10px] text-gray-400">Thinking about your question…</p>}<div ref={endRef} /></div>
      <form onSubmit={(event) => { event.preventDefault(); send(); }} className="border-t border-[#e6e6dd] bg-white p-3 flex gap-2"><input value={input} onChange={(event) => setInput(event.target.value)} placeholder={language === 'te' ? TELUGU_QUESTION : 'Ask about your harvest…'} className="min-w-0 flex-1 rounded-xl bg-[#f6f6f0] px-3 py-2 text-xs outline-none" /><button disabled={loading || !input.trim()} className="w-9 h-9 rounded-xl bg-[#244938] text-white grid place-items-center disabled:opacity-40"><Send size={15} /></button></form>
    </div>}
  </div>;
};
