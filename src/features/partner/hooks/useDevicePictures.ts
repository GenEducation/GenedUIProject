"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { sourcesService } from "../services/sourcesService";
import { DEVICE_PROFILE } from "../components/DeviceFit";
import type { DevicePictureItem } from "../types/sources";

/**
 * The chapter's accepted pictures as the Zoovi device sees them (backend `device-review`), keyed by candidate id. Read again
 * after any decision, mark or re-crop. A failed read leaves the review as it was: device status is extra, never in the way.
 */
export function useDevicePictures(sourceId: string | null) {
  const [items, setItems] = useState<DevicePictureItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const generation = useRef(0);

  const refresh = useCallback(async () => {
    if (!sourceId) return;
    const gen = ++generation.current;
    try {
      const reviews = await sourcesService.deviceReview(sourceId);
      if (gen !== generation.current) return;
      const review = Array.isArray(reviews)
        ? (reviews.find((r) => r.profile === DEVICE_PROFILE) ?? reviews[0])
        : undefined;
      setItems(review?.pictures.items ?? []);
    } catch {
      // Keep what was shown.
    } finally {
      if (gen === generation.current) setLoaded(true);
    }
  }, [sourceId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const byId = useMemo(() => new Map(items.map((p) => [p.candidate_id, p])), [items]);
  return { items, byId, loaded, refresh };
}
