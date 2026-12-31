import type { ReactNode } from "react";
import { isExternalMenuLink } from "@/components/layout/menu";
import { G5Link as Link } from "@/components/ui/g5-link";
import type { NavItem } from "./use-site-data";

export function NavLink({ item, className, onClick, isExpanded, children }: {
  item: Pick<NavItem, "name" | "href" | "target">;
  className?: string;
  onClick?: () => void;
  /** 하위 메뉴를 여는 링크일 때만 준다. */
  isExpanded?: boolean;
  children?: ReactNode;
}) {
  const props = {
    className,
    onClick,
    "aria-expanded": isExpanded,
    href: item.href,
    target: item.target,
    rel: item.target ? "noopener noreferrer" : undefined,
  };
  const label = children ?? item.name;
  return isExternalMenuLink(item.href) || /^(#|mailto:|tel:)/i.test(item.href)
    ? <a {...props}>{label}</a>
    : <Link {...props}>{label}</Link>;
}
