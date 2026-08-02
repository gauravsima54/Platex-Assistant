import { useState, useRef, useEffect } from 'react';
import { useLocation, useParams } from 'wouter';
import { Send, ArrowUp, Search } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { useGetConversation, useCreateConversation, useSendMessage, getGetConversationQueryKey, getGetConversationsQueryKey, useGetPersonas } from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';

export default function Chat() {
  const params = useParams();
  const conversationId = params.id ? parseInt(params.id, 10) : undefined;
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  
  const { activePersonaId, isOfflineMode } = useAppStore();
  const { data: personas } = useGetPersonas();
  const activePersona = personas?.find(p => p.id === activePersonaId);
  
  const { data: conversation } = useGetConversation(conversationId!, {
    query: {
      enabled: !!conversationId,
      queryKey: getGetConversationQueryKey(conversationId!),
    },
  });

  const createConv = useCreateConversation();
  const sendMsg = useSendMessage();

  const [input, setInput] = useState('');
  const [pendingMessage, setPendingMessage] = useState<string | null>(null);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [conversation?.messages, pendingMessage, sendMsg.isPending]);

  const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    e.target.style.height = 'auto';
    e.target.style.height = `${Math.min(e.target.scrollHeight, 150)}px`;
  };

  const handleSend = async () => {
    if (!input.trim() || sendMsg.isPending || createConv.isPending) return;
    const content = input.trim();
    setInput('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

    setPendingMessage(content);

    try {
      let targetConvId = conversationId;

      if (!targetConvId) {
        // Create new conversation
        const title = content.slice(0, 40) + (content.length > 40 ? '...' : '');
        const newConv = await createConv.mutateAsync({ data: { title, personaId: activePersonaId } });
        targetConvId = newConv.id;
        queryClient.invalidateQueries({ queryKey: getGetConversationsQueryKey() });
        // Set location immediately so next message uses the new ID
        setLocation(`/c/${newConv.id}`);
      }

      await sendMsg.mutateAsync({
        data: {
          content,
          conversationId: targetConvId,
          personaId: activePersonaId,
          forceOffline: isOfflineMode
        }
      });

      queryClient.invalidateQueries({ queryKey: getGetConversationQueryKey(targetConvId) });
      queryClient.invalidateQueries({ queryKey: getGetConversationsQueryKey() });
    } catch (err) {
      console.error("Failed to send message:", err);
    } finally {
      setPendingMessage(null);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#000]">
      <div className="flex-1 overflow-y-auto px-4 py-6 space-y-6">
        {(!conversationId && !pendingMessage) ? (
          <div className="h-full flex flex-col items-center justify-center text-center opacity-50 select-none">
            <h1 className="text-3xl font-bold tracking-tighter text-white">Platex AI</h1>
            <p className="text-sm mt-2 text-[#888]">A precision instrument for thinking.</p>
          </div>
        ) : (
          <>
            {conversation?.messages.map((m) => (
              <MessageBubble 
                key={m.id} 
                role={m.role} 
                content={m.content} 
                searchUsed={m.searchUsed} 
              />
            ))}
            {pendingMessage && (
              <MessageBubble role="user" content={pendingMessage} />
            )}
            {(sendMsg.isPending || createConv.isPending) && (
              <MessageBubble role="assistant" isTyping />
            )}
            <div ref={messagesEndRef} className="h-4" />
          </>
        )}
      </div>

      <div className="p-4 border-t border-[#222] bg-black shrink-0 relative">
        {activePersona && (
          <div className="absolute -top-3 left-6 bg-[#111] border border-[#333] rounded-full px-3 py-0.5 text-[10px] uppercase tracking-widest text-[#888] font-bold shadow-md">
            {activePersona.name}
          </div>
        )}
        <div className="flex items-end gap-2 bg-[#111] p-2 rounded-[28px] border border-[#333] focus-within:border-[#555] transition-colors shadow-inner">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={handleInput}
            onKeyDown={onKeyDown}
            placeholder="Type your message..."
            className="flex-1 max-h-[150px] min-h-[24px] bg-transparent text-white placeholder:text-[#555] resize-none outline-none py-2.5 px-4 text-[15px] leading-relaxed"
            rows={1}
          />
          <button
            // Use onPointerDown + preventDefault so the send fires immediately
            // on mobile touch without the textarea losing focus first, which
            // would cause the click to land on a blurred / reset state.
            onPointerDown={(e) => {
              e.preventDefault();
              handleSend();
            }}
            // Keep onClick as keyboard / mouse fallback
            onClick={(e) => {
              // Only handle if not already handled by pointer (pointer fires first)
              if (e.detail === 0) handleSend(); // detail===0 means keyboard-triggered
            }}
            disabled={!input.trim() || sendMsg.isPending || createConv.isPending}
            className="shrink-0 w-10 h-10 rounded-full bg-white text-black flex items-center justify-center disabled:opacity-30 disabled:bg-[#333] disabled:text-[#888] transition-all active:scale-95"
          >
            <ArrowUp size={20} strokeWidth={3} />
          </button>
        </div>
        <div className="text-center mt-2 text-[10px] font-medium text-[#555] uppercase tracking-widest">
          Press Ctrl+Enter to send
        </div>
      </div>
    </div>
  );
}

function MessageBubble({ role, content, isTyping, searchUsed }: { role: 'user' | 'assistant', content?: string, isTyping?: boolean, searchUsed?: boolean }) {
  const isUser = role === 'user';
  
  return (
    <div className={`flex w-full ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div className={`flex flex-col gap-1.5 max-w-[85%] ${isUser ? 'items-end' : 'items-start'}`}>
        {searchUsed && (
          <div className="flex items-center gap-1.5 text-[#666] px-1 text-[10px] font-bold uppercase tracking-widest">
            <Search size={10} strokeWidth={3} />
            Web Search
          </div>
        )}
        <div 
          className={`px-5 py-3.5 rounded-3xl text-[15px] leading-relaxed shadow-sm text-left
            ${isUser 
              ? 'bg-white text-black rounded-br-sm' 
              : 'bg-[#111] text-white rounded-bl-sm border border-[#222]'}`}
        >
          {isTyping ? (
            <div className="flex items-center gap-1.5 h-6 px-1">
              <div className="w-1.5 h-1.5 rounded-full bg-[#555] animate-[bounce_1.4s_infinite_0s]" />
              <div className="w-1.5 h-1.5 rounded-full bg-[#555] animate-[bounce_1.4s_infinite_0.2s]" />
              <div className="w-1.5 h-1.5 rounded-full bg-[#555] animate-[bounce_1.4s_infinite_0.4s]" />
            </div>
          ) : (
            <div className="whitespace-pre-wrap">{content}</div>
          )}
        </div>
      </div>
    </div>
  );
}
