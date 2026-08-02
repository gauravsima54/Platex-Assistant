import { ReactNode } from 'react';
import { Link, useLocation } from 'wouter';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageSquare, Users, Settings } from 'lucide-react';
import { useGetConnectivity } from '@workspace/api-client-react';

export function Layout({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  
  // Keep the same key for Chat so we don't unmount when creating a new chat and redirecting
  const routeKey = location.startsWith('/c/') ? '/' : location;

  return (
    <div className="min-h-[100dvh] w-full bg-[#000] flex justify-center text-white">
      <div className="w-full max-w-[430px] h-[100dvh] bg-[#000] border-x border-[#222] relative flex flex-col overflow-hidden shadow-2xl">
        <Header />
        <main className="flex-1 relative overflow-hidden bg-black">
          <AnimatePresence mode="wait">
            <motion.div
              key={routeKey}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="absolute inset-0 flex flex-col"
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}

function Header() {
  const { data: connectivity } = useGetConnectivity();
  const [location] = useLocation();

  const isOnline = connectivity?.online;

  return (
    <header className="h-14 flex items-center justify-between px-5 border-b border-[#222] shrink-0 bg-black/80 backdrop-blur-md z-10 relative">
      <Link href="/">
        <div className="font-semibold text-lg tracking-tight cursor-pointer select-none">
          Platex<span className="text-[#888]">AI</span>
        </div>
      </Link>
      <div className="flex items-center gap-5">
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${isOnline ? 'bg-white' : 'bg-[#444]'}`} />
          <span className="text-xs text-[#888] font-medium tracking-wide">
            {isOnline ? 'Online' : 'Offline'}
          </span>
        </div>
        <div className="w-px h-4 bg-[#333]" />
        <nav className="flex items-center gap-4 text-[#888]">
          <Link href="/conversations" className={`transition-colors ${location.startsWith('/conversation') ? 'text-white' : 'hover:text-[#ccc]'}`}>
            <MessageSquare size={20} />
          </Link>
          <Link href="/personas" className={`transition-colors ${location === '/personas' ? 'text-white' : 'hover:text-[#ccc]'}`}>
            <Users size={20} />
          </Link>
          <Link href="/settings" className={`transition-colors ${location === '/settings' ? 'text-white' : 'hover:text-[#ccc]'}`}>
            <Settings size={20} />
          </Link>
        </nav>
      </div>
    </header>
  );
}
