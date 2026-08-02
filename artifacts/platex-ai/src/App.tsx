import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Route, Switch, Router as WouterRouter } from 'wouter';
import { Layout } from '@/components/Layout';
import { AppProvider } from '@/lib/store';

import Chat from '@/pages/Chat';
import Conversations from '@/pages/Conversations';
import Personas from '@/pages/Personas';
import Settings from '@/pages/Settings';
import NotFound from '@/pages/not-found';

const queryClient = new QueryClient();

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <Layout>
            <Switch>
              <Route path="/" component={Chat} />
              <Route path="/c/:id" component={Chat} />
              <Route path="/conversations" component={Conversations} />
              <Route path="/personas" component={Personas} />
              <Route path="/settings" component={Settings} />
              <Route component={NotFound} />
            </Switch>
          </Layout>
        </WouterRouter>
      </AppProvider>
    </QueryClientProvider>
  );
}

export default App;
