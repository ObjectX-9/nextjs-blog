import { Suspense } from "react";
import HomePageClient from "@/components/HomePage/HomePageClient";
import HomeLoading from "./HomeLoading";

export default function App() {
  return (
    <Suspense fallback={<HomeLoading />}>
      <HomePageClient />
    </Suspense>
  );
}
