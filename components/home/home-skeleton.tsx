import { Skeleton } from "@/components/ui";

/** Esqueleto de la Home con el layout final: hero y rails (no hay salto al cargar). */
export function HomeSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-8 tv:gap-10">
      <div className="-mt-[max(env(safe-area-inset-top),1rem)] flex h-[72svh] min-h-[28rem] flex-col justify-end gap-4 px-(--page-inset) pb-16 tv:-mt-(--safe-y) tv:h-[66vh] tv:min-h-0 tv:pb-14 desktop:-mt-16 desktop:h-[min(82vh,56rem)] desktop:pb-24">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-16 w-2/3 max-w-2xl" />
        <Skeleton className="h-4 w-1/2 max-w-xl" />
        <div className="flex gap-3">
          <Skeleton className="h-12 w-36 rounded-lg" />
          <Skeleton className="size-12 rounded-full" />
        </div>
      </div>
      {Array.from({ length: 3 }, (_, row) => (
        <div key={row} className="flex flex-col gap-3 px-(--rail-inset)">
          <Skeleton className="h-7 w-56" />
          <div className="flex gap-3 overflow-hidden py-3 tv:gap-5">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton
                key={i}
                className="aspect-[2/3] w-32 shrink-0 rounded-lg sm:w-40 tv:w-52 desktop:w-44"
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
