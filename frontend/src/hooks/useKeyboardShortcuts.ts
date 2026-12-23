import { useEffect } from 'react';
import { useStore } from '../store/useStore';

export const useKeyboardShortcuts = () => {
  const setActivePanel = useStore(state => state.setActivePanel);
  const toggleSidebar = useStore(state => state.toggleSidebar);
  const clearHighlights = useStore(state => state.clearHighlights);
  const clearSetlist = useStore(state => state.clearSetlist);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // A11Y-078: never while typing or inside a dialog.
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), dialog, [role="dialog"], [role="alertdialog"]')) {
        return;
      }

      if (e.altKey || e.metaKey) {
        switch (e.key) {
          case '1':
            e.preventDefault();
            setActivePanel('graph');
            break;
          case '2':
            e.preventDefault();
            setActivePanel('setlist');
            break;
          case '3':
            e.preventDefault();
            setActivePanel('path');
            break;
          case '4':
            e.preventDefault();
            setActivePanel('search');
            break;
          case '5':
            e.preventDefault();
            setActivePanel('filters');
            break;
          case 'b':
            e.preventDefault();
            toggleSidebar();
            break;
        }
      }

      switch (e.key) {
        case 'Escape':
          clearHighlights();
          break;
        case 'Delete':
          if (e.shiftKey) {
            clearSetlist();
          }
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [setActivePanel, toggleSidebar, clearHighlights, clearSetlist]);
};