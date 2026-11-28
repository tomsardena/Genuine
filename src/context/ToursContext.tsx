import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { TOURS_DATA, type TourItem } from '../data/tours';

interface ToursContextValue {
  tours: TourItem[];
  loading: boolean;
  refreshTours: () => Promise<void>;
  setToursFromAdmin: (nextTours: TourItem[]) => void;
  getTourBySlug: (slug: string) => TourItem | undefined;
}

const ToursContext = createContext<ToursContextValue>({
  tours: TOURS_DATA,
  loading: false,
  refreshTours: async () => {},
  setToursFromAdmin: () => {},
  getTourBySlug: (slug: string) => {
    const norm = slug.toLowerCase().trim().replace(/^\/+|\/+$/g, '');
    return TOURS_DATA.find((t) => {
      const tourSlug = t.slug.toLowerCase().trim().replace(/^\/+|\/+$/g, '');
      return tourSlug === norm || encodeURIComponent(tourSlug) === norm;
    });
  },
});

export const ToursProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [tours, setTours] = useState<TourItem[]>(TOURS_DATA);
  const [loading, setLoading] = useState<boolean>(false);

  const refreshTours = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/tours', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data?.success && Array.isArray(data.tours) && data.tours.length > 0) {
          setTours(data.tours);
        }
      }
    } catch {
      // Keep static fallback catalog if API is unavailable offline (PWA)
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshTours();
  }, [refreshTours]);

  const setToursFromAdmin = useCallback((nextTours: TourItem[]) => {
    setTours(nextTours);
  }, []);

  const getTourBySlug = useCallback(
    (slug: string) => {
      const norm = slug.toLowerCase().trim().replace(/^\/+|\/+$/g, '');
      return tours.find((t) => {
        const tourSlug = t.slug.toLowerCase().trim().replace(/^\/+|\/+$/g, '');
        return tourSlug === norm || encodeURIComponent(tourSlug) === norm;
      });
    },
    [tours]
  );

  return (
    <ToursContext.Provider
      value={{
        tours,
        loading,
        refreshTours,
        setToursFromAdmin,
        getTourBySlug,
      }}
    >
      {children}
    </ToursContext.Provider>
  );
};

export function useTours(): ToursContextValue {
  return useContext(ToursContext);
}
