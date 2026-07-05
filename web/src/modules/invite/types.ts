export interface InviteDetail {
  event_name: string;
  event_type: string;
  guest_name: string;
  status: string;
}

export interface RegisterGuestInput {
  registered_name: string;
  num_companions: number;
  photo: Blob;
}
