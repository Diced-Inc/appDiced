import { Header } from "@/components/header";
import { Card } from "@diced/ui/card";

/** As consultas ao Google Analytics levam alguns segundos; sem isto a troca de período parece travada. */
export default function LoadingManagers() {
  return (
    <div>
      <Header title="Gestores" />
      <div className="animate-pulse space-y-4 p-4 md:space-y-6 md:p-6" role="status" aria-label="Carregando gestores">
        <div className="flex flex-wrap gap-1">
          {[64, 56, 88, 72, 96].map((w, i) => (
            <div key={i} className="h-9 rounded-lg bg-white/[0.04]" style={{ width: w }} />
          ))}
        </div>
        <div className="grid grid-cols-2 items-stretch gap-2 sm:gap-3 md:gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-[124px] rounded-xl border border-white/5 bg-surface-2 md:rounded-2xl" />
          ))}
        </div>
        <Card>
          <div className="h-4 w-32 rounded bg-white/[0.06]" />
          <div className="mt-4 space-y-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-12 rounded-xl bg-white/[0.02]" />
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
