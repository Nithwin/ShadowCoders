import { useEffect } from 'react';
import { type Attempt } from '@/types/exam';
import { isAttemptActive, type WarningNotifier } from '@/hooks/cheating-prevention/utils';

/**
 * Blocks the right-click context menu and multi-touch gestures during an exam.
 *
 * @param attempt - Attempt being taken.
 * @param notifyWarning - Called with a human-readable warning reason.
 */
export function useContextMenuGuard(attempt: Attempt | null, notifyWarning: WarningNotifier) {
  useEffect(() => {
    if (!isAttemptActive(attempt)) return;

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      notifyWarning('Right-click context menu attempted');
      return false;
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length > 1) {
        e.preventDefault();
        notifyWarning('Multi-touch gesture attempted');
      }
    };

    document.addEventListener('contextmenu', handleContextMenu, { capture: true });
    document.addEventListener('touchstart', handleTouchStart, { passive: false });

    return () => {
      document.removeEventListener('contextmenu', handleContextMenu, { capture: true });
      document.removeEventListener('touchstart', handleTouchStart);
    };
  }, [attempt, notifyWarning]);
}

/**
 * Blocks keyboard shortcuts that could open developer tools, browser menus,
 * extensions, or screenshots.
 *
 * Standard typing and navigation keys, clipboard shortcuts, and `Ctrl+S` are
 * intentionally exempt so editors continue to work.
 *
 * @param attempt - Attempt being taken.
 * @param notifyWarning - Called with a human-readable warning reason.
 */
export function useKeyboardGuard(attempt: Attempt | null, notifyWarning: WarningNotifier) {
  useEffect(() => {
    if (!isAttemptActive(attempt)) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const modifierKeys = ['Control', 'Ctrl', 'Shift', 'Alt', 'Meta', 'OS'];
      const isModifierKeyOnly = modifierKeys.includes(e.key);

      if (isModifierKeyOnly) {
        return;
      }

      if (e.key === 'CapsLock' || e.key === 'Caps') {
        return;
      }

      if (e.shiftKey && e.key.length === 1 && /[a-zA-Z]/.test(e.key)) {
        return;
      }

      if (e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey) {
        const key = e.key.toLowerCase();
        if (key === 'v' || key === 'c' || key === 'a' || key === 'z' || key === 'y') {
          return;
        }

        if (key === 's') {
          e.preventDefault();
          return;
        }
      }

      const allowedNavigationKeys = [
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
        'Home',
        'End',
        'PageUp',
        'PageDown',
        'Backspace',
        'Delete',
        'Insert',
        'Tab',
        'Enter',
        'Escape',
        '0',
        '1',
        '2',
        '3',
        '4',
        '5',
        '6',
        '7',
        '8',
        '9',
        ' ',
        '!',
        '@',
        '#',
        '$',
        '%',
        '^',
        '&',
        '*',
        '(',
        ')',
        '-',
        '_',
        '=',
        '+',
        '[',
        ']',
        '{',
        '}',
        '\\',
        '|',
        ';',
        ':',
        "'",
        '"',
        ',',
        '.',
        '<',
        '>',
        '/',
        '?',
        '`',
        '~',
      ];

      if (allowedNavigationKeys.includes(e.key)) {
        return;
      }

      if (!e.ctrlKey && !e.altKey && !e.metaKey) {
        return;
      }

      if (e.ctrlKey || e.altKey || e.metaKey) {
        if (e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey) {
          const key = e.key.toLowerCase();
          if (key === 'v' || key === 'c' || key === 'a' || key === 'z' || key === 'y') {
            return;
          }
        }

        if (
          (e.ctrlKey && (e.key === ' ' || e.key === 'Space')) ||
          (e.altKey && (e.key === ' ' || e.key === 'Space')) ||
          (e.ctrlKey && e.shiftKey)
        ) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          notifyWarning(
            e.ctrlKey && e.shiftKey
              ? 'Restricted shortcut: Ctrl+Shift'
              : e.ctrlKey
                ? 'Restricted shortcut: Ctrl+Space'
                : 'Restricted shortcut: Alt+Space',
          );
          return false;
        }

        const keyName = e.key === ' ' || e.key === 'Space' ? 'Space' : e.key;

        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();

        let reason = 'Restricted shortcut used';

        if (e.metaKey && e.shiftKey && e.key.toLowerCase() === 's') {
          reason = 'Screenshot Shortcut (Win+Shift+S)';
        } else if (e.ctrlKey && (e.key === ' ' || e.key === 'Space')) {
          reason = 'Restricted shortcut: Ctrl+Space';
        } else if (e.altKey) {
          reason = 'Browser extension shortcuts are disabled (Alt key)';
        } else if (e.key === 'F12' || (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'i')) {
          reason = 'Developer Tools are disabled';
        } else {
          const parts = [];
          if (e.ctrlKey) parts.push('Ctrl');
          if (e.altKey) parts.push('Alt');
          if (e.metaKey) parts.push('Win/Cmd');
          if (e.shiftKey) parts.push('Shift');
          if (keyName && !modifierKeys.includes(keyName)) {
            parts.push(keyName === 'Space' ? 'Space' : keyName.toUpperCase());
          }
          reason = `Restricted shortcut: ${parts.join('+')}`;
        }

        notifyWarning(reason);
        return false;
      }

      if (e.key.startsWith('F') && e.key.length > 1) {
        e.preventDefault();
        notifyWarning(`Restricted key: ${e.key}`);
        return false;
      }
    };

    document.addEventListener('keydown', handleKeyDown, { capture: true });

    return () => {
      document.removeEventListener('keydown', handleKeyDown, { capture: true });
    };
  }, [attempt, notifyWarning]);
}

