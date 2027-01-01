import type { Metadata } from "next";
import { Rotina } from "@/components/Rotina";

export const metadata: Metadata = { title: "Rotina" };

export default function Page() {
  return <Rotina />;
}
