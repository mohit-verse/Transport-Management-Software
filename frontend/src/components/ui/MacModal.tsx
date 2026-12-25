import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, m } from 'motion/react';
import { backdropVariants, macPopupVariants } from '../../lib/motion';
import { cn } from '../../utils/utils';

export interface MacModalProps {
  isOpen: boolean;
  onClose?: () => void;
  children: ReactNode;
  className?: string;
  overlayClassName?: string;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  closeOnBackdropClick?: boolean;
  closeOnEscape?: boolean;
  align?: 'center' | 'top';
}

export function MacModal({
  isOpen,
  onClose,
  children,
  className,
  overlayClassName,
  ariaLabel,
  ariaLabelledBy,
  closeOnBackdropClick = true,
  closeOnEscape = true,
  align = 'center',
}: MacModalProps) {
  useEffect(() => {
    if (!isOpen || !closeOnEscape || !onClose) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, closeOnEscape, onClose]);

  const modalContent = (
    <AnimatePresence>
      {isOpen && (
        <div
          className={cn(
            'fixed inset-0 z-50 flex justify-center overflow-y-auto p-4',
            align === 'top' ? 'items-start pt-16 sm:pt-24' : 'items-center',
            overlayClassName
          )}
          role="dialog"
          aria-modal="true"
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
        >
          <m.div
            key="mac-modal-backdrop"
            variants={backdropVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            style={{ willChange: 'opacity' }}
            className="fixed inset-0 bg-black/30 srl-blur-backdrop"
            onClick={closeOnBackdropClick ? onClose : undefined}
            aria-hidden="true"
          />
          <m.div
            key="mac-modal-panel"
            variants={macPopupVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            style={{ willChange: 'transform, opacity' }}
            className={cn(
              'relative z-10 w-full max-w-lg rounded-3xl border border-[#E4E4E4] bg-white/95',
              className
            )}
          >
            {children}
          </m.div>
        </div>
      )}
    </AnimatePresence>
  );

  if (typeof document === 'undefined') {
    return null;
  }

  return createPortal(modalContent, document.body);
}
