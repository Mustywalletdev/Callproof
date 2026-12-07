import type { Metadata } from "next";
import { AllCallers } from "@/components/Lists";

export const metadata: Metadata = { title: "Leaderboard · Hitrate" };

export default function LeaderboardPage() {
  return <AllCallers />;
}
