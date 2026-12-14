"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RotateCcw, Trash2 } from "lucide-react";
import { staffApi, DeletedStaff } from "@/services/api/staff.api";

/** Staff accounts in the Recycle Bin. Renders nothing while there are none. */
export function DeletedStaffList() {
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: ["owner-recycle-bin-staff"],
    queryFn: async () => ((await staffApi.recycleBin()) as { staff: DeletedStaff[] }).staff,
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["owner-recycle-bin-staff"] });
    queryClient.invalidateQueries({ queryKey: ["owner-staff"] });
  };
  const onError = (err: unknown) => alert(err instanceof Error ? err.message : "That did not work. Please try again.");
  const restore = useMutation({ mutationFn: (id: string) => staffApi.restore(id), onSuccess: refresh, onError });
  const purge = useMutation({ mutationFn: (id: string) => staffApi.purge(id), onSuccess: refresh, onError });

  if (!data || data.length === 0) return null;

  return (
    <div className="rounded-2xl border border-[#e5ded4] bg-[#faf7f2] p-6 sm:p-7 space-y-3 shadow-2xs">
      <h3 className="text-sm font-bold text-[#1f2421]">Deleted staff accounts ({data.length})</h3>
      <ul className="divide-y divide-[#e5ded4] rounded-xl border border-[#e5ded4] bg-white">
        {data.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[#1f2421]">{s.name}</p>
              <p className="truncate text-xs text-[#7a6f60]">{s.email}</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => restore.mutate(s.id)}
                disabled={restore.isPending}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 px-2.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Restore
              </button>
              <button
                type="button"
                onClick={() => {
                  if (confirm(`Permanently delete ${s.name}? This cannot be undone.`)) purge.mutate(s.id);
                }}
                disabled={purge.isPending}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-white hover:bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete Forever
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
