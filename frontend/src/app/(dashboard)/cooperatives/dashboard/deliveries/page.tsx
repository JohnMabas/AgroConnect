"use client";

import Link from "next/link";
import { DeliveryList } from "@/components/deliveries/delivery-list";

export default function CooperativeDeliveriesPage() {
  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Link href="/cooperatives/dashboard/deliveries/arrange" className="rounded-full bg-agro-green px-4 py-2 text-sm font-semibold text-white">
          Arrange delivery
        </Link>
      </div>
      <DeliveryList mode="cooperative" />
    </div>
  );
}
