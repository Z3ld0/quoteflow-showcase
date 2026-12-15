import { RequestQuotePage } from "@/components/public-pages";
export default async function Page({
  params,
}: {
  params: Promise<{ businessSlug: string }>;
}) {
  const { businessSlug } = await params;
  return <RequestQuotePage slug={businessSlug} />;
}
