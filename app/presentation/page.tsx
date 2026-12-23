import type { Metadata } from "next";
import { PresentationDeck } from "@/components/presentation/PresentationDeck";

export const metadata: Metadata = {
  title: "Architecture Presentation — SamsMovie Hub",
  description:
    "Interactive project presentation covering UI, UX, Frontend, Backend UML diagrams, Database UML schema, API security, and verification.",
};

export default function PresentationPage() {
  return <PresentationDeck />;
}
