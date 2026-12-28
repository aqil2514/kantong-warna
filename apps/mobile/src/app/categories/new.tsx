import { useState } from "react";
import { Stack, useRouter } from "expo-router";
import { generateId, useDatabase } from "@/lib/database";
import { CategoryForm } from "@/features/categories/form/category-form";
import { emptyCategoryValues } from "@/features/categories/form/values";
import type { CategoryFormOutput } from "@/features/categories/form/schema";
import { applyEntityLabels } from "@/features/labels/entity-labels";

export default function NewCategoryPage() {
  const router = useRouter();
  const db = useDatabase();
  const [isPending, setIsPending] = useState(false);
  const [defaultValues] = useState(emptyCategoryValues);

  async function handleSubmit(values: CategoryFormOutput) {
    setIsPending(true);
    try {
      const id = generateId();
      await db.runAsync(
        `INSERT INTO categories (id, name, type, parent_id) VALUES (?, ?, ?, ?)`,
        [id, values.name, values.type, values.parent_id]
      );
      await applyEntityLabels(db, "category", id, values.label_names);

      router.back();
    } finally {
      setIsPending(false);
    }
  }

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <CategoryForm
        screenTitle="Tambah kategori"
        defaultValues={defaultValues}
        onSubmit={handleSubmit}
        isPending={isPending}
        submitLabel="Tambah"
      />
    </>
  );
}
