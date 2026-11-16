import { useEffect } from 'react';
import { Outlet, createRootRoute } from '@tanstack/react-router';
import { Navigation } from '@/components/shared/Navigation/Navigation';
import { StatusBar } from '@/components/shared/StatusBar/StatusBar';
import { RotateDeviceNotice } from '@/components/shared/RotateDeviceNotice/RotateDeviceNotice';
import { NotFound } from '@/components/shared/NotFound/NotFound';
import { ChatSessionProvider } from '@/components/chat/ChatSessionProvider/ChatSessionProvider';
import { useQueryClient } from '@tanstack/react-query';
import { healthQuery } from '../services/queries';
import { MonitorChassis } from '@/components/shared/MonitorChassis/MonitorChassis';

export const Route = createRootRoute({
  component: RootLayout,
  notFoundComponent: NotFound,
});

function RootLayout() {
  const queryClient = useQueryClient();

  useEffect(() => {
    queryClient.prefetchQuery(healthQuery);
  }, [queryClient]);

  return (
    <>
      <MonitorChassis>
        <header className="shrink-0 px-4 pt-4 pb-2 md:px-6 md:pt-6">
          <StatusBar />
          <Navigation />
        </header>

        <main className="flex-1 overflow-y-auto [container-type:size] p-4 md:p-8 scrollbar-thin scrollbar-thumb-[#ffb000] scrollbar-track-transparent">
          <div className="container mx-auto h-full">
            <ChatSessionProvider>
              <Outlet />
            </ChatSessionProvider>
          </div>
        </main>
      </MonitorChassis>
      <RotateDeviceNotice />
    </>
  );
}
