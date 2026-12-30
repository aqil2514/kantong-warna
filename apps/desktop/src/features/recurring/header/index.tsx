"use client";

import { Plus } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";

import { useRecurringDialog } from "../dialog/context";

export function RecurringHeader() {
  const { openDialog } = useRecurringDialog();

  return (
    <PageHeader
      title="Berulang"
      description="Gaji, tagihan, dan langganan yang datang lagi"
      actions={
        <Button onClick={() => openDialog("create")}>
          <Plus />
          Tambah jadwal
        </Button>
      }
    />
  );
}
