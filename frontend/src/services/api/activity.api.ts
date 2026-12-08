import api from "./axios";

export interface ActivityEntry {
  id: string;
  action: string;
  details: Record<string, unknown> | null;
  createdAt: string;
  user: { id: string; name: string } | null;
}

export const activityApi = {
  async getRecent() {
    return api.get<{ activities: ActivityEntry[] }>("/activity");
  },
};
