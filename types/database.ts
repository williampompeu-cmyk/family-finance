// Tipos gerados do schema FamilyFinance — compatível com @supabase/supabase-js v2
// Uso: const supabase = createClient<Database>(url, anonKey)

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      families: {
        Row: {
          id: string;
          name: string;
          invite_code: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          invite_code?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          invite_code?: string;
          created_at?: string;
        };
      };

      profiles: {
        Row: {
          id: string;
          family_id: string | null;
          name: string;
          role: "admin" | "member";
          created_at: string;
        };
        Insert: {
          id: string;
          family_id?: string | null;
          name: string;
          role?: "admin" | "member";
          created_at?: string;
        };
        Update: {
          id?: string;
          family_id?: string | null;
          name?: string;
          role?: "admin" | "member";
          created_at?: string;
        };
      };

      categories: {
        Row: {
          id: string;
          family_id: string;
          name: string;
          is_default: boolean;
          archived: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          family_id: string;
          name: string;
          is_default?: boolean;
          archived?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          family_id?: string;
          name?: string;
          is_default?: boolean;
          archived?: boolean;
          created_at?: string;
        };
      };

      expenses: {
        Row: {
          id: string;
          user_id: string;
          family_id: string;
          category_id: string | null;
          amount: number;
          date: string;
          description: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          family_id: string;
          category_id?: string | null;
          amount: number;
          date: string;
          description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          family_id?: string;
          category_id?: string | null;
          amount?: number;
          date?: string;
          description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
    };

    Views: {
      [_ in never]: never;
    };

    Functions: {
      seed_default_categories: {
        Args: { p_family_id: string };
        Returns: undefined;
      };
      get_my_family_id: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
    };

    Enums: {
      [_ in never]: never;
    };
  };
}

// Helpers de conveniência
export type Tables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];

export type InsertTables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Insert"];

export type UpdateTables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Update"];

// Tipos de linha individuais
export type Family   = Tables<"families">;
export type Profile  = Tables<"profiles">;
export type Category = Tables<"categories">;
export type Expense  = Tables<"expenses">;
