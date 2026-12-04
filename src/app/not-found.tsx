import Link from 'next/link'
 
export default function NotFound() {
  return (
    <div className="flex min-h-dvh min-w-0 flex-1 flex-col items-center justify-center px-4 text-center">
      <h1 className="text-2xl font-bold mb-4">页面未找到</h1>
      <p className="text-gray-600 mb-4">抱歉，您访问的页面不存在。</p>
      <Link
        href="/"
        className="inline-flex min-h-11 items-center rounded-sm text-blue-600 hover:text-blue-700 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 motion-reduce:transition-none"
      >
        返回首页
      </Link>
    </div>
  )
}
