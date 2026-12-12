import "./theme.css";
import type { G5ThemeComponentSlots } from "@/lib/theme-types";
import { CircuitLayoutShell } from "./layout-shell.server";
import { CircuitHomePage } from "./home";

export const themeComponents = {
  LayoutShell: CircuitLayoutShell,
  HomePage: CircuitHomePage,
} satisfies G5ThemeComponentSlots;
