"use client";

import { useEffect, useRef } from "react";
import { useUser } from "@clerk/nextjs";
import { requestCache } from "@/lib/cache";

export function AuthCacheBoundary() {
  const { user, isLoaded } = useUser();
  const prevUserIdRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    if (!isLoaded) return;

    const currentUserId = user?.id ?? null;
    requestCache.setUserId(currentUserId);

    // Clear client-side cache when user changes (sign-in, sign-out, account switch)
    if (prevUserIdRef.current !== undefined && prevUserIdRef.current !== currentUserId) {
      requestCache.clear();
    }

    prevUserIdRef.current = currentUserId;
  }, [isLoaded, user?.id]);

  return null;
}
