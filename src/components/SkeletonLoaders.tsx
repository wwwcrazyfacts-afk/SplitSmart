export function AppBootSkeleton() {
  return (
    <div
      className="min-h-screen bg-[#F7F9F7] flex"
      aria-busy="true"
      aria-label="Loading SplitSmart workspace"
    >
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-[#FFFFFF] border-r border-[#E5EBE7] p-5 space-y-6">
        <div className="h-8 w-36 bg-[#F0F4F1] rounded-md" />
        <div className="space-y-2.5">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="h-9 w-full bg-[#F0F4F1] rounded-lg" />
          ))}
        </div>
        <div className="mt-auto h-20 w-full bg-[#F0F4F1] rounded-lg" />
      </aside>
      <div className="flex-1 flex flex-col">
        <div className="h-16 bg-[#FFFFFF] border-b border-[#E5EBE7] px-6 flex items-center justify-between">
          <div className="h-4 w-40 bg-[#F0F4F1] rounded" />
          <div className="h-8 w-28 bg-[#F0F4F1] rounded-lg" />
        </div>
        <div className="p-6 sm:p-8 max-w-7xl w-full mx-auto">
          <DashboardSkeleton />
        </div>
      </div>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-[#E5EBE7]">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="p-5 space-y-2.5">
            <div className="h-3 w-24 bg-[#F0F4F1] rounded" />
            <div className="h-7 w-32 bg-[#E5EBE7] rounded" />
            <div className="h-3 w-36 bg-[#F0F4F1] rounded" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-6 space-y-4">
          <div className="h-4 w-44 bg-[#E5EBE7] rounded" />
          <div className="h-56 w-full bg-[#F0F4F1] rounded-lg" />
        </div>
        <div className="lg:col-span-5 bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-6 space-y-4">
          <div className="h-4 w-40 bg-[#E5EBE7] rounded" />
          <div className="h-56 w-full bg-[#F0F4F1] rounded-lg" />
        </div>
      </div>

      <div className="bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-6 space-y-3">
        <div className="h-4 w-40 bg-[#E5EBE7] rounded" />
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="h-10 w-full bg-[#F0F4F1] rounded-md" />
        ))}
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div
      className="bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-6 space-y-3"
      aria-busy="true"
      aria-label="Loading records"
    >
      <div className="flex items-center justify-between pb-3 border-b border-[#E5EBE7]">
        <div className="h-4 w-48 bg-[#E5EBE7] rounded" />
        <div className="h-8 w-28 bg-[#F0F4F1] rounded-lg" />
      </div>
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="h-11 w-full bg-[#F0F4F1] rounded-md" />
      ))}
    </div>
  );
}

export function GroupsSkeleton() {
  return (
    <div
      className="grid grid-cols-1 lg:grid-cols-12 gap-6"
      aria-busy="true"
      aria-label="Loading groups"
    >
      <div className="lg:col-span-4 space-y-3">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="h-24 bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-4 space-y-2.5"
          >
            <div className="h-4 w-32 bg-[#E5EBE7] rounded" />
            <div className="h-3 w-48 bg-[#F0F4F1] rounded" />
            <div className="h-3 w-24 bg-[#F0F4F1] rounded" />
          </div>
        ))}
      </div>
      <div className="lg:col-span-8 bg-[#FFFFFF] border border-[#E5EBE7] rounded-xl p-6 space-y-5">
        <div className="h-6 w-48 bg-[#E5EBE7] rounded" />
        <div className="grid grid-cols-3 gap-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="h-16 bg-[#F0F4F1] rounded-lg" />
          ))}
        </div>
        <div className="space-y-2.5">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="h-10 bg-[#F0F4F1] rounded-md" />
          ))}
        </div>
      </div>
    </div>
  );
}
