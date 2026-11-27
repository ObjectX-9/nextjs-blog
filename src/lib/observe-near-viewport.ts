const callbacks = new WeakMap<Element, () => void>();
let observer: IntersectionObserver | undefined;

export function observeNearViewport(element: Element, onVisible: () => void) {
    if (typeof IntersectionObserver === "undefined") {
        onVisible();
        return;
    }

    observer ??= new IntersectionObserver((entries, currentObserver) => {
        for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const callback = callbacks.get(entry.target);
            callbacks.delete(entry.target);
            currentObserver.unobserve(entry.target);
            callback?.();
        }
    }, { rootMargin: "160px" });

    callbacks.set(element, onVisible);
    observer.observe(element);
    return () => {
        callbacks.delete(element);
        observer?.unobserve(element);
    };
}
