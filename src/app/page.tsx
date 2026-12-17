import React from "react";
import { HrPortal, type BootstrapData } from "@/components/HrPortal";
import { LoginScreen } from "@/components/LoginScreen";
import { getAppSettings, getServerSessionUser } from "@/lib/auth";
import {
  listDepartments,
  listEmployees,
  listLeaves,
  listPerformanceReviews,
  listStores,
  listTransferHistory,
} from "@/lib/hr-service";
import { collectDocumentAlerts, SAUDI_HOLIDAYS_2026 } from "@/lib/saudi-hr";
import type { AdminUser } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [settings, user] = await Promise.all([getAppSettings(), getServerSessionUser()]);

  if (!user) {
    return <LoginScreen companyName={settings.company_name} />;
  }

  const [stores, departments, employees, leaves, transfers, performance] = await Promise.all([
    listStores(),
    listDepartments(),
    listEmployees(),
    listLeaves(),
    listTransferHistory(),
    listPerformanceReviews(),
  ]);
  const alerts = collectDocumentAlerts(employees);

  const initialData: BootstrapData = JSON.parse(
    JSON.stringify({
      stores,
      departments,
      employees,
      leaves,
      transfers,
      performance,
      alerts,
      holidays: SAUDI_HOLIDAYS_2026,
      settings,
    })
  );

  const safeUser: AdminUser = JSON.parse(JSON.stringify(user));

  return <HrPortal initialData={initialData} currentUser={safeUser} />;
}
