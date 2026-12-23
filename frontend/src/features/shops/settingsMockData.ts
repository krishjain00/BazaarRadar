import type { ShopSettingsState, ShopTeamMember } from "./settingsTypes";

export const TIME_OPTIONS: string[] = [
  "06:00 AM",
  "06:30 AM",
  "07:00 AM",
  "07:30 AM",
  "08:00 AM",
  "08:30 AM",
  "09:00 AM",
  "09:30 AM",
  "10:00 AM",
  "10:30 AM",
  "11:00 AM",
  "06:00 PM",
  "07:00 PM",
  "08:00 PM",
  "08:30 PM",
  "09:00 PM",
  "09:30 PM",
  "10:00 PM",
  "10:30 PM",
  "11:00 PM",
];

export const INITIAL_SHOP_SETTINGS: ShopSettingsState = {
  shopName: "Krishna Kirana",
  phone: "+91 98290 44556",
  whatsappNumber: "+91 98290 44556",
  cityState: "Jaipur, Rajasthan",
  streetAddress: "Block B Market, Sector 4, Malviya Nagar",
  postalCode: "302017",
  description:
    "Trusted neighbourhood kirana for fresh staples, dairy, and daily essentials.",
  participationMode: "INTELLIGENCE",
  showProducts: true,
  showPrices: true,
  showStockStatus: true,
  openingTime: "08:00 AM",
  closingTime: "09:30 PM",
  acceptingInquiries: true,
};

export const INITIAL_TEAM_MEMBERS: ShopTeamMember[] = [
  {
    id: "mem-1",
    name: "Ramesh Kumar",
    email: "ramesh@krishnakirana.in",
    role: "OWNER",
    joinedLabel: "Owner",
  },
  {
    id: "mem-2",
    name: "Suresh Sharma",
    email: "suresh.sharma@krishnakirana.in",
    role: "MANAGER",
    joinedLabel: "Manager",
  },
  {
    id: "mem-3",
    name: "Vikas Verma",
    email: "vikas.verma@krishnakirana.in",
    role: "STAFF",
    joinedLabel: "Staff",
  },
];