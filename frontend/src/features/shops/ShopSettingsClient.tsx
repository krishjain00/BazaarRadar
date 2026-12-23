"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Plus,
  Trash2,
  X,
} from "lucide-react";

import { useShopkeeperWorkspace } from "@/components/shopkeeper/ShopkeeperShell";
import {
  fetchBusinessTypes,
  type BusinessTypeItem,
} from "@/lib/api/catalogue";
import { ApiError } from "@/lib/api/client";
import { DEFAULT_LOCATION, isUuid } from "@/lib/api/location";
import { addShopMember, createShop, updateShop } from "@/lib/api/shops";
import {
  INITIAL_SHOP_SETTINGS,
  INITIAL_TEAM_MEMBERS,
  TIME_OPTIONS,
} from "./settingsMockData";
import type {
  ParticipationMode,
  SettingsSectionTab,
  ShopMemberRole,
  ShopSettingsState,
  ShopTeamMember,
} from "./settingsTypes";

const DEFAULT_BUSINESS_TYPES: BusinessTypeItem[] = [
  { slug: "clothing", label: "Clothing & Fashion" },
  { slug: "groceries", label: "Groceries & Kirana" },
  { slug: "electronics", label: "Electronics & Mobiles" },
  { slug: "footwear", label: "Footwear" },
  { slug: "bakery", label: "Bakery & Sweets" },
  { slug: "pharmacy", label: "Pharmacy & Wellness" },
  { slug: "home_decor", label: "Home & Kitchen" },
  { slug: "stationery", label: "Books & Stationery" },
  { slug: "general", label: "General Store" },
];

function ToggleSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-[22px] w-[40px] shrink-0 cursor-pointer items-center rounded-full transition-colors ${
        checked ? "bg-[#067134]" : "bg-[#c8d0cb]"
      }`}
    >
      <span
        className={`inline-block h-[16px] w-[16px] transform rounded-full bg-white shadow-xs transition-transform ${
          checked ? "translate-x-[21px]" : "translate-x-[3px]"
        }`}
      />
    </button>
  );
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function RoleBadge({ role }: { role: ShopMemberRole }) {
  if (role === "OWNER") {
    return (
      <span className="inline-flex rounded-full bg-[#e3f5e8] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#067134]">
        Owner
      </span>
    );
  }
  if (role === "MANAGER") {
    return (
      <span className="inline-flex rounded-full bg-[#e8f6ec] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#177842]">
        Manager
      </span>
    );
  }
  return (
    <span className="inline-flex rounded-full bg-[#eff2f0] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#4f5c54]">
      Staff
    </span>
  );
}

export default function ShopSettingsClient() {
  const { searchQuery, activeShop, shopsLoaded, refreshShops } =
    useShopkeeperWorkspace();

  const [businessTypes, setBusinessTypes] = useState<BusinessTypeItem[]>(
    DEFAULT_BUSINESS_TYPES,
  );
  const [savedBusinessType, setSavedBusinessType] = useState<string>("general");
  const [draftBusinessType, setDraftBusinessType] = useState<string>("general");

  const [savedSettings, setSavedSettings] = useState<ShopSettingsState>(
    INITIAL_SHOP_SETTINGS,
  );
  const [draft, setDraft] = useState<ShopSettingsState>(INITIAL_SHOP_SETTINGS);
  const [members, setMembers] =
    useState<ShopTeamMember[]>(INITIAL_TEAM_MEMBERS);
  const [activeTab, setActiveTab] = useState<SettingsSectionTab>("profile");

  // Add Member Modal State
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [newMemberName, setNewMemberName] = useState("");
  const [newMemberEmail, setNewMemberEmail] = useState("");
  const [newMemberRole, setNewMemberRole] = useState<"MANAGER" | "STAFF">(
    "STAFF",
  );
  const [memberFormError, setMemberFormError] = useState<string | null>(null);
  const [isAddingMember, setIsAddingMember] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Section refs for smooth tab navigation
  const profileRef = useRef<HTMLDivElement | null>(null);
  const modeRef = useRef<HTMLDivElement | null>(null);
  const hoursRef = useRef<HTMLDivElement | null>(null);
  const teamRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchBusinessTypes()
      .then((list) => {
        if (!cancelled && list.length > 0) {
          setBusinessTypes(list);
        }
      })
      .catch(() => {
        // Keep DEFAULT_BUSINESS_TYPES fallback
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!activeShop) return;
    const hydrated: ShopSettingsState = {
      shopName: activeShop.name,
      phone: activeShop.phone,
      whatsappNumber: activeShop.whatsapp_number ?? activeShop.phone,
      cityState: `${activeShop.city}, ${activeShop.state}`,
      streetAddress: activeShop.address_line,
      postalCode: activeShop.postal_code ?? "",
      description: activeShop.description ?? "",
      participationMode: activeShop.participation_mode,
      showProducts: activeShop.show_products,
      showPrices: activeShop.show_prices,
      showStockStatus: activeShop.show_stock_status,
      openingTime: "08:00 AM",
      closingTime: "09:30 PM",
      acceptingInquiries: true,
    };
    const bType = activeShop.business_type ?? "general";
    setSavedSettings(hydrated);
    setDraft(hydrated);
    setSavedBusinessType(bType);
    setDraftBusinessType(bType);
  }, [activeShop]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3000);
  };

  const hasUnsavedChanges = useMemo(
    () =>
      JSON.stringify(draft) !== JSON.stringify(savedSettings) ||
      draftBusinessType !== savedBusinessType,
    [draft, savedSettings, draftBusinessType, savedBusinessType],
  );

  const updateField = <K extends keyof ShopSettingsState>(
    key: K,
    value: ShopSettingsState[K],
  ) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleTabJump = (tab: SettingsSectionTab) => {
    setActiveTab(tab);
    const refMap: Record<
      SettingsSectionTab,
      React.RefObject<HTMLDivElement | null>
    > = {
      profile: profileRef,
      mode_visibility: modeRef,
      hours_location: hoursRef,
      team: teamRef,
    };

    refMap[tab].current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  const handleDiscard = () => {
    setDraft(savedSettings);
    setDraftBusinessType(savedBusinessType);
    showToast("Unsaved changes discarded.");
  };

  const handleSaveChanges = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    if (
      !draft.shopName.trim() ||
      !draft.phone.trim() ||
      !draft.streetAddress.trim()
    ) {
      showToast("Shop name, phone number, and street address are required.");
      return;
    }

    const cleaned: ShopSettingsState = {
      ...draft,
      shopName: draft.shopName.trim(),
      phone: draft.phone.trim(),
      whatsappNumber: draft.whatsappNumber.trim(),
      cityState: draft.cityState.trim(),
      streetAddress: draft.streetAddress.trim(),
      postalCode: draft.postalCode.trim(),
      description: draft.description.trim(),
    };

    const [rawCity, ...restState] = cleaned.cityState.split(",");
    const city = rawCity?.trim() || "Jaipur";
    const state = restState.join(",").trim() || "Rajasthan";

    if (shopsLoaded && !activeShop) {
      setIsSaving(true);
      try {
        await createShop({
          name: cleaned.shopName,
          business_type: draftBusinessType,
          description: cleaned.description || null,
          phone: cleaned.phone,
          whatsapp_number: cleaned.whatsappNumber || null,
          address_line: cleaned.streetAddress,
          city,
          state,
          postal_code: cleaned.postalCode || null,
          latitude: DEFAULT_LOCATION.lat,
          longitude: DEFAULT_LOCATION.lng,
          participation_mode: cleaned.participationMode,
          show_products: cleaned.showProducts,
          show_prices: cleaned.showPrices,
          show_stock_status: cleaned.showStockStatus,
        });
        await refreshShops();
        setSavedSettings(cleaned);
        setDraft(cleaned);
        setSavedBusinessType(draftBusinessType);
        showToast("Shop created and linked to your account.");
      } catch (err) {
        showToast(
          err instanceof ApiError ? err.message : "Could not create shop.",
        );
      } finally {
        setIsSaving(false);
      }
      return;
    }

    if (activeShop && isUuid(activeShop.id)) {
      setIsSaving(true);
      try {
        await updateShop(activeShop.id, {
          name: cleaned.shopName,
          business_type: draftBusinessType,
          description: cleaned.description || null,
          phone: cleaned.phone,
          whatsapp_number: cleaned.whatsappNumber || null,
          address_line: cleaned.streetAddress,
          city,
          state,
          postal_code: cleaned.postalCode || null,
          participation_mode: cleaned.participationMode,
          show_products: cleaned.showProducts,
          show_prices: cleaned.showPrices,
          show_stock_status: cleaned.showStockStatus,
        });
        await refreshShops();
        setSavedSettings(cleaned);
        setDraft(cleaned);
        setSavedBusinessType(draftBusinessType);
        showToast("Shop settings saved successfully.");
      } catch (err) {
        showToast(
          err instanceof ApiError
            ? err.message
            : "Could not save shop settings.",
        );
      } finally {
        setIsSaving(false);
      }
      return;
    }

    setSavedSettings(cleaned);
    setDraft(cleaned);
    setSavedBusinessType(draftBusinessType);
    showToast("Shop settings saved in preview.");
  };

  const handleModeSwitch = (mode: ParticipationMode) => {
    updateField("participationMode", mode);
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setMemberFormError(null);

    const trimmedEmail = newMemberEmail.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setMemberFormError("Please enter a valid registered user email address.");
      return;
    }

    const alreadyExists = members.some(
      (m) => m.email.toLowerCase() === trimmedEmail,
    );
    if (alreadyExists) {
      setMemberFormError("This user is already part of your shop team.");
      return;
    }

    if (activeShop && isUuid(activeShop.id)) {
      setIsAddingMember(true);
      try {
        await addShopMember(activeShop.id, {
          email: trimmedEmail,
          shop_role: newMemberRole,
        });
      } catch (err) {
        setMemberFormError(
          err instanceof ApiError
            ? err.message
            : "Could not add member. Make sure the user is registered.",
        );
        setIsAddingMember(false);
        return;
      } finally {
        setIsAddingMember(false);
      }
    }

    const derivedName =
      newMemberName.trim() ||
      trimmedEmail
        .split("@")[0]
        .replace(/[._-]+/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());

    const created: ShopTeamMember = {
      id: `mem-${Date.now()}`,
      name: derivedName,
      email: trimmedEmail,
      role: newMemberRole,
      joinedLabel: newMemberRole === "MANAGER" ? "Manager" : "Staff",
    };

    setMembers((prev) => [...prev, created]);
    setAddMemberOpen(false);
    setNewMemberName("");
    setNewMemberEmail("");
    setNewMemberRole("STAFF");
    showToast(`${created.name} added as ${created.joinedLabel}.`);
  };

  const handleRemoveMember = (member: ShopTeamMember) => {
    if (member.role === "OWNER") return;
    setMembers((prev) => prev.filter((m) => m.id !== member.id));
    showToast(`Removed ${member.name} from team access.`);
  };

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q),
    );
  }, [members, searchQuery]);

  return (
    <div className="mx-auto max-w-[1280px] space-y-5">
      {/* Action Toast */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl bg-[#0d1410] px-4 py-2.5 text-[13px] font-medium text-white shadow-xl">
          <Check size={15} className="text-[#4ade80]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* TOP SECTION TAB BAR & SAVE ACTIONS */}
      <section className="flex flex-col justify-between gap-3 rounded-[16px] border border-[#e6ede8] bg-white p-3.5 shadow-[0_2px_10px_rgba(12,62,32,0.03)] lg:flex-row lg:items-center">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { key: "profile" as const, label: "Store Profile" },
            { key: "mode_visibility" as const, label: "Mode & Visibility" },
            { key: "hours_location" as const, label: "Hours & Location" },
            { key: "team" as const, label: "Team Access" },
          ].map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => handleTabJump(tab.key)}
                className={`rounded-full px-4 py-1.5 text-[13px] font-semibold transition ${
                  active
                    ? "bg-[#067134] text-white"
                    : "border border-[#dce4de] bg-white text-[#28342d] hover:border-[#067134] hover:text-[#067134]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {hasUnsavedChanges && (
            <span className="text-[12px] font-medium text-[#9a6310]">
              Unsaved changes
            </span>
          )}

          <button
            type="button"
            disabled={!hasUnsavedChanges}
            onClick={handleDiscard}
            className="rounded-[10px] border border-[#dce4de] bg-white px-4 py-2 text-[13px] font-semibold text-[#1c2620] transition hover:border-[#b7c7bc] hover:bg-[#f6faf7] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Discard
          </button>

          <button
            type="button"
            disabled={isSaving}
            onClick={() => handleSaveChanges()}
            className="rounded-[10px] bg-[#067134] px-5 py-2 text-[13px] font-semibold text-white transition hover:bg-[#055c2a] disabled:opacity-60"
          >
            {isSaving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </section>

      {/* MAIN 2-COLUMN SETTINGS GRID */}
      <form
        onSubmit={handleSaveChanges}
        className="grid gap-6 lg:grid-cols-12"
      >
        {/* LEFT COLUMN (8 cols): PROFILE & PARTICIPATION MODE */}
        <div className="space-y-6 lg:col-span-8">
          {/* STORE PROFILE & CONTACT */}
          <div
            ref={profileRef}
            className="scroll-mt-24 rounded-[18px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_12px_rgba(12,62,32,0.03)] sm:p-6"
          >
            <h2 className="text-[17px] font-bold tracking-[-0.015em] text-[#0d1410]">
              Store Profile &amp; Contact
            </h2>
            <p className="mt-0.5 text-[13px] text-[#5c6860]">
              Public details shown to nearby shoppers on BazaarRadar
            </p>

            <div className="mt-5 space-y-4">
              {/* Row 1: Shop Name & Phone */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="settings-shop-name"
                    className="mb-1.5 block text-[13px] font-semibold text-[#1c2620]"
                  >
                    Shop Name
                  </label>
                  <input
                    id="settings-shop-name"
                    type="text"
                    value={draft.shopName}
                    onChange={(e) => updateField("shopName", e.target.value)}
                    className="h-[42px] w-full rounded-[10px] border border-[#dce4de] bg-white px-3.5 text-[13.5px] text-[#101813] outline-none transition focus:border-[#067134] focus:ring-2 focus:ring-[#067134]/15"
                  />
                </div>

                <div>
                  <label
                    htmlFor="settings-phone"
                    className="mb-1.5 block text-[13px] font-semibold text-[#1c2620]"
                  >
                    Phone Number
                  </label>
                  <input
                    id="settings-phone"
                    type="tel"
                    value={draft.phone}
                    onChange={(e) => updateField("phone", e.target.value)}
                    className="h-[42px] w-full rounded-[10px] border border-[#dce4de] bg-white px-3.5 text-[13.5px] text-[#101813] outline-none transition focus:border-[#067134] focus:ring-2 focus:ring-[#067134]/15"
                  />
                </div>
              </div>

              {/* Row 2: WhatsApp & City/State */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="settings-whatsapp"
                    className="mb-1.5 block text-[13px] font-semibold text-[#1c2620]"
                  >
                    WhatsApp Number
                  </label>
                  <input
                    id="settings-whatsapp"
                    type="tel"
                    value={draft.whatsappNumber}
                    onChange={(e) =>
                      updateField("whatsappNumber", e.target.value)
                    }
                    className="h-[42px] w-full rounded-[10px] border border-[#dce4de] bg-white px-3.5 text-[13.5px] text-[#101813] outline-none transition focus:border-[#067134] focus:ring-2 focus:ring-[#067134]/15"
                  />
                </div>

                <div>
                  <label
                    htmlFor="settings-city-state"
                    className="mb-1.5 block text-[13px] font-semibold text-[#1c2620]"
                  >
                    City &amp; State
                  </label>
                  <input
                    id="settings-city-state"
                    type="text"
                    value={draft.cityState}
                    onChange={(e) => updateField("cityState", e.target.value)}
                    className="h-[42px] w-full rounded-[10px] border border-[#dce4de] bg-white px-3.5 text-[13.5px] text-[#101813] outline-none transition focus:border-[#067134] focus:ring-2 focus:ring-[#067134]/15"
                  />
                </div>
              </div>

              {/* Row 3: Street Address */}
              <div>
                <label
                  htmlFor="settings-address"
                  className="mb-1.5 block text-[13px] font-semibold text-[#1c2620]"
                >
                  Street Address
                </label>
                <input
                  id="settings-address"
                  type="text"
                  value={draft.streetAddress}
                  onChange={(e) => updateField("streetAddress", e.target.value)}
                  className="h-[42px] w-full rounded-[10px] border border-[#dce4de] bg-white px-3.5 text-[13.5px] text-[#101813] outline-none transition focus:border-[#067134] focus:ring-2 focus:ring-[#067134]/15"
                />
              </div>

              {/* Row 4: Business Type & Postal Code */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="settings-business-type"
                    className="mb-1.5 block text-[13px] font-semibold text-[#1c2620]"
                  >
                    Business Type
                  </label>
                  <div className="relative">
                    <select
                      id="settings-business-type"
                      value={draftBusinessType}
                      onChange={(e) => setDraftBusinessType(e.target.value)}
                      className="h-[42px] w-full cursor-pointer appearance-none rounded-[10px] border border-[#dce4de] bg-white pl-3.5 pr-9 text-[13.5px] font-medium text-[#101813] outline-none transition focus:border-[#067134] focus:ring-2 focus:ring-[#067134]/15"
                    >
                      {businessTypes.map((bt) => (
                        <option key={bt.slug} value={bt.slug}>
                          {bt.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      size={15}
                      className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#556259]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="settings-postal"
                    className="mb-1.5 block text-[13px] font-semibold text-[#1c2620]"
                  >
                    Postal Code
                  </label>
                  <input
                    id="settings-postal"
                    type="text"
                    maxLength={10}
                    value={draft.postalCode}
                    onChange={(e) => updateField("postalCode", e.target.value)}
                    className="h-[42px] w-full rounded-[10px] border border-[#dce4de] bg-white px-3.5 text-[13.5px] text-[#101813] outline-none transition focus:border-[#067134] focus:ring-2 focus:ring-[#067134]/15"
                  />
                </div>
              </div>

              {/* Row 5: Store Description */}
              <div>
                <label
                  htmlFor="settings-description"
                  className="mb-1.5 block text-[13px] font-semibold text-[#1c2620]"
                >
                  Store Description
                </label>
                <textarea
                  id="settings-description"
                  rows={3}
                  value={draft.description}
                  onChange={(e) => updateField("description", e.target.value)}
                  className="w-full rounded-[10px] border border-[#dce4de] bg-white p-3.5 text-[13.5px] leading-relaxed text-[#101813] outline-none transition focus:border-[#067134] focus:ring-2 focus:ring-[#067134]/15"
                />
              </div>
            </div>
          </div>

          {/* PARTICIPATION MODE */}
          <div
            ref={modeRef}
            className="scroll-mt-24 rounded-[18px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_12px_rgba(12,62,32,0.03)] sm:p-6"
          >
            <h2 className="text-[17px] font-bold tracking-[-0.015em] text-[#0d1410]">
              Participation Mode
            </h2>
            <p className="mt-0.5 text-[13px] text-[#5c6860]">
              Switch anytime without losing your inventory or sales data
            </p>

            <div
              role="radiogroup"
              aria-label="Participation mode"
              className="mt-4 grid gap-4 sm:grid-cols-2"
            >
              {/* Basic Mode Card */}
              <button
                type="button"
                role="radio"
                aria-checked={draft.participationMode === "BASIC"}
                onClick={() => handleModeSwitch("BASIC")}
                className={`flex flex-col rounded-[14px] border p-4 text-left transition ${
                  draft.participationMode === "BASIC"
                    ? "border-[#067134] bg-[#e9f6ec] shadow-[0_2px_12px_rgba(6,113,52,0.08)]"
                    : "border-[#dce4de] bg-white hover:border-[#a7ceb6]"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-[15px] font-bold text-[#0d1410]">
                    Basic Mode
                  </span>
                  {draft.participationMode === "BASIC" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#d3eedb] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#067134]">
                      <CheckCircle2 size={13} />
                      Active
                    </span>
                  ) : (
                    <span className="h-4 w-4 rounded-full border border-[#bfc9c2]" />
                  )}
                </div>
                <p className="mt-2 text-[13px] leading-relaxed text-[#4b574f]">
                  List products, update stock, and receive customer inquiries
                </p>
              </button>

              {/* Intelligence Mode Card */}
              <button
                type="button"
                role="radio"
                aria-checked={draft.participationMode === "INTELLIGENCE"}
                onClick={() => handleModeSwitch("INTELLIGENCE")}
                className={`flex flex-col rounded-[14px] border p-4 text-left transition ${
                  draft.participationMode === "INTELLIGENCE"
                    ? "border-[#067134] bg-[#e9f6ec] shadow-[0_2px_12px_rgba(6,113,52,0.08)]"
                    : "border-[#dce4de] bg-white hover:border-[#a7ceb6]"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-[15px] font-bold text-[#0d1410]">
                    Intelligence Mode
                  </span>
                  {draft.participationMode === "INTELLIGENCE" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#d3eedb] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#067134]">
                      <CheckCircle2 size={13} />
                      Active
                    </span>
                  ) : (
                    <span className="h-4 w-4 rounded-full border border-[#bfc9c2]" />
                  )}
                </div>
                <p className="mt-2 text-[13px] leading-relaxed text-[#4b574f]">
                  Includes local demand trends, explainable restock suggestions,
                  and sales analytics
                </p>
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (4 cols): VISIBILITY, TIMINGS & TEAM */}
        <div className="space-y-6 lg:col-span-4">
          {/* STOREFRONT VISIBILITY */}
          <div className="rounded-[18px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_12px_rgba(12,62,32,0.03)]">
            <h2 className="text-[16.5px] font-bold tracking-[-0.015em] text-[#0d1410]">
              Storefront Visibility
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#5c6860]">
              Control what customers see
            </p>

            <div className="mt-4 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[13.5px] font-medium text-[#1c2620]">
                  Show products publicly
                </span>
                <ToggleSwitch
                  checked={draft.showProducts}
                  onChange={(val) => updateField("showProducts", val)}
                  label="Show products publicly"
                />
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="text-[13.5px] font-medium text-[#1c2620]">
                  Show selling prices
                </span>
                <ToggleSwitch
                  checked={draft.showPrices}
                  onChange={(val) => updateField("showPrices", val)}
                  label="Show selling prices"
                />
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="text-[13.5px] font-medium text-[#1c2620]">
                  Show live stock status
                </span>
                <ToggleSwitch
                  checked={draft.showStockStatus}
                  onChange={(val) => updateField("showStockStatus", val)}
                  label="Show live stock status"
                />
              </div>
            </div>
          </div>

          {/* STORE TIMINGS & STATUS */}
          <div
            ref={hoursRef}
            className="scroll-mt-24 rounded-[18px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_12px_rgba(12,62,32,0.03)]"
          >
            <h2 className="text-[16.5px] font-bold tracking-[-0.015em] text-[#0d1410]">
              Store Timings &amp; Status
            </h2>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="settings-open-time"
                  className="mb-1.5 block text-[12.5px] font-semibold text-[#1c2620]"
                >
                  Opening Time
                </label>
                <div className="relative">
                  <select
                    id="settings-open-time"
                    value={draft.openingTime}
                    onChange={(e) => updateField("openingTime", e.target.value)}
                    className="h-[40px] w-full cursor-pointer appearance-none rounded-[10px] border border-[#dce4de] bg-white pl-3 pr-8 text-[13px] font-medium text-[#101813] outline-none focus:border-[#067134]"
                  >
                    {TIME_OPTIONS.map((t) => (
                      <option key={`open-${t}`} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                  <Clock
                    size={14}
                    className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#556259]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="settings-close-time"
                  className="mb-1.5 block text-[12.5px] font-semibold text-[#1c2620]"
                >
                  Closing Time
                </label>
                <div className="relative">
                  <select
                    id="settings-close-time"
                    value={draft.closingTime}
                    onChange={(e) => updateField("closingTime", e.target.value)}
                    className="h-[40px] w-full cursor-pointer appearance-none rounded-[10px] border border-[#dce4de] bg-white pl-3 pr-8 text-[13px] font-medium text-[#101813] outline-none focus:border-[#067134]"
                  >
                    {TIME_OPTIONS.map((t) => (
                      <option key={`close-${t}`} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                  <Clock
                    size={14}
                    className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#556259]"
                  />
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#edf1ee] pt-4">
              <span className="text-[13.5px] font-medium text-[#1c2620]">
                Accepting customer inquiries
              </span>
              <ToggleSwitch
                checked={draft.acceptingInquiries}
                onChange={(val) => updateField("acceptingInquiries", val)}
                label="Accepting customer inquiries"
              />
            </div>
          </div>

          {/* TEAM & STAFF ACCESS */}
          <div
            ref={teamRef}
            className="scroll-mt-24 rounded-[18px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_12px_rgba(12,62,32,0.03)]"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[16.5px] font-bold tracking-[-0.015em] text-[#0d1410]">
                Team &amp; Staff Access
              </h2>
              <button
                type="button"
                onClick={() => {
                  setMemberFormError(null);
                  setAddMemberOpen(true);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-[#dce4de] bg-white px-2.5 py-1.5 text-[12px] font-semibold text-[#1c2620] transition hover:border-[#067134] hover:text-[#067134]"
              >
                <Plus size={13} />
                Add Member
              </button>
            </div>

            <div className="mt-4 divide-y divide-[#edf1ee]">
              {filteredMembers.length === 0 ? (
                <p className="py-5 text-center text-[13px] text-[#5c6860]">
                  No team members match &ldquo;{searchQuery}&rdquo;.
                </p>
              ) : (
                filteredMembers.map((member) => (
                  <div
                    key={member.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#eff4f0] text-[12px] font-bold text-[#28342d]">
                        {getInitials(member.name)}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-[13.5px] font-semibold text-[#0d1410]">
                          {member.name}
                        </p>
                        <p className="truncate text-[11.5px] text-[#66736b]">
                          {member.joinedLabel}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <RoleBadge role={member.role} />
                      {member.role !== "OWNER" && (
                        <button
                          type="button"
                          onClick={() => handleRemoveMember(member)}
                          aria-label={`Remove ${member.name}`}
                          className="rounded-md p-1 text-[#7a877f] transition hover:bg-[#fde8e8] hover:text-[#b42318]"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </form>

      {/* ADD TEAM MEMBER MODAL */}
      {addMemberOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-[440px] rounded-[20px] border border-[#e6ede8] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-[18px] font-bold text-[#0d1410]">
                  Add Team Member
                </h3>
                <p className="text-[12.5px] text-[#5c6860]">
                  Invite a registered BazaarRadar user to help manage your shop
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddMemberOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-[#556259] hover:bg-[#f4f8f5]"
              >
                <X size={18} />
              </button>
            </div>

            {memberFormError && (
              <p className="mt-3 rounded-lg border border-[#f3c6c6] bg-[#fef2f2] px-3 py-2 text-[12.5px] font-medium text-[#a62626]">
                {memberFormError}
              </p>
            )}

            <form onSubmit={handleAddMember} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="member-email"
                  className="mb-1.5 block text-[13px] font-semibold text-[#1c2620]"
                >
                  Registered Email Address
                </label>
                <input
                  id="member-email"
                  type="email"
                  value={newMemberEmail}
                  onChange={(e) => setNewMemberEmail(e.target.value)}
                  placeholder="staff@example.com"
                  className="h-[42px] w-full rounded-[10px] border border-[#dce4de] px-3.5 text-[13.5px] text-[#101813] outline-none focus:border-[#067134]"
                />
              </div>

              <div>
                <label
                  htmlFor="member-name"
                  className="mb-1.5 block text-[13px] font-semibold text-[#1c2620]"
                >
                  Display Name{" "}
                  <span className="font-normal text-[#6d7a72]">(optional)</span>
                </label>
                <input
                  id="member-name"
                  type="text"
                  value={newMemberName}
                  onChange={(e) => setNewMemberName(e.target.value)}
                  placeholder="e.g., Ajay Singh"
                  className="h-[42px] w-full rounded-[10px] border border-[#dce4de] px-3.5 text-[13.5px] text-[#101813] outline-none focus:border-[#067134]"
                />
              </div>

              <div>
                <span className="mb-1.5 block text-[13px] font-semibold text-[#1c2620]">
                  Shop Role
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  {(
                    [
                      {
                        value: "MANAGER",
                        label: "Manager",
                        desc: "Inventory, pricing & inquiries",
                      },
                      {
                        value: "STAFF",
                        label: "Staff",
                        desc: "Stock updates & quick sales",
                      },
                    ] as const
                  ).map((option) => {
                    const active = newMemberRole === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setNewMemberRole(option.value)}
                        className={`rounded-[10px] border p-3 text-left transition ${
                          active
                            ? "border-[#067134] bg-[#e9f6ec]"
                            : "border-[#dce4de] bg-white hover:border-[#b7d6c2]"
                        }`}
                      >
                        <p className="text-[13.5px] font-bold text-[#0d1410]">
                          {option.label}
                        </p>
                        <p className="mt-0.5 text-[11.5px] text-[#5c6860]">
                          {option.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setAddMemberOpen(false)}
                  className="rounded-[10px] border border-[#dce4de] px-4 py-2 text-[13.5px] font-semibold text-[#2c3830] hover:bg-[#f6faf7]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAddingMember}
                  className="rounded-[10px] bg-[#067134] px-5 py-2 text-[13.5px] font-semibold text-white hover:bg-[#055c2a] disabled:opacity-60"
                >
                  {isAddingMember ? "Adding..." : "Add Member"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}