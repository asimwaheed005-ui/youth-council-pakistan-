import type { Metadata } from "next";
import { HomeView } from "@/components/site/home";

export const metadata: Metadata = {
  title: { absolute: "Youth Council Pakistan — Young Pakistan is ready to lead" },
  description:
    "Youth Council Pakistan connects young people with leadership training, climate action, youth diplomacy and research — at home and on the world stage.",
};

export default function HomePage() {
  return <HomeView />;
}
