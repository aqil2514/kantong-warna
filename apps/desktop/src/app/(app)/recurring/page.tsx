"use client";

import { Suspense } from "react";

import { PageContainer } from "@/components/page-container";
import { RecurringContent, RecurringDialogProvider, RecurringDialogs, RecurringHeader } from "@/features/recurring";

export default function RecurringPage() {
  return (
    <Suspense fallback={null}>
      <RecurringDialogProvider>
        <PageContainer maxWidth="6xl">
          <RecurringHeader />
          <RecurringContent />
        </PageContainer>
        <RecurringDialogs />
      </RecurringDialogProvider>
    </Suspense>
  );
}
