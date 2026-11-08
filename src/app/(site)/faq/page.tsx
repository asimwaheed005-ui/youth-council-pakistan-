import type { Metadata } from "next";
import { FaqView } from "./faq-view";

export const metadata: Metadata = {
  title: "FAQs",
  description: "Answers to common questions about Youth Council Pakistan, membership, volunteering and events.",
};

export default function FaqPage() {
  return <FaqView />;
}
