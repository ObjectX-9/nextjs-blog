const callbacks = new WeakMap<Element, () => void>();
const rootedObservers = new WeakMap<Element, IntersectionObserver>();
let windowObserver: IntersectionObserver | undefined;

function createObserver(root: Element | null) {
    return new IntersectionObserver((entries, currentObserver) => {
        for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const callback = callbacks.get(entry.target);
            callbacks.delete(entry.target);
            currentObserver.unobserve(entry.target);
            callback?.();
        }
    }, { root, rootMargin: "160px" });
}

export function observeNearViewport(element: Element, onVisible: () => void, root: Element | null = null) {
    if (typeof IntersectionObserver === "undefined") {
        onVisible();
        return;
    }

    const observer = root
        ? rootedObservers.get(root) ?? createObserver(root)
        : (windowObserver ??= createObserver(null));
    if (root) rootedObservers.set(root, observer);

    callbacks.set(element, onVisible);
    observer.observe(element);
    return () => {
        callbacks.delete(element);
        observer.unobserve(element);
    };
}
