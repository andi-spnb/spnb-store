export default function Loading() {
  return (
    <div className="mx-auto max-w-[1280px] animate-pulse px-5 py-10 md:px-10">
      <div className="h-9 w-56 rounded-xl bg-surface-2" />
      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-64 rounded-3xl bg-surface-2" />
        ))}
      </div>
    </div>
  );
}
