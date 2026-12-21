import { redirect } from "next/navigation";

// Shopper pages mirror User-Panel but aren't part of the brand site, so every visit goes to the dashboard
export default function AppLayout() {
  redirect("/dashboard");
}
