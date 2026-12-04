"use client";

import { useState, useLayoutEffect } from "react";
import { ItemType, Table } from "@/components/Table";
import { Button } from "@/components/ui/button";
import Image from "next/image";
import { WorkspaceTableSkeleton } from "@/components/workspace/WorkspaceSkeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { workspaceBusiness } from "@/app/business/workspace";
import type { IWorkspaceItem } from "@/app/model/workspace-item";
import { useSiteStore } from "@/store/site";

export default function Workspace() {
  const [workspaceItems, setWorkspaceItems] = useState<ItemType[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const siteReady = useSiteStore((state) => Boolean(state.site || state.error));
  const firstImage = useSiteStore((state) => state.site?.workspaceBgUrl1);
  const secondImage = useSiteStore((state) => state.site?.workspaceBgUrl2);
  const configuredImages = [firstImage, secondImage].filter((src): src is string => Boolean(src));
  const bgImages = configuredImages.length ? configuredImages : ["/example1.jpg", "/example2.jpg"];

  useLayoutEffect(() => {
    const showItems = (items: IWorkspaceItem[]) => {
      setWorkspaceItems(items.map(item => ({
        id: item._id || '',
        product: item.product,
        specs: item.specs,
        buyAddress: item.buyAddress,
        buyLink: item.buyLink,
      })));
    };

    const cached = workspaceBusiness.peekWorkspaceItems();
    if (Array.isArray(cached)) {
      showItems(cached);
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    const fetchWorkspaceItems = async () => {
      try {
        const items = await workspaceBusiness.getWorkspaceItems(undefined, signal);
        if (!signal.aborted) showItems(Array.isArray(items) ? items : []);
      } catch (error) {
        if (!signal.aborted) console.error("Error fetching workspace items:", error);
      } finally {
        if (!signal.aborted) setIsLoading(false);
      }
    };

    queueMicrotask(() => {
      if (!signal.aborted) void fetchWorkspaceItems();
    });
    return () => controller.abort();
  }, []);

  const fields = [
    { key: "product", label: "产品" },
    { key: "specs", label: "规格" },
    {
      key: "buyAddress",
      label: "",
      align: "right" as const,
      render: (field: string | number, item: any) => (
        <Button variant="link" size="sm" asChild>
          <a href={item.buyLink} target="_blank" rel="noopener noreferrer" aria-label={`购买 ${item.product}`}>
            去购买
          </a>
        </Button>
      ),
    },
  ];

  return (
    <main className="flex h-dvh min-w-0 w-full box-border flex-col overflow-y-auto overscroll-contain py-8 px-8">
      <h1 className="text-3xl font-bold mb-6">工作空间</h1>
      <div className="mb-6 last:mb-0">工作空间，记录了工作用到的产品和工具</div>
      <div className="mx-6 mb-4 flex shrink-0 snap-x snap-mandatory gap-6 overflow-x-scroll pb-4 md:mx-0 md:grid md:snap-none md:grid-cols-2 md:overflow-x-auto md:pb-0">
        {siteReady ? bgImages.map((imgSrc, index) => (
          <div key={index} className="relative w-2/3 shrink-0 snap-center md:w-full h-96 md:h-72">
            <Image
              className="object-cover rounded-md shadow-md"
              src={imgSrc}
              alt={`工作空间背景图 ${index + 1}`}
              fill
              sizes="(max-width: 767px) calc(66.67vw - 75px), (max-width: 1023px) calc(50vw - 44px), (max-width: 1279px) calc(50vw - 164px), calc(50vw - 188px)"
              priority={index === 0}
            />
          </div>
        )) : (
          <>
            <Skeleton className="h-96 w-2/3 shrink-0 snap-center rounded-md md:h-72 md:w-full" />
            <Skeleton className="h-96 w-2/3 shrink-0 snap-center rounded-md md:h-72 md:w-full" />
          </>
        )}
      </div>
      <div className="min-w-0 shrink-0 overflow-hidden border border-gray-200 rounded-xl mt-4 [&_td]:align-top [&_td]:[overflow-wrap:anywhere]">
        {isLoading ? <WorkspaceTableSkeleton /> : (
          <Table
            caption="For other cool stuff, don't forget to check some.wtf"
            items={workspaceItems}
            fields={fields}
          />
        )}
      </div>
    </main>
  );
}
