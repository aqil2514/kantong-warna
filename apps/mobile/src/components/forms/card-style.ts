import { createContext, useContext } from "react";

// `true` di layar form gaya desain baru (FormScreen): field bersama ikut tampil sebagai kotak putih membulat.
// Form yang belum didesain ulang tetap memakai tampilan lama.
export const CardStyleContext = createContext(false);
export const useCardStyle = () => useContext(CardStyleContext);

export const CARD_LABEL_CLASS = "text-xs font-bold text-neutral-600";
