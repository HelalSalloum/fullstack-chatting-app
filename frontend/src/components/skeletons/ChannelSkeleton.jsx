export function ChannelSkeleton() {
  return (
    <div className="relative flex-1 flex flex-col">
      <div className="px-4 py-2 border-b border-base-300">
        <div className="flex items-center justify-between animate-pulse">
          <div className="h-6 w-40 bg-base-200 rounded" />
          <div className="h-6 w-24 bg-base-200 rounded" />
        </div>
        <div className="mt-2 h-3 w-56 bg-base-200 rounded animate-pulse" />
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {Array.from({ length: 8 }).map((_, i) => {
          const mine = i % 2 === 0;
          return (
            <div
              key={i}
              className={`grid grid-cols-[2.5rem,1fr,2.5rem] items-end gap-2 ${
                i ? "mt-0.5" : "mt-3"
              }`}
            >
              {!mine ? (
                <div className="col-start-1 row-start-1 self-end">
                  <div className="size-9 rounded-full bg-base-200 animate-pulse" />
                </div>
              ) : (
                <div className="col-start-1 row-start-1" />
              )}

              <div
                className={[
                  "col-start-2 row-start-1",
                  mine ? "justify-self-end" : "justify-self-start",
                  "max-w-[min(80ch,78%)] rounded-2xl px-3 py-3",
                  "bg-base-200 animate-pulse",
                ].join(" ")}
              >
                <div className="h-3 w-40 bg-base-300 rounded mb-2" />
                <div className="h-3 w-64 bg-base-300 rounded mb-2" />
                <div className="h-2 w-16 bg-base-300 rounded" />
              </div>

              {mine ? (
                <div className="col-start-3 row-start-1 justify-self-end self-end">
                  <div className="size-9 rounded-full bg-base-200 animate-pulse" />
                </div>
              ) : (
                <div className="col-start-3 row-start-1" />
              )}
            </div>
          );
        })}
      </div>

      <div className="p-3 border-t border-base-300">
        <div className="flex gap-2">
          <div className="input input-bordered flex-1 h-10 bg-base-200 animate-pulse" />
          <div className="btn h-10 min-h-0 w-20 bg-base-200 animate-pulse" />
        </div>
      </div>
    </div>
  );
}
