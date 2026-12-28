import type { TransactionFormValues } from "../form/schema";

type TransactionType = TransactionFormValues["type"];

export const TYPES: { value: TransactionType; label: string; color: string; question: string; accountPrefix: string }[] = [
  { value: "expense", label: "Keluar", color: "#C8432F", question: "Masuk amplop mana?", accountPrefix: "dari" },
  { value: "income", label: "Masuk", color: "#0E8A68", question: "Sumber pemasukan?", accountPrefix: "ke" },
  { value: "transfer", label: "Pindah", color: "#1C6FB5", question: "Pindah ke kantong mana?", accountPrefix: "dari" },
];
