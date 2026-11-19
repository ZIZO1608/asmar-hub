export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      car_parts_compatibility: {
        Row: {
          car_id: string
          part_id: string
        }
        Insert: {
          car_id: string
          part_id: string
        }
        Update: {
          car_id?: string
          part_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "car_parts_compatibility_car_id_fkey"
            columns: ["car_id"]
            isOneToOne: false
            referencedRelation: "cars"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "car_parts_compatibility_part_id_fkey"
            columns: ["part_id"]
            isOneToOne: false
            referencedRelation: "parts"
            referencedColumns: ["id"]
          },
        ]
      }
      car_year_ranges: {
        Row: {
          car_id: string
          created_at: string
          end_year: number
          id: string
          label: string | null
          start_year: number
        }
        Insert: {
          car_id: string
          created_at?: string
          end_year: number
          id?: string
          label?: string | null
          start_year: number
        }
        Update: {
          car_id?: string
          created_at?: string
          end_year?: number
          id?: string
          label?: string | null
          start_year?: number
        }
        Relationships: [
          {
            foreignKeyName: "car_year_ranges_car_id_fkey"
            columns: ["car_id"]
            isOneToOne: false
            referencedRelation: "cars"
            referencedColumns: ["id"]
          },
        ]
      }
      cars: {
        Row: {
          brand: string
          created_at: string
          id: string
          image_url: string | null
          model_years: string | null
          name: string
          name_ar: string | null
        }
        Insert: {
          brand: string
          created_at?: string
          id?: string
          image_url?: string | null
          model_years?: string | null
          name: string
          name_ar?: string | null
        }
        Update: {
          brand?: string
          created_at?: string
          id?: string
          image_url?: string | null
          model_years?: string | null
          name?: string
          name_ar?: string | null
        }
        Relationships: []
      }
      expenses: {
        Row: {
          amount: number
          expense_date: string
          expense_type: string
          id: string
          notes: string | null
          title: string
        }
        Insert: {
          amount: number
          expense_date?: string
          expense_type: string
          id?: string
          notes?: string | null
          title: string
        }
        Update: {
          amount?: number
          expense_date?: string
          expense_type?: string
          id?: string
          notes?: string | null
          title?: string
        }
        Relationships: []
      }
      part_year_ranges: {
        Row: {
          part_id: string
          year_range_id: string
        }
        Insert: {
          part_id: string
          year_range_id: string
        }
        Update: {
          part_id?: string
          year_range_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "part_year_ranges_part_id_fkey"
            columns: ["part_id"]
            isOneToOne: false
            referencedRelation: "parts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "part_year_ranges_year_range_id_fkey"
            columns: ["year_range_id"]
            isOneToOne: false
            referencedRelation: "car_year_ranges"
            referencedColumns: ["id"]
          },
        ]
      }
      parts: {
        Row: {
          category: string
          created_at: string
          id: string
          min_stock_alert: number
          part_name: string
          part_number: string
          stock_quantity: number
          wholesale_price: number
        }
        Insert: {
          category: string
          created_at?: string
          id?: string
          min_stock_alert?: number
          part_name: string
          part_number: string
          stock_quantity?: number
          wholesale_price?: number
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          min_stock_alert?: number
          part_name?: string
          part_number?: string
          stock_quantity?: number
          wholesale_price?: number
        }
        Relationships: []
      }
      sales: {
        Row: {
          car_id: string | null
          id: string
          notes: string | null
          part_id: string | null
          quantity_sold: number
          sale_date: string
          selling_price: number
          total_profit: number
          wholesale_price_at_sale: number
        }
        Insert: {
          car_id?: string | null
          id?: string
          notes?: string | null
          part_id?: string | null
          quantity_sold: number
          sale_date?: string
          selling_price: number
          total_profit: number
          wholesale_price_at_sale: number
        }
        Update: {
          car_id?: string | null
          id?: string
          notes?: string | null
          part_id?: string | null
          quantity_sold?: number
          sale_date?: string
          selling_price?: number
          total_profit?: number
          wholesale_price_at_sale?: number
        }
        Relationships: [
          {
            foreignKeyName: "sales_car_id_fkey"
            columns: ["car_id"]
            isOneToOne: false
            referencedRelation: "cars"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_part_id_fkey"
            columns: ["part_id"]
            isOneToOne: false
            referencedRelation: "parts"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      record_sale: {
        Args: {
          p_car_id: string
          p_notes?: string
          p_part_id: string
          p_price: number
          p_qty: number
        }
        Returns: {
          car_id: string | null
          id: string
          notes: string | null
          part_id: string | null
          quantity_sold: number
          sale_date: string
          selling_price: number
          total_profit: number
          wholesale_price_at_sale: number
        }
        SetofOptions: {
          from: "*"
          to: "sales"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
