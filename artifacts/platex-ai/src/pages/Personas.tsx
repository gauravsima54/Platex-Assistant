import { useGetPersonas } from '@workspace/api-client-react';
import { useAppStore } from '@/lib/store';
import { Check, Zap, Flame, Sparkles, Heart, Briefcase, Paintbrush } from 'lucide-react';

const iconMap: Record<string, React.ElementType> = {
  energetic: Zap,
  uncensored: Flame,
  fantasy: Sparkles,
  supportive: Heart,
  professional: Briefcase,
  creative: Paintbrush,
};

export default function Personas() {
  const { data: personas, isLoading } = useGetPersonas();
  const { activePersonaId, setActivePersonaId } = useAppStore();

  const handleSelect = (id: string) => {
    setActivePersonaId(id === activePersonaId ? undefined : id);
  };

  return (
    <div className="flex flex-col h-full bg-[#000]">
      <div className="p-5 border-b border-[#222] shrink-0 bg-black z-10">
        <h2 className="text-2xl font-bold tracking-tight text-white">Personas</h2>
        <p className="text-sm text-[#888] mt-1 font-medium">Select a mood for your next conversation.</p>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {isLoading ? (
          <div className="text-center py-10 text-[#555]">Loading...</div>
        ) : (
          personas?.map((persona) => {
            const isActive = activePersonaId === persona.id;
            const Icon = iconMap[persona.mood] || Sparkles;

            return (
              <div 
                key={persona.id}
                onClick={() => handleSelect(persona.id)}
                className={`p-5 rounded-2xl border transition-all cursor-pointer relative overflow-hidden group
                  ${isActive 
                    ? 'border-white bg-[#111]' 
                    : 'border-[#222] bg-[#0a0a0a] hover:border-[#444] hover:bg-[#111]'}`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-full ${isActive ? 'bg-white text-black' : 'bg-[#222] text-white'}`}>
                      <Icon size={18} strokeWidth={2.5} />
                    </div>
                    <div>
                      <h3 className="font-bold text-[17px] text-white tracking-tight">{persona.name}</h3>
                      <p className="text-xs font-semibold text-[#666] uppercase tracking-wider mt-0.5">{persona.mood}</p>
                    </div>
                  </div>
                  <div className={`w-6 h-6 rounded-full border flex items-center justify-center transition-colors
                    ${isActive ? 'border-white bg-white text-black' : 'border-[#444] text-transparent group-hover:border-[#666]'}`}
                  >
                    <Check size={14} strokeWidth={3} />
                  </div>
                </div>
                <p className="mt-4 text-[14px] leading-relaxed text-[#aaa]">{persona.description}</p>
              </div>
            );
          })
        )}
        
        <div className="h-6" />
      </div>
    </div>
  );
}
