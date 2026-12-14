import { useEffect } from 'react';

export default function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · StayFinder` : 'StayFinder: Find a place that feels like home';
  }, [title]);
}
