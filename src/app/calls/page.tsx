import type { Metadata } from "next";
import { AllCalls } from "@/components/Lists";

export const metadata: Metadata = { title: "All calls · Hitrate" };

export default function CallsPage() {
  return <AllCalls />;
}
