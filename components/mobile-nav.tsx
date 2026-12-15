"use client"

import * as React from "react"
import Link from "next/link"
import { Menu, X } from "lucide-react"

interface MobileNavProps {
  lang?: "en" | "zh" | "ko"
}

interface NavItem {
  href: string
  label: string
  external?: boolean
}

const LINK_CLASS =
  "block rounded-md px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-gray-800 dark:hover:text-gray-50"

function getItems(lang: "en" | "zh" | "ko"): NavItem[] {
  if (lang === "zh") {
    return [
      { href: "/zh/courses", label: "课程" },
      { href: "https://ccapi.ai/register?aff=6dhz", label: "AI API", external: true },
      { href: "/zh/opencode-shi-yong", label: "教程" },
      { href: "/zh/docs", label: "文档中心" },
      { href: "/zh/skills", label: "智能体技能 (Skills)" },
    ]
  }
  if (lang === "ko") {
    return [
      { href: "https://ccapi.ai/register?aff=6dhz", label: "AI API", external: true },
      { href: "/ko/opencode", label: "가이드" },
    ]
  }
  return [
    { href: "/en/courses", label: "Courses" },
    { href: "https://ccapi.ai/register?aff=6dhz", label: "AI API", external: true },
    { href: "/en/what-is-opencode", label: "Docs" },
    { href: "/en/skills", label: "Skills" },
  ]
}

export function MobileNav({ lang = "en" }: MobileNavProps) {
  const [open, setOpen] = React.useState(false)
  const ref = React.useRef<HTMLDivElement>(null)
  const items = getItems(lang)

  React.useEffect(() => {
    if (!open) return
    function handleClickOutside(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false)
    }
    document.addEventListener("mousedown", handleClickOutside)
    document.addEventListener("keydown", handleKey)
    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
      document.removeEventListener("keydown", handleKey)
    }
  }, [open])

  return (
    <div className="relative md:hidden" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="打开导航菜单"
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center justify-center rounded-md p-2 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-50"
      >
        {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-2 w-56 rounded-md border border-gray-200 bg-white p-1 shadow-md dark:border-gray-800 dark:bg-gray-950"
        >
          {items.map((item) =>
            item.external ? (
              <a
                key={item.href}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer sponsored"
                role="menuitem"
                onClick={() => setOpen(false)}
                className={LINK_CLASS}
              >
                {item.label}
              </a>
            ) : (
              <Link
                key={item.href}
                href={item.href}
                role="menuitem"
                onClick={() => setOpen(false)}
                className={LINK_CLASS}
              >
                {item.label}
              </Link>
            )
          )}
        </div>
      )}
    </div>
  )
}
