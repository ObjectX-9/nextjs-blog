'use client'

import { useSiteStore } from "@/store/site"
import Image from 'next/image'
import { memo, useState } from 'react'
import defaultAvatar from '../../../public/avatar.png'
import defaultBackground from '../../../public/images/background.jpg'
import { Skeleton } from '@/components/ui/skeleton'

const HomeHeader = memo(function HomeHeader() {
  const backgroundImage = useSiteStore((state) => state.site?.backgroundImage)
  const avatar = useSiteStore((state) => state.site?.author?.avatar)
  const siteReady = useSiteStore((state) => Boolean(state.site || state.error))
  const [failedBackground, setFailedBackground] = useState<string>()
  const [failedAvatar, setFailedAvatar] = useState<string>()

  return (
    <div className="relative w-full">
      {/* Background Image */}
      <div className="w-[80%] h-[25vh] rounded-xl overflow-hidden relative mx-auto bg-gray-100">
        {siteReady ? (
          <Image
            src={!backgroundImage || backgroundImage === '/images/background.jpg' || failedBackground === backgroundImage ? defaultBackground : backgroundImage}
            alt="Background"
            fill
            sizes="(min-width: 1280px) calc(80vw - 17.6rem), (min-width: 1024px) calc(80vw - 15.2rem), calc(80vw - 3.2rem)"
            className="object-cover object-[center_12%]"
            onError={() => setFailedBackground(backgroundImage || undefined)}
            priority
          />
        ) : <Skeleton className="size-full rounded-none" />}
      </div>

      {/* Avatar */}
      <div className="absolute left-1/2 -translate-x-1/2 -bottom-16">
        <div className="w-32 h-32 rounded-full bg-white p-2 shadow-lg">
          <div className="relative w-full h-full rounded-full overflow-hidden bg-gray-100">
            {siteReady ? (
              <Image
                src={!avatar || avatar === '/avatar.png' || failedAvatar === avatar ? defaultAvatar : avatar}
                alt="Avatar"
                fill
                sizes="112px"
                className="object-cover"
                onError={() => setFailedAvatar(avatar || undefined)}
              />
            ) : <Skeleton className="size-full rounded-full" />}
          </div>
        </div>
      </div>
    </div>
  )
})

export default HomeHeader
