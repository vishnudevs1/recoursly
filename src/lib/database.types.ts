export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      disputes: {
        Row: {
          agent_used: string | null;
          amount: number | null;
          attestation_uid: string | null;
          created_at: string;
          currency: string | null;
          description: string | null;
          details: NonNullable<Json>;
          evidence_files: NonNullable<Json>;
          evidence_summary: string | null;
          generated_letter: string | null;
          id: string;
          institution_id: string | null;
          merchant: string | null;
          purchase_date: string | null;
          updated_at: string;
          user_id: string | null;
          what_went_wrong: Database["public"]["Enums"]["dispute_reason"];
        };
        ComputedFields: never;
        Insert: {
          agent_used?: string | null;
          amount?: number | null;
          attestation_uid?: string | null;
          created_at?: string;
          currency?: string | null;
          description?: string | null;
          details?: NonNullable<Json>;
          evidence_files?: NonNullable<Json>;
          evidence_summary?: string | null;
          generated_letter?: string | null;
          id?: string;
          institution_id?: string | null;
          merchant?: string | null;
          purchase_date?: string | null;
          updated_at?: string;
          user_id?: string | null;
          what_went_wrong: Database["public"]["Enums"]["dispute_reason"];
        };
        Update: {
          agent_used?: string | null;
          amount?: number | null;
          attestation_uid?: string | null;
          created_at?: string;
          currency?: string | null;
          description?: string | null;
          details?: NonNullable<Json>;
          evidence_files?: NonNullable<Json>;
          evidence_summary?: string | null;
          generated_letter?: string | null;
          id?: string;
          institution_id?: string | null;
          merchant?: string | null;
          purchase_date?: string | null;
          updated_at?: string;
          user_id?: string | null;
          what_went_wrong?: Database["public"]["Enums"]["dispute_reason"];
        };
        Relationships: [
          {
            foreignKeyName: "disputes_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
        ];
      };
      institutions: {
        Row: {
          country: string;
          created_at: string;
          id: string;
          logo_url: string | null;
          name: string;
          slug: string;
          type: Database["public"]["Enums"]["institution_type"];
          website: string | null;
        };
        ComputedFields: never;
        Insert: {
          country: string;
          created_at?: string;
          id?: string;
          logo_url?: string | null;
          name: string;
          slug: string;
          type: Database["public"]["Enums"]["institution_type"];
          website?: string | null;
        };
        Update: {
          country?: string;
          created_at?: string;
          id?: string;
          logo_url?: string | null;
          name?: string;
          slug?: string;
          type?: Database["public"]["Enums"]["institution_type"];
          website?: string | null;
        };
        Relationships: [];
      };
      policies: {
        Row: {
          covers_agent_errors: Database["public"]["Enums"]["coverage_level"];
          covers_merchant_disputes_for_agent_buys: Database["public"]["Enums"]["coverage_level"];
          covers_unauthorized_agent: Database["public"]["Enums"]["coverage_level"];
          dispute_window_days: number | null;
          id: string;
          institution_id: string;
          key_quotes: string[];
          last_verified_at: string | null;
          notes: string | null;
          requires_agent_registration: boolean | null;
          source_title: string | null;
          source_url: string | null;
          summary: string | null;
          summary_generated_at: string | null;
          updated_at: string;
          verified: boolean;
        };
        ComputedFields: never;
        Insert: {
          covers_agent_errors?: Database["public"]["Enums"]["coverage_level"];
          covers_merchant_disputes_for_agent_buys?: Database["public"]["Enums"]["coverage_level"];
          covers_unauthorized_agent?: Database["public"]["Enums"]["coverage_level"];
          dispute_window_days?: number | null;
          id?: string;
          institution_id: string;
          key_quotes?: string[];
          last_verified_at?: string | null;
          notes?: string | null;
          requires_agent_registration?: boolean | null;
          source_title?: string | null;
          source_url?: string | null;
          summary?: string | null;
          summary_generated_at?: string | null;
          updated_at?: string;
          verified?: boolean;
        };
        Update: {
          covers_agent_errors?: Database["public"]["Enums"]["coverage_level"];
          covers_merchant_disputes_for_agent_buys?: Database["public"]["Enums"]["coverage_level"];
          covers_unauthorized_agent?: Database["public"]["Enums"]["coverage_level"];
          dispute_window_days?: number | null;
          id?: string;
          institution_id?: string;
          key_quotes?: string[];
          last_verified_at?: string | null;
          notes?: string | null;
          requires_agent_registration?: boolean | null;
          source_title?: string | null;
          source_url?: string | null;
          summary?: string | null;
          summary_generated_at?: string | null;
          updated_at?: string;
          verified?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "policies_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: true;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
        ];
      };
      rate_limits: {
        Row: {
          count: number;
          key: string;
          window_start: string;
        };
        ComputedFields: never;
        Insert: {
          count?: number;
          key: string;
          window_start: string;
        };
        Update: {
          count?: number;
          key?: string;
          window_start?: string;
        };
        Relationships: [];
      };
      submissions: {
        Row: {
          contact_email: string | null;
          created_at: string;
          field: string | null;
          id: string;
          institution_id: string;
          message: string;
          reviewed_at: string | null;
          source_url: string;
          status: Database["public"]["Enums"]["submission_status"];
        };
        ComputedFields: never;
        Insert: {
          contact_email?: string | null;
          created_at?: string;
          field?: string | null;
          id?: string;
          institution_id: string;
          message: string;
          reviewed_at?: string | null;
          source_url: string;
          status?: Database["public"]["Enums"]["submission_status"];
        };
        Update: {
          contact_email?: string | null;
          created_at?: string;
          field?: string | null;
          id?: string;
          institution_id?: string;
          message?: string;
          reviewed_at?: string | null;
          source_url?: string;
          status?: Database["public"]["Enums"]["submission_status"];
        };
        Relationships: [
          {
            foreignKeyName: "submissions_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      check_rate_limit: {
        Args: { p_key: string; p_limit: number; p_window_seconds: number };
        Returns: boolean;
      };
    };
    Enums: {
      coverage_level: "yes" | "partial" | "no" | "unclear";
      dispute_reason:
        | "wrong_item"
        | "overpaid"
        | "duplicate"
        | "scam_merchant"
        | "unauthorized_by_me"
        | "subscription_trap"
        | "other";
      institution_type: "bank" | "card_network" | "card" | "wallet" | "bnpl";
      submission_status: "pending" | "approved" | "rejected";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      coverage_level: ["yes", "partial", "no", "unclear"],
      dispute_reason: [
        "wrong_item",
        "overpaid",
        "duplicate",
        "scam_merchant",
        "unauthorized_by_me",
        "subscription_trap",
        "other",
      ],
      institution_type: ["bank", "card_network", "card", "wallet", "bnpl"],
      submission_status: ["pending", "approved", "rejected"],
    },
  },
} as const;
