import { useEffect } from 'react';
import { Outlet, createRootRoute, useRouter } from '@tanstack/react-router';
import { Navigation } from '@/components/shared/Navigation/Navigation';
import { NotFound } from '@/components/shared/NotFound/NotFound';
import { ChatSessionProvider } from '@/components/chat/ChatSessionProvider/ChatSessionProvider';
import { useQueryClient } from '@tanstack/react-query';
import { healthQuery } from '../services/queries';
import { MonitorChassis } from '@/components/shared/MonitorChassis/MonitorChassis';
import { closeAllModals } from '@/components/shared/Modal/open-modal';

export const Route = createRootRoute({
  component: RootLayout,
  notFoundComponent: NotFound,
});

function RootLayout() {
  const queryClient = useQueryClient();
  const router = useRouter();

  useEffect(() => {
    queryClient.prefetchQuery(healthQuery);
  }, [queryClient]);

  useEffect(() => {
    const unsubscribe = router.subscribe('onBeforeNavigate', (event) => {
      if (event.pathChanged) {
        closeAllModals();
      }
    });

    return unsubscribe;
  }, [router]);

  return (
    <MonitorChassis>
      <header className="shrink-0 px-4 pt-4 pb-2 md:px-6 md:pt-6">
        <div className="flex justify-between items-center text-[#ffb000]/60 font-mono text-[10px] md:text-xs mb-2 border-b border-[#ffb000]/20 pb-1">
          <span>/// SYSTEM_READY</span>
          <span>MEM: 64KB</span>
        </div>
        <Navigation />
      </header>

      <main className="flex-1 overflow-y-auto p-4 md:p-8 scrollbar-thin scrollbar-thumb-[#ffb000] scrollbar-track-transparent">
        <div className="container mx-auto h-full">
          <ChatSessionProvider>
            <Outlet />
          </ChatSessionProvider>
        </div>
      </main>
    </MonitorChassis>
  );
}
