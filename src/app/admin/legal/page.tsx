import type { Metadata } from "next";
import LegalDetailsClient from "./LegalDetailsClient";

export const metadata: Metadata = {
  title: "Legal details",
  description: "The company facts the privacy policy, terms and cookie policy state",
};

export default function AdminLegalDetailsPage() {
  return <LegalDetailsClient />;
}
