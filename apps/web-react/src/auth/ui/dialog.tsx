import { type ReactNode, type RefObject, useEffect, useId } from 'react';

interface Props {
  /** To close it from outside, with `ref.current?.close()` */
  ref: RefObject<HTMLDialogElement | null>;
  heading: string;
  onClosed: () => void;
  children: ReactNode;
}

/**
 * A modal dialog that opens when it is created. The browser keeps the focus inside, closes it with
 * Escape, and gives the focus back. For the last part, remove it only after `onClosed`.
 */
export function Dialog({ ref, heading, onClosed, children }: Props) {
  const id = useId();
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, [ref]);
  return (
    <dialog ref={ref} aria-labelledby={id} onClose={onClosed}>
      <h2 id={id}>{heading}</h2>
      {children}
    </dialog>
  );
}
