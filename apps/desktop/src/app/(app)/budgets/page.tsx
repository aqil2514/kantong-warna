"use client";

import { Suspense } from "react";

import { PageContainer } from "@/components/page-container";
import { BudgetsContent, BudgetsDialogProvider, BudgetsDialogs, BudgetsHeader } from "@/features/budgets";

export default function BudgetsPage() {
  return (
    <Suspense fallback={null}>
      <BudgetsDialogProvider>
        <PageContainer maxWidth="6xl">
          <BudgetsHeader />
          <BudgetsContent />
        </PageContainer>
        <BudgetsDialogs />
      </BudgetsDialogProvider>
    </Suspense>
  );
}