/**
 * Disables text selection, drag, and selection clearing outside editable fields.
 *
 * @param attempt - Attempt being taken.
 */
export function useSelectionGuard(attempt: Attempt | null) {
  useEffect(() => {
    if (!isAttemptActive(attempt)) return;

    const handleSelectStart = (e: Event) => {
      const target = e.target as HTMLElement;
      const isInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA';
      const isContentEditable = target.isContentEditable;

      if (!isInput && !isContentEditable) {
        e.preventDefault();
        return false;
      }
    };

    const handleSelect = (e: Event) => {
      const target = e.target as HTMLElement;
      const isInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA';
      const isContentEditable = target.isContentEditable;

      if (!isInput && !isContentEditable) {
        window.getSelection()?.removeAllRanges();
      }
    };

    const handleDragStart = (e: DragEvent) => {
      const target = e.target as HTMLElement;
      const isInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA';
      const isContentEditable = target.isContentEditable;

      if (!isInput && !isContentEditable) {
        e.preventDefault();
        return false;
      }
    };

    document.addEventListener('selectstart', handleSelectStart);
    document.addEventListener('select', handleSelect);
    document.addEventListener('dragstart', handleDragStart);

    // Body-level CSS is needed in addition to the drag handlers because the
    // browser can start a selection from a non-editable ancestor.
    document.body.style.userSelect = 'none';
    document.body.style.webkitUserSelect = 'none';
    // @ts-expect-error - Vendor prefix properties
    document.body.style.mozUserSelect = 'none';
    // @ts-expect-error - Vendor prefix properties
    document.body.style.msUserSelect = 'none';

    const style = document.createElement('style');
    style.textContent = `
      input, textarea, [contenteditable="true"] {
        user-select: text !important;
        -webkit-user-select: text !important;
        -moz-user-select: text !important;
        -ms-user-select: text !important;
      }
    `;
    document.head.appendChild(style);

    return () => {
      document.removeEventListener('selectstart', handleSelectStart);
      document.removeEventListener('select', handleSelect);
      document.removeEventListener('dragstart', handleDragStart);
      document.body.style.userSelect = '';
      document.body.style.webkitUserSelect = '';
      // @ts-expect-error - Vendor prefix properties
      document.body.style.mozUserSelect = '';
      // @ts-expect-error - Vendor prefix properties
      document.body.style.msUserSelect = '';
      document.head.removeChild(style);
    };
  }, [attempt]);
}

/**
 * Restricts copy, cut, and paste to inputs and embedded code editors.
 *
 * The clipboard is also cleared when the window regains focus so content
 * copied in another application cannot be pasted into the exam.
 *
 * @param attempt - Attempt being taken.
 * @param notifyWarning - Called with a human-readable warning reason.
 */
export function useClipboardGuard(attempt: Attempt | null, notifyWarning: WarningNotifier) {
  useEffect(() => {
    if (!isAttemptActive(attempt)) return;

    const clearClipboard = () => {
      navigator.clipboard?.writeText('').catch(() => {});
    };

    clearClipboard();
    window.addEventListener('focus', clearClipboard);

    const isMonacoEditor = (target: HTMLElement) =>
      target.closest('.monaco-editor') !== null ||
      target.closest('[class*="monaco"]') !== null ||
      target.closest('[data-uri]') !== null ||
      (target.ownerDocument !== document &&
        target.tagName !== 'INPUT' &&
        target.tagName !== 'TEXTAREA');

    const handleCopy = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA';
      const isContentEditable = target.isContentEditable;

      if (!isInput && !isContentEditable) {
        if (!isMonacoEditor(target)) {
          e.preventDefault();
          e.clipboardData?.setData('text/plain', '');
          notifyWarning('Copying from outside editor is restricted');
          return false;
        }
      }
    };

    const handlePaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA';
      const isContentEditable = target.isContentEditable;

      if (!isInput && !isContentEditable && !isMonacoEditor(target)) {
        e.preventDefault();
        notifyWarning('Pasting outside editor is restricted');
        return false;
      }
    };

    const handleCut = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA';
      const isContentEditable = target.isContentEditable;

      if (!isInput && !isContentEditable) {
        if (!isMonacoEditor(target)) {
          e.preventDefault();
          e.clipboardData?.setData('text/plain', '');
          notifyWarning('Cutting from outside editor is restricted');
          return false;
        }
      }
    };

    document.addEventListener('copy', handleCopy, { capture: true });
    document.addEventListener('paste', handlePaste, { capture: true });
    document.addEventListener('cut', handleCut, { capture: true });

    return () => {
      window.removeEventListener('focus', clearClipboard);
      document.removeEventListener('copy', handleCopy, { capture: true });
      document.removeEventListener('paste', handlePaste, { capture: true });
      document.removeEventListener('cut', handleCut, { capture: true });
    };
  }, [attempt, notifyWarning]);
}
