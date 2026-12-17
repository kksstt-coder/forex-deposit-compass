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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      deposit_orders: {
        Row: {
          admin_note: string | null
          amount_paid: number
          amount_usd: number
          created_at: string
          currency: string
          id: string
          method: string
          payer_account: string
          payer_name: string
          reference: string
          reviewed_at: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          amount_paid: number
          amount_usd: number
          created_at?: string
          currency: string
          id?: string
          method: string
          payer_account: string
          payer_name: string
          reference: string
          reviewed_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          admin_note?: string | null
          amount_paid?: number
          amount_usd?: number
          created_at?: string
          currency?: string
          id?: string
          method?: string
          payer_account?: string
          payer_name?: string
          reference?: string
          reviewed_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "deposit_orders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      kyc_submissions: {
        Row: {
          address_path: string
          created_at: string
          id: string
          identity_path: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address_path: string
          created_at?: string
          id?: string
          identity_path: string
          status?: string
          user_id: string
        }
        Update: {
          address_path?: string
          created_at?: string
          id?: string
          identity_path?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kyc_submissions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          balance: number
          country: string | null
          created_at: string
          email: string | null
          first_name: string | null
          id: string
          invite_code: string
          last_name: string | null
          middle_name: string | null
          phone: string | null
          referred_by: string | null
          wallet_address: string | null
        }
        ComputedFields: never
        Insert: {
          balance?: number
          country?: string | null
          created_at?: string
          email?: string | null
          first_name?: string | null
          id: string
          invite_code: string
          last_name?: string | null
          middle_name?: string | null
          phone?: string | null
          referred_by?: string | null
          wallet_address?: string | null
        }
        Update: {
          balance?: number
          country?: string | null
          created_at?: string
          email?: string | null
          first_name?: string | null
          id?: string
          invite_code?: string
          last_name?: string | null
          middle_name?: string | null
          phone?: string | null
          referred_by?: string | null
          wallet_address?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_referred_by_fkey"
            columns: ["referred_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      trade_orders: {
        Row: {
          amount: number
          created_at: string
          decided_at: string | null
          decided_by: string | null
          duration: number
          expires_at: string
          id: string
          outcome: string | null
          payout: number
          profit_rate: number
          request_id: string
          settled_at: string | null
          side: string
          status: string
          symbol: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          duration: number
          expires_at: string
          id?: string
          outcome?: string | null
          payout?: number
          profit_rate: number
          request_id: string
          settled_at?: string | null
          side: string
          status?: string
          symbol: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          duration?: number
          expires_at?: string
          id?: string
          outcome?: string | null
          payout?: number
          profit_rate?: number
          request_id?: string
          settled_at?: string | null
          side?: string
          status?: string
          symbol?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trade_orders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      trade_outcome_audit: {
        Row: {
          admin_id: string
          created_at: string
          id: string
          new_outcome: string
          new_payout: number
          previous_outcome: string | null
          previous_payout: number
          trade_id: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          created_at?: string
          id?: string
          new_outcome: string
          new_payout: number
          previous_outcome?: string | null
          previous_payout: number
          trade_id: string
        }
        Update: {
          admin_id?: string
          created_at?: string
          id?: string
          new_outcome?: string
          new_payout?: number
          previous_outcome?: string | null
          previous_payout?: number
          trade_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trade_outcome_audit_trade_id_fkey"
            columns: ["trade_id"]
            isOneToOne: false
            referencedRelation: "trade_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      trader_trade_setting_audit: {
        Row: {
          admin_id: string
          created_at: string
          id: string
          new_mode: string
          previous_mode: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          created_at?: string
          id?: string
          new_mode: string
          previous_mode: string
          user_id: string
        }
        Update: {
          admin_id?: string
          created_at?: string
          id?: string
          new_mode?: string
          previous_mode?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trader_trade_setting_audit_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      trader_trade_settings: {
        Row: {
          mode: string
          updated_at: string
          updated_by: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          mode?: string
          updated_at?: string
          updated_by: string
          user_id: string
        }
        Update: {
          mode?: string
          updated_at?: string
          updated_by?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trader_trade_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      wallet_login_challenges: {
        Row: {
          address: string
          created_at: string
          expires_at: string
          message: string
          nonce: string
        }
        ComputedFields: never
        Insert: {
          address: string
          created_at?: string
          expires_at: string
          message: string
          nonce?: string
        }
        Update: {
          address?: string
          created_at?: string
          expires_at?: string
          message?: string
          nonce?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      count_my_referrals: { Args: Record<PropertyKey, never>; Returns: number }
      get_admin_traders: {
        Args: { _offset?: number; _search?: string }
        Returns: {
          email: string
          first_name: string
          last_name: string
          mode: string
          pending_orders: number
          total_count: number
          total_orders: number
          updated_at: string
          user_id: string
        }[]
      }
      get_admin_trades: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount: number
          created_at: string
          duration: number
          email: string
          expires_at: string
          first_name: string
          id: string
          last_name: string
          outcome: string
          payout: number
          profit_rate: number
          settled_at: string
          side: string
          status: string
          symbol: string
          user_id: string
        }[]
      }
      get_my_trade_mode: { Args: Record<PropertyKey, never>; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      invite_code_exists: { Args: { _code: string }; Returns: boolean }
      owner_admin_eligible: {
        Args: { _confirmed_at: string; _email: string }
        Returns: boolean
      }
      place_trade: {
        Args: {
          _amount: number
          _duration: number
          _request_id: string
          _side: string
          _symbol: string
        }
        Returns: string
      }
      review_deposit: {
        Args: { _approve: boolean; _id: string; _note?: string }
        Returns: undefined
      }
      set_trade_outcome: {
        Args: { _id: string; _outcome: string }
        Returns: undefined
      }
      set_trader_trade_mode: {
        Args: { _mode: string; _user_id: string }
        Returns: undefined
      }
      settle_my_trades: { Args: Record<PropertyKey, never>; Returns: undefined }
      settle_trade_internal: { Args: { _id: string }; Returns: undefined }
    }
    Enums: {
      app_role: "admin" | "user"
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
    Enums: {
      app_role: ["admin", "user"],
    },
  },
} as const
