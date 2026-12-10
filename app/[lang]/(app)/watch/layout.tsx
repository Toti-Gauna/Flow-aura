import { FocusRoot } from "@/components/tv";

/**
 * El player ocupa toda la pantalla, sin la navegación principal. En TV activa la
 * navegación con el control; Back lo resuelve el player (cierra un panel o sale).
 */
export default function WatchLayout({ children }: LayoutProps<"/[lang]/watch">) {
  return (
    <FocusRoot sections={[]} home="/home" menu={false}>
      <main id="main" className="min-h-dvh bg-black">
        {children}
      </main>
    </FocusRoot>
  );
}
