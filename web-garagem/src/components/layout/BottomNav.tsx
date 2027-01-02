import { Link, useLocation } from "react-router-dom"
import { Home, Users, ShoppingBag, Store, Navigation, CalendarDays } from "lucide-react"
import { useLang } from "@/context/LangContext"

export function BottomNav() {
  const { pathname } = useLocation()
  const { t } = useLang()

  const ITEMS = [
    { to: "/",            icon: Home,        label: t.nav_garage     },
    { to: "/feed",        icon: Users,       label: t.nav_feed       },
    { to: "/marketplace", icon: ShoppingBag, label: t.nav_marketplace },
    { to: "/minha-loja",  icon: Store,       label: t.nav_my_store   },
    { to: "/tracks",      icon: Navigation,  label: t.nav_tracks     },
    // no celular o menu de cima some: sem este item, Eventos só abria digitando o endereço
    { to: "/eventos",     icon: CalendarDays, label: t.nav_events    },
  ]

  return (
    <nav
      aria-label="Navegação principal"
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-background/95 backdrop-blur-sm sm:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="flex items-stretch">
        {ITEMS.map(({ to, icon: Icon, label }) => {
          const active = to === "/" ? pathname === "/" : pathname.startsWith(to)
          return (
            <Link
              key={to}
              to={to}
              aria-current={active ? "page" : undefined}
              className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 py-2.5 text-[10px] font-medium transition-colors ${
                active ? "text-purple" : "text-faint-foreground"
              }`}
            >
              <Icon className="size-5" strokeWidth={active ? 2.5 : 1.75} aria-hidden />
              <span className="max-w-full truncate px-0.5">{label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
