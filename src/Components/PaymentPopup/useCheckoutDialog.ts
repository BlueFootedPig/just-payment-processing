import * as React from 'react';

interface CheckoutDialog { element: HTMLElement; close: () => void; returnFocus: HTMLElement | null }
const dialogs: CheckoutDialog[] = [];
const inertElements = new Map<Element, boolean>();
let previousOverflow = '';
const focusableSelector = 'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])';

function updateModalBackground() {
    inertElements.forEach((wasInert, element) => { if (!wasInert) element.removeAttribute('inert'); });
    inertElements.clear();
    const dialog = dialogs[dialogs.length - 1];
    if (!dialog) return;
    let branch: Element = dialog.element;
    while (branch.parentElement) {
        for (const sibling of Array.from(branch.parentElement.children)) {
            if (sibling !== branch) {
                inertElements.set(sibling, sibling.hasAttribute('inert'));
                sibling.setAttribute('inert', '');
            }
        }
        branch = branch.parentElement;
        if (branch === document.body) break;
    }
}

/** Modal lifecycle only; closing a dialog does not cancel its payment adapter. */
export function useCheckoutDialog(enabled: boolean, onClose?: () => void) {
    const ref = React.useRef<HTMLDivElement>(null);
    const close = React.useRef(onClose);
    close.current = onClose;
    React.useEffect(() => {
        const element = ref.current;
        if (!enabled || !element) return;
        const entry: CheckoutDialog = { element, close: () => close.current?.(),
            returnFocus: document.activeElement instanceof HTMLElement ? document.activeElement : null };
        if (!dialogs.length) { previousOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden'; }
        dialogs.push(entry);
        updateModalBackground();
        element.focus();
        const isTopDialog = () => dialogs[dialogs.length - 1] === entry;
        // Wallet SDKs may open their own accessible approval modal in a portal.
        const isWalletModal = (target: EventTarget | null) => target instanceof Element && !element.contains(target) &&
            !target.closest('[inert]') && !!target.closest('dialog[open], [role="dialog"][aria-modal="true"]');
        const handleKeyDown = (event: KeyboardEvent) => {
            if (!isTopDialog() || isWalletModal(document.activeElement)) return;
            if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); entry.close(); return; }
            if (event.key !== 'Tab') return;
            const controls = Array.from(element.querySelectorAll<HTMLElement>(focusableSelector))
                .filter(control => !control.closest('[hidden], [inert]') && getComputedStyle(control).display !== 'none' && getComputedStyle(control).visibility !== 'hidden');
            const first = controls[0];
            const last = controls[controls.length - 1];
            if (!first) { event.preventDefault(); element.focus(); }
            else if (event.shiftKey && (document.activeElement === first || document.activeElement === element)) { event.preventDefault(); last.focus(); }
            else if (!event.shiftKey && (document.activeElement === last || document.activeElement === element)) { event.preventDefault(); first.focus(); }
        };
        const keepFocusInside = (event: FocusEvent) => {
            if (isTopDialog() && !element.contains(event.target as Node) && !isWalletModal(event.target)) element.focus();
        };
        document.addEventListener('keydown', handleKeyDown);
        document.addEventListener('focusin', keepFocusInside);
        return () => {
            const wasTop = isTopDialog();
            document.removeEventListener('keydown', handleKeyDown);
            document.removeEventListener('focusin', keepFocusInside);
            dialogs.splice(dialogs.indexOf(entry), 1);
            updateModalBackground();
            if (!dialogs.length) document.body.style.overflow = previousOverflow;
            if (wasTop) {
                const parent = dialogs[dialogs.length - 1];
                if (entry.returnFocus?.isConnected && !entry.returnFocus.closest('[inert]')) entry.returnFocus.focus();
                else parent?.element.focus();
            }
        };
    }, [enabled]);
    return ref;
}
