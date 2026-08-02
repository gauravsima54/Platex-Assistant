import { useGetConversations, useDeleteConversation, getGetConversationsQueryKey } from '@workspace/api-client-react';
import { useLocation } from 'wouter';
import { Trash2, MessageSquare, Plus, Clock } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { useQueryClient } from '@tanstack/react-query';

export default function Conversations() {
  const { data: conversations, isLoading } = useGetConversations();
  const deleteConv = useDeleteConversation();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();

  const handleDelete = async (e: React.MouseEvent, id: number) => {
    e.stopPropagation();
    if (confirm("Delete this conversation?")) {
      await deleteConv.mutateAsync({ id });
      queryClient.invalidateQueries({ queryKey: getGetConversationsQueryKey() });
    }
  };

  const handleCardClick = (id: number) => {
    setLocation(`/c/${id}`);
  };

  const handleNewChat = () => {
    setLocation('/');
  };

  return (
    <div className="flex flex-col h-full bg-[#000]">
      <div className="p-5 border-b border-[#222] flex justify-between items-center bg-black z-10 shrink-0">
        <h2 className="text-2xl font-bold tracking-tight text-white">History</h2>
        <button 
          onClick={handleNewChat}
          className="w-10 h-10 rounded-full bg-white text-black flex items-center justify-center hover:bg-[#eee] transition-colors"
        >
          <Plus size={20} />
        </button>
      </div>
      
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {isLoading ? (
          <div className="text-center py-10 text-[#555]">Loading...</div>
        ) : conversations?.length === 0 ? (
          <div className="text-center py-20 opacity-50 select-none">
            <MessageSquare size={48} className="mx-auto mb-4 opacity-30" />
            <p className="text-lg font-medium text-white">No conversations</p>
            <p className="text-sm mt-1 text-[#888]">Start a new chat to see history.</p>
          </div>
        ) : (
          conversations?.map((conv) => (
            <div 
              key={conv.id} 
              onClick={() => handleCardClick(conv.id)}
              className="block bg-[#0a0a0a] border border-[#222] rounded-2xl p-5 hover:bg-[#111] transition-all group relative overflow-hidden cursor-pointer"
            >
              <div className="flex justify-between items-start gap-4">
                <h3 className="font-semibold text-[16px] text-white leading-tight line-clamp-2">{conv.title}</h3>
                <button 
                  onClick={(e) => handleDelete(e, conv.id)}
                  className="shrink-0 p-2 text-[#555] hover:text-white transition-colors bg-[#111] rounded-full opacity-0 group-hover:opacity-100"
                >
                  <Trash2 size={16} />
                </button>
              </div>
              <div className="mt-4 flex items-center gap-4 text-xs font-medium text-[#666] tracking-wide">
                <div className="flex items-center gap-1.5">
                  <Clock size={12} />
                  {formatDistanceToNow(new Date(conv.updatedAt), { addSuffix: true })}
                </div>
                <div className="flex items-center gap-1.5">
                  <MessageSquare size={12} />
                  {conv.messageCount} msgs
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
