export type ParticipationMode = "BASIC" | "INTELLIGENCE";

export type ShopMemberRole = "OWNER" | "MANAGER" | "STAFF";

export type SettingsSectionTab =
  | "profile"
  | "mode_visibility"
  | "hours_location"
  | "team";

export interface ShopSettingsState {
  shopName: string;
  phone: string;
  whatsappNumber: string;
  cityState: string;
  streetAddress: string;
  postalCode: string;
  description: string;
  participationMode: ParticipationMode;
  showProducts: boolean;
  showPrices: boolean;
  showStockStatus: boolean;
  openingTime: string;
  closingTime: string;
  acceptingInquiries: boolean;
}

export interface ShopTeamMember {
  id: string;
  name: string;
  email: string;
  role: ShopMemberRole;
  joinedLabel: string;
}