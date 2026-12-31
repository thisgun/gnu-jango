import "./theme.css";
import type { G5ThemeComponentSlots } from "@/lib/theme-types";
import { IpsaeHomePage } from "./home";
import { IpsaeLayoutShell } from "./layout-shell";
import { IpsaeShopHomePage } from "./shop-home";

export const themeComponents = {
  LayoutShell: IpsaeLayoutShell,
  HomePage: IpsaeHomePage,
  ShopHomePage: IpsaeShopHomePage,
} satisfies G5ThemeComponentSlots;
