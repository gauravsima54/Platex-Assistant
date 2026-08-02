import { Link } from "wouter";

export default function NotFound() {
  return (
    <div className="flex flex-col h-full bg-[#000] items-center justify-center text-center p-4">
      <h1 className="text-5xl font-bold tracking-tighter text-white mb-2">404</h1>
      <p className="text-[#888] mb-6 font-medium">This page doesn't exist.</p>
      <Link href="/" className="px-6 py-3 bg-white text-black font-semibold rounded-full hover:bg-[#ccc] transition-colors">
        Return to chat
      </Link>
    </div>
  );
}
