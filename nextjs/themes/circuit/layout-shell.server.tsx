import type { G5ThemeLayoutShellProps } from "@/lib/theme-types";
import { CircuitShell } from "./layout-shell";

export function CircuitLayoutShell(props: G5ThemeLayoutShellProps) {
  return (
    <CircuitShell config={props.config} menus={props.menus ?? []}>
      {props.children}
    </CircuitShell>
  );
}
