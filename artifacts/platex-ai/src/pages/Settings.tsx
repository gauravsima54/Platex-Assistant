import { useGetStats, useGetConnectivity, useGetPersonas } from '@workspace/api-client-react';
import { useAppStore } from '@/lib/store';
import { Wifi, WifiOff, Activity, Hash, MessageCircle, Search, Cpu } from 'lucide-react';

export default function Settings() {
  const { data: stats } = useGetStats();
  const { data: connectivity } = useGetConnectivity();
  const { data: personas } = useGetPersonas();
  
  const { activePersonaId, isOfflineMode, setOfflineMode } = useAppStore();
  
  const activePersona = personas?.find(p => p.id === activePersonaId);
  const isOnline = connectivity?.online;

  return (
    <div className="flex flex-col h-full bg-[#000]">
      <div className="p-5 border-b border-[#222] shrink-0 bg-black z-10">
        <h2 className="text-2xl font-bold tracking-tight text-white">Settings</h2>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        
        {/* Connection Status */}
        <section className="space-y-3">
          <h3 className="text-xs font-bold text-[#666] uppercase tracking-widest px-1">Network</h3>
          <div className="bg-[#0a0a0a] border border-[#222] rounded-2xl overflow-hidden">
            <div className="p-4 flex items-center justify-between border-b border-[#222]">
              <div className="flex items-center gap-3">
                {isOnline ? <Wifi size={20} className="text-white" /> : <WifiOff size={20} className="text-[#888]" />}
                <div>
                  <div className="font-semibold text-white">Server Status</div>
                  <div className="text-xs text-[#888]">{isOnline ? 'Connected to internet' : 'No internet access'}</div>
                </div>
              </div>
              <div className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest
                ${isOnline ? 'bg-white text-black' : 'bg-[#333] text-white'}`}
              >
                {isOnline ? 'Online' : 'Offline'}
              </div>
            </div>
            
            <label className="p-4 flex items-center justify-between cursor-pointer hover:bg-[#111] transition-colors">
              <div className="flex items-center gap-3">
                <Cpu size={20} className="text-[#888]" />
                <div>
                  <div className="font-semibold text-white">Force Offline Mode</div>
                  <div className="text-xs text-[#888]">Only use local LLM models</div>
                </div>
              </div>
              <div className="relative">
                <input 
                  type="checkbox" 
                  className="sr-only" 
                  checked={isOfflineMode} 
                  onChange={(e) => setOfflineMode(e.target.checked)} 
                />
                <div className={`w-12 h-6 rounded-full transition-colors border
                  ${isOfflineMode ? 'bg-white border-white' : 'bg-transparent border-[#444]'}`}
                >
                  <div className={`w-4 h-4 rounded-full bg-black shadow-sm absolute top-1 transition-transform
                    ${isOfflineMode ? 'translate-x-7 bg-white' : 'translate-x-1 bg-[#666]'}`}
                  />
                </div>
              </div>
            </label>
          </div>
        </section>

        {/* Current Persona */}
        <section className="space-y-3">
          <h3 className="text-xs font-bold text-[#666] uppercase tracking-widest px-1">Configuration</h3>
          <div className="bg-[#0a0a0a] border border-[#222] rounded-2xl p-4 flex items-center justify-between">
            <div>
              <div className="font-semibold text-white">Active Persona</div>
              <div className="text-sm text-[#888] mt-0.5">
                {activePersona ? activePersona.name : 'Default Assistant'}
              </div>
            </div>
          </div>
        </section>

        {/* Stats */}
        <section className="space-y-3">
          <h3 className="text-xs font-bold text-[#666] uppercase tracking-widest px-1">Usage Statistics</h3>
          <div className="grid grid-cols-2 gap-3">
            <StatCard icon={<Hash />} label="Conversations" value={stats?.totalConversations ?? '-'} />
            <StatCard icon={<MessageCircle />} label="Messages" value={stats?.totalMessages ?? '-'} />
            <StatCard icon={<Search />} label="Searches" value={stats?.searchesPerformed ?? '-'} />
            <StatCard icon={<Activity />} label="Local Msgs" value={stats?.offlineMessages ?? '-'} />
          </div>
        </section>
        
        <div className="h-6" />
      </div>
    </div>
  );
}

function StatCard({ icon, label, value }: { icon: React.ReactNode, label: string, value: number | string }) {
  return (
    <div className="bg-[#0a0a0a] border border-[#222] rounded-2xl p-4 flex flex-col items-start gap-3">
      <div className="text-[#888]">
        {icon}
      </div>
      <div>
        <div className="text-2xl font-bold tracking-tight text-white">{value}</div>
        <div className="text-[11px] font-semibold text-[#666] uppercase tracking-wider mt-0.5">{label}</div>
      </div>
    </div>
  );
}
