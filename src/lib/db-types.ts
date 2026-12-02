// Types for the tables and functions added by database/asmar-hub-setup.sql,
// merged on top of the generated Supabase types.
import type { Database as Generated } from "@/integrations/supabase/types";

type G = Generated["public"];
type Tbl<Row, Req extends keyof Row = never> = {
  Row: Row;
  Insert: Partial<Row> & Pick<Row, Req>;
  Update: Partial<Row>;
  Relationships: [];
};

export type AppUser = { id: string; username: string; display_name: string; role: "owner" | "staff"; active: boolean; created_at: string };
export type OrderStatus = "paid" | "unpaid" | "partial" | "cancelled";
export type OrderRow = {
  id: string; invoice_no: number; customer_name: string; customer_phone: string | null; status: OrderStatus;
  subtotal: number; discount: number; total: number; paid_amount: number; notes: string | null; share_key: string;
  created_by: string | null; created_by_name: string | null; created_at: string;
};
export type OrderItemRow = {
  id: string; order_id: string; part_id: string | null; car_id: string | null; part_name: string; part_number: string | null;
  quantity: number; unit_price: number; wholesale_price: number;
};
export type ActivityRow = {
  id: number; user_id: string | null; username: string | null; action: string; entity: string; entity_id: string | null;
  summary: string; changes: unknown; undone: boolean; created_at: string;
};
export type PushSubRow = { id: string; user_id: string | null; endpoint: string; p256dh: string; auth: string; created_at: string };
export type SettingRow = { key: string; value: unknown; updated_at: string };

type Fn<Args, Returns> = { Args: Args; Returns: Returns };

type PartsRow = G["Tables"]["parts"]["Row"] & { fuel_type: "diesel" | "petrol" | "both" };
type SalesRow = G["Tables"]["sales"]["Row"] & { order_id: string | null };

export type Database = Omit<Generated, "public"> & {
  public: Omit<G, "Tables" | "Functions"> & {
    Tables: Omit<G["Tables"], "parts" | "sales"> & {
      parts: Omit<G["Tables"]["parts"], "Row" | "Insert" | "Update"> & {
        Row: PartsRow;
        Insert: G["Tables"]["parts"]["Insert"] & { fuel_type?: PartsRow["fuel_type"] };
        Update: G["Tables"]["parts"]["Update"] & { fuel_type?: PartsRow["fuel_type"] };
      };
      sales: Omit<G["Tables"]["sales"], "Row" | "Insert" | "Update"> & {
        Row: SalesRow;
        Insert: G["Tables"]["sales"]["Insert"] & { order_id?: string | null };
        Update: G["Tables"]["sales"]["Update"] & { order_id?: string | null };
      };
      orders: Tbl<OrderRow, "customer_name">;
      order_items: Tbl<OrderItemRow, "order_id" | "part_name" | "quantity" | "unit_price" | "wholesale_price">;
      activity_log: Tbl<ActivityRow, "action" | "entity" | "summary">;
      push_subscriptions: Tbl<PushSubRow, "endpoint" | "p256dh" | "auth">;
      app_settings: Tbl<SettingRow, "key" | "value">;
    };
    Functions: G["Functions"] & {
      app_needs_setup: Fn<Record<string, never>, boolean>;
      app_setup_first_owner: Fn<{ p_username: string; p_display_name: string; p_password: string }, AppUser>;
      app_login: Fn<{ p_username: string; p_password: string }, { token: string; user: AppUser }>;
      app_logout: Fn<Record<string, never>, undefined>;
      app_me: Fn<Record<string, never>, AppUser | null>;
      app_list_users: Fn<Record<string, never>, AppUser[]>;
      app_save_user: Fn<{ p_id: string | null; p_username: string; p_display_name: string; p_role: string; p_active: boolean; p_password?: string | null }, AppUser>;
      app_delete_user: Fn<{ p_id: string }, undefined>;
      app_change_password: Fn<{ p_old: string; p_new: string }, undefined>;
      app_create_api_key: Fn<{ p_name: string }, string>;
      app_list_api_keys: Fn<Record<string, never>, { id: string; name: string; created_at: string }[]>;
      app_delete_api_key: Fn<{ p_id: string }, undefined>;
      create_order: Fn<{ p_customer_name: string; p_customer_phone: string | null; p_items: unknown; p_paid_amount: number; p_discount?: number; p_notes?: string | null }, OrderRow>;
      cancel_order: Fn<{ p_id: string }, OrderRow>;
      reactivate_order: Fn<{ p_id: string }, OrderRow>;
      set_order_payment: Fn<{ p_id: string; p_paid: number }, OrderRow>;
      get_public_invoice: Fn<{ p_id: string; p_key: string }, PublicInvoice | null>;
    };
  };
};

export type ShopInfo = { name?: string; phone?: string; address?: string; invoice_note?: string };
export type PublicInvoice = {
  order: Omit<OrderRow, "share_key" | "created_by">;
  items: { part_name: string; part_number: string | null; quantity: number; unit_price: number }[];
  shop: ShopInfo;
};
