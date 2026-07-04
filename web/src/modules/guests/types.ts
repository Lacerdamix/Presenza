export type GuestStatus = "invited" | "registered" | "approved" | "rejected";

export interface Guest {
  id: number;
  name: string;
  phone: string;
  status: GuestStatus;
  invite_token: string;
  invite_url: string;
  num_companions: number;
  registered_at: string | null;
  created_at: string;
}

export interface CreateGuestInput {
  name: string;
  phone?: string;
}
