export default function ErrorMessage({ onRetry }: { onRetry: () => void }) {
    return (
        <div className="grid justify-items-center gap-4 py-24 text-center">
            <p role="alert" className="text-sm text-stone-700">照片加载失败，请重试。</p>
            <button
                type="button"
                onClick={onRetry}
                className="min-h-11 rounded-lg border border-stone-300 bg-white px-4 text-sm font-medium text-stone-800 hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-800"
            >
                重新加载
            </button>
        </div>
    );
}
