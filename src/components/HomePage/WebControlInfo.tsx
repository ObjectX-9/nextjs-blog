"use client";

import { useSiteStore } from "@/store/site";
import { useEffect, useState } from "react";
import { Timer, BadgeCheck } from "lucide-react";
import React from "react";
import StatIndicator from "./StatIndicator";
import Divider from "./Divider";

export const WebControlInfo = () => {
  const siteCreatedAt = useSiteStore(({ site }) => site?.createdAt);
  const icp = useSiteStore(({ site }) => site?.icp);
  const [runningTime, setRunningTime] = useState("");

  // 计算运行时间
  useEffect(() => {
    if (!siteCreatedAt) return;

    const createdAt = new Date(siteCreatedAt).getTime();
    const calculateRunningTime = () => {
      const diff = Date.now() - createdAt;

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

      setRunningTime(`${days}天${hours}时${minutes}分`);
    };

    let timer: ReturnType<typeof setInterval> | undefined;
    const refreshWhenVisible = () => {
      clearInterval(timer);
      timer = undefined;
      if (document.hidden) return;
      calculateRunningTime();
      timer = setInterval(calculateRunningTime, 60000);
    };

    refreshWhenVisible();
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [siteCreatedAt]);

  return (
    <div className="flex flex-wrap md:flex-nowrap items-center gap-2 md:overflow-visible py-1">
      <StatIndicator
        icon={<Timer />}
        label="已运行"
        value={siteCreatedAt && runningTime ? runningTime : "0天0时0分"}
        bgColor="bg-green-500/20"
        iconColor="text-green-500"
      />

      <Divider />

      <StatIndicator
        icon={<BadgeCheck />}
        label="备案"
        value={icp || ""}
        bgColor="bg-blue-500/20"
        iconColor="text-blue-500"
      />
    </div>
  );
};
