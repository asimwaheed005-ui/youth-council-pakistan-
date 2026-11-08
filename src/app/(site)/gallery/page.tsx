import type { Metadata } from "next";
import { GalleryView } from "./gallery-view";

export const metadata: Metadata = {
  title: "Gallery",
  description: "Photographs from Youth Council Pakistan events, forums and delegations in Pakistan and abroad.",
};

export default function GalleryPage() {
  return <GalleryView />;
}
