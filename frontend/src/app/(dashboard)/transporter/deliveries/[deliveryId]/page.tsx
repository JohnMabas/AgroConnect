export const instant = false;

import { DeliveryDetail } from "@/components/deliveries/delivery-detail";

export default async function TransporterDeliveryDetailPage({
  params,
}: {
  params: Promise<{ deliveryId: string }>;
}) {
  const { deliveryId } = await params;
  return <DeliveryDetail deliveryId={deliveryId} />;
}
