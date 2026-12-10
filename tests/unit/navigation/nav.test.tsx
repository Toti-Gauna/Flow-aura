import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const { pathname } = vi.hoisted(() => ({ pathname: { current: "/home" } }));

vi.mock("next/navigation", () => ({ usePathname: () => pathname.current }));

import { BottomTabBar } from "@/components/navigation/bottom-tab-bar";
import { activeSection, NAV_ITEMS } from "@/components/navigation/nav-items";
import { TopNav } from "@/components/navigation/top-nav";

describe("activeSection", () => {
  it.each([
    ["/home", "/home"],
    ["/home/", "/home"],
    ["/live", "/live"],
    ["/my-list/otra", "/my-list"],
    ["/title/distrito-neon", null],
    ["/homeland", null],
    ["/", null],
  ])("%s → %s", (path, expected) => {
    expect(activeSection(path)).toBe(expected);
  });
});

describe.each([
  ["tab bar inferior", BottomTabBar],
  ["barra superior", TopNav],
])("%s", (_, Nav) => {
  it("lista las cinco secciones en orden", () => {
    pathname.current = "/home";
    render(<Nav />);
    const nav = screen.getByRole("navigation", { name: "Principal" });
    const labels = Array.from(nav.querySelectorAll("a")).map((a) => a.textContent?.trim());
    expect(labels).toEqual(NAV_ITEMS.map((item) => item.label.es));
  });

  it("marca la sección activa con aria-current", () => {
    pathname.current = "/search";
    render(<Nav />);
    expect(screen.getByRole("link", { name: "Buscar" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Inicio" })).not.toHaveAttribute("aria-current");
  });

  it("en una ficha de título no marca ninguna sección", () => {
    pathname.current = "/title/brillo";
    render(<Nav />);
    expect(document.querySelector('[aria-current="page"]')).toBeNull();
  });
});
