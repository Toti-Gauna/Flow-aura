import { FocusRoot } from "@/components/tv";

/**
 * Landing y selector de perfiles: sin la navegación de la app. En TV, el control recorre
 * las entradas y Back en los perfiles vuelve a la portada.
 */
export default function MarketingLayout({ children }: LayoutProps<"/[lang]">) {
  return (
    <FocusRoot sections={["/", "/perfiles"]} home="/" menu={false}>
      {/* Mismos márgenes que la app: 1rem en mobile, 3rem (o el área segura) en desktop y TV. */}
      <main
        id="main"
        className="min-h-dvh aura-mesh bg-fixed [--page-inset:1.25rem] sm:[--page-inset:2.5rem] tv:[--page-inset:var(--safe-x)] desktop:[--page-inset:max(var(--safe-x),4rem)]"
      >
        {children}
      </main>
    </FocusRoot>
  );
}
