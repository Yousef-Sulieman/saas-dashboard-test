import { redirect } from "next/navigation";
import { createSupabaseServerComponent } from "@/lib/supabase/server";

export default async function LocaleHome(props: any) {
  const p = (await props?.params) ?? {};
  const locale = p?.locale ?? "en";

  const supabase = await createSupabaseServerComponent();
  const { data } = await supabase.auth.getUser();
  const user = data.user;

  if (!user) redirect(`/${locale}/login`);

  const tenantId = (user.user_metadata as any)?.app_tenant_id;
  redirect(tenantId ? `/${locale}/dashboard` : `/${locale}/select-tenant`);
}