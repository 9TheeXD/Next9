'use client';

import { SessionProvider } from 'next-auth/react';

export default function AuthProvider({ children }) {
  // Every refetch is a server call; the APIs check the role again on each request anyway.
  return <SessionProvider refetchOnWindowFocus={false}>{children}</SessionProvider>;
}
