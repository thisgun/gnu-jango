import "./theme.css";
import type { G5ThemeComponentSlots } from "@/lib/theme-types";
import { IpsaeHomePage } from "./home";
import { IpsaeLayoutShell } from "./layout-shell";

export const themeComponents = {
  LayoutShell: IpsaeLayoutShell,
  HomePage: IpsaeHomePage,
} satisfies G5ThemeComponentSlots;
