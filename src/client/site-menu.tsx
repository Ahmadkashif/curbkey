"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "./menu";
const all = [["/how", "How it works"], ["/pricing", "Pricing"], ["/method", "Tests and limits"], ["/help", "Help"]] as const;
export function SiteMenu() { const at = usePathname(); return <Menu><nav aria-label="Main">{all.map(([to, name]) => <Link key={to} href={to} aria-current={at === to ? "page" : undefined}>{name}</Link>)}<a href="/sign-in">Sign in</a></nav></Menu>; }
export function AppNav({ account, owner }: { account: boolean; owner: boolean }) {
  const at = usePathname(), links = [["/app", "To warn"], ["/app/meters", "Meters"], ["/app/reads", "Readings"], ["/app/credits", "Leak credits"], ...(owner ? [["/app/check", "Meter check"]] : []), ["/app/history", "History"], ["/app/settings", "Settings"], ...(account ? [["/app/account", "My account"]] : [])] as [string, string][];
  // The meter check is written down each time it opens, so it must not load ahead of a click.
  return <nav aria-label="Main">{links.map(([to, name]) => <Link key={to} href={to} prefetch={to === "/app/check" ? false : undefined} aria-current={at === to || (to !== "/app" && at.startsWith(`${to}/`)) ? "page" : undefined}>{name}</Link>)}</nav>;
}
